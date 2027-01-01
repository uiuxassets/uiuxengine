import { isCompositeType } from "./composite.ts";
import { contrastProblems } from "./contrast.ts";
import {
  block,
  cssValue,
  cssVar,
  modeSelector,
  namespaceProblem,
  renamedTokens,
  systemDarkBlock,
  UIUX_NAMESPACE,
} from "./css.ts";
import { aliasTarget, isAlias, parseHex } from "./helpers.ts";
import { createTokenResolver, flattenTokens, type ModeSelection } from "./resolve.ts";
import type {
  AliasValue,
  DimensionValue,
  Token,
  TokenCollection,
  TokenGroup,
  TokenRecord,
  TokenType,
} from "./types.ts";

/** The version of the token override file format (ADR 0039). */
export const TOKEN_OVERRIDES_VERSION = 3;

export const TOKEN_OVERRIDES_SCHEMA_URL = `https://uiuxengine.com/schema/tokens-v${TOKEN_OVERRIDES_VERSION}/token-overrides.json`;

/** The collections a project may override. */
const OVERRIDABLE = ["color-mode", "theme", "density"];

const PRIMITIVE_TYPES: readonly TokenType[] = ["color", "dimension", "duration"];

const NAMESPACE = /^[a-z][a-z0-9]*$/;
const SEGMENT = /^[a-z0-9][a-z0-9-]*$/;
const SEMVER = /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/;
const HEX = /^#[0-9a-fA-F]{6}$/;

/**
 * The smallest control height in any density. WCAG 2.2 asks for targets of 24 px, or smaller ones
 * that are spaced so a 24 px circle on each touches no other target (2.5.8), which a host's layout
 * gives a 20 px control.
 */
export const MIN_CONTROL_HEIGHT = 20;

/**
 * How far a track, such as a segmented control's, insets the controls it holds. Their corners
 * are concentric with the track's when `radius.control-inner` is `radius.control` minus this.
 */
export const CONTROL_TRACK_INSET = 2;

/** A token override file in canonical form: checked, with renames followed and every group sorted. */
export interface TokenOverrides {
  $schema: string;
  tokenOverridesVersion: number;
  /** The Engine version the file was written for. */
  engineVersion: string;
  namespace: string;
  /** The project's primitives, in one group named after the namespace. */
  primitives: TokenGroup;
  /** Collection id, then mode, then a group of aliases to primitives. */
  overrides: Record<string, Record<string, TokenGroup>>;
}

export interface TokenIssue {
  /** Where in the file, as dot-separated keys: `overrides.color-mode.dark.color.bg.canvas`. */
  path: string;
  message: string;
}

export interface TokenOverridesCheck {
  /** Problems that make the file unusable. `uiuxengine generate` fails on any. */
  issues: TokenIssue[];
  /** Renames that were followed, contrast below AA and a file newer than the Engine. */
  warnings: TokenIssue[];
  /** The file in canonical form, when it has no issues. */
  overrides?: TokenOverrides;
}

export interface CheckTokenOverridesOptions {
  /** Every collection of the project: the Engine's, then its sets'. */
  collections: readonly TokenCollection[];
  /** The Engine's rename and removal records, to follow renamed paths. */
  records?: readonly TokenRecord[];
  /** The installed Engine version, to warn about a file written for a newer one. */
  engineVersion?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTokenNode(value: Record<string, unknown>): boolean {
  return "$value" in value || "$type" in value;
}

function round(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function newer(a: string, b: string): boolean {
  const parts = (version: string) => version.split("-")[0]?.split(".").map(Number) ?? [];
  const [x, y] = [parts(a), parts(b)];
  for (let index = 0; index < 3; index++) {
    const difference = (x[index] ?? 0) - (y[index] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  return false;
}

function sortGroup(group: TokenGroup): TokenGroup {
  const sorted: TokenGroup = {};
  for (const key of Object.keys(group).sort()) {
    const node = group[key] as Token | TokenGroup;
    sorted[key] = "$value" in node ? node : sortGroup(node as TokenGroup);
  }
  return sorted;
}

function setAt(group: TokenGroup, path: string, token: Token): void {
  const keys = path.split(".");
  let node = group;
  for (const key of keys.slice(0, -1)) {
    node[key] ??= {};
    node = node[key] as TokenGroup;
  }
  node[keys.at(-1) as string] = token;
}

/** The id of the collection that holds a project's primitives. */
export function projectCollectionId(namespace: string): string {
  return `${namespace}.primitives`;
}

/**
 * Checks a token override file against the project's collections (ADR 0039). Paths and references
 * the Engine renamed are followed, with a warning. Removed and unknown ones are issues: the check
 * fails closed. The file comes back in canonical form only when it has no issues.
 */
export function checkTokenOverrides(
  file: unknown,
  options: CheckTokenOverridesOptions,
): TokenOverridesCheck {
  const issues: TokenIssue[] = [];
  const warnings: TokenIssue[] = [];
  const issue = (path: string, message: string) => issues.push({ path, message });
  if (!isRecord(file)) {
    return { issues: [{ path: "", message: "The file isn't a JSON object." }], warnings };
  }

  const fields = [
    "$schema",
    "tokenOverridesVersion",
    "engineVersion",
    "namespace",
    "primitives",
    "overrides",
  ];
  for (const key of Object.keys(file)) {
    if (!fields.includes(key)) issue(key, `Unknown field. The fields are ${fields.join(", ")}.`);
  }
  if (file.$schema !== undefined && typeof file.$schema !== "string") {
    issue("$schema", "Must be the schema's URL.");
  }
  if (file.tokenOverridesVersion !== TOKEN_OVERRIDES_VERSION) {
    const newerFile = Number(file.tokenOverridesVersion) > TOKEN_OVERRIDES_VERSION;
    issue(
      "tokenOverridesVersion",
      `Must be ${TOKEN_OVERRIDES_VERSION}, the version this Engine reads.${newerFile ? " Update the Engine." : ""}`,
    );
  }
  const engineVersion =
    typeof file.engineVersion === "string" && SEMVER.test(file.engineVersion)
      ? file.engineVersion
      : "";
  if (!engineVersion) {
    issue("engineVersion", "Must be the Engine version the file was written for.");
  } else if (options.engineVersion && newer(engineVersion, options.engineVersion)) {
    warnings.push({
      path: "engineVersion",
      message: `Written for Engine ${engineVersion}, which is newer than the installed ${options.engineVersion}.`,
    });
  }

  const known = new Map<string, { collection: string; type: TokenType }>();
  for (const collection of options.collections) {
    for (const mode of collection.modes) {
      for (const { path, token } of flattenTokens(collection.tokens[mode] ?? {})) {
        known.set(path, { collection: collection.id, type: token.$type });
      }
    }
  }
  const namespace = typeof file.namespace === "string" ? file.namespace : "";
  const taken = namespaceProblem(namespace);
  if (!NAMESPACE.test(namespace)) {
    issue(
      "namespace",
      "Must be the project's namespace: one word of lowercase letters and digits, starting with a letter.",
    );
  } else if (namespace === UIUX_NAMESPACE) {
    issue("namespace", `"${namespace}" is UI/UX's namespace. Use the project's own namespace.`);
  } else if (taken) {
    issue(
      "namespace",
      `${taken} Rename the namespace in uiuxengine.tokens.json and in the ids of the project's components.`,
    );
  } else if (options.collections.some(({ id }) => id === projectCollectionId(namespace))) {
    issue("namespace", `A "${projectCollectionId(namespace)}" collection already exists.`);
  }
  /** The token path each CSS variable comes from, to find two paths that make one variable. */
  const variables = new Map<string, string>();
  for (const path of known.keys()) variables.set(cssVar(path), path);

  const renames = renamedTokens(options.records ?? []);
  const removed = new Map<string, string>();
  for (const record of options.records ?? []) {
    if ("removed" in record) removed.set(record.from, record.since);
  }
  /** The current path of an Engine token, following renames, or undefined with an issue. */
  const follow = (path: string, where: string): string | undefined => {
    if (known.has(path)) return path;
    const to = renames.get(path);
    if (to && known.has(to)) {
      warnings.push({ path: where, message: `"${path}" was renamed to "${to}".` });
      return to;
    }
    const since = removed.get(path);
    issue(
      where,
      since ? `"${path}" was removed in Engine ${since}.` : `There's no token "${path}".`,
    );
    return undefined;
  };

  /** Calls `onToken` for every token of a group, with its path and its place in the file. */
  const walk = (
    group: unknown,
    prefix: string,
    where: string,
    onToken: (path: string, node: Record<string, unknown>, where: string) => void,
  ) => {
    if (!isRecord(group)) {
      issue(where, "Must be a token group.");
      return;
    }
    for (const [key, node] of Object.entries(group)) {
      const path = prefix ? `${prefix}.${key}` : key;
      const at = `${where}.${key}`;
      if (key.startsWith("$")) issue(at, "Groups take no $ fields here. Give each token a $type.");
      else if (!SEGMENT.test(key)) {
        issue(at, "Path segments are lowercase letters, digits and hyphens.");
      } else if (!isRecord(node)) issue(at, "Must be a token or a group.");
      else if (isTokenNode(node)) onToken(path, node, at);
      else walk(node, path, at, onToken);
    }
  };

  const primitives: TokenGroup = {};
  const projectTypes = new Map<string, TokenType>();
  const invalid = new Set<string>();
  if (file.primitives !== undefined) {
    if (!isRecord(file.primitives)) issue("primitives", "Must be a token group.");
    else {
      for (const key of Object.keys(file.primitives)) {
        if (key !== namespace) {
          issue(
            `primitives.${key}`,
            `Project primitives go in one group named after the namespace, "${namespace}".`,
          );
        }
      }
      if (namespace && file.primitives[namespace] !== undefined) {
        walk(file.primitives[namespace], namespace, `primitives.${namespace}`, (path, node, at) => {
          const token = primitive(node, at, issue);
          if (!token) {
            invalid.add(path);
            return;
          }
          const owner = known.get(path);
          const variable = cssVar(path);
          const clash = variables.get(variable);
          if (owner) issue(at, `"${path}" already exists in the "${owner.collection}" collection.`);
          else if (clash) issue(at, `"${path}" and "${clash}" would both be ${variable}.`);
          variables.set(variable, path);
          setAt(primitives, path, token);
          projectTypes.set(path, token.$type);
        });
      }
    }
  }

  const overrides: Record<string, Record<string, TokenGroup>> = {};
  if (file.overrides !== undefined) {
    if (!isRecord(file.overrides)) issue("overrides", "Must map collections to modes.");
    else {
      for (const [id, modes] of Object.entries(file.overrides)) {
        const collection = options.collections.find((candidate) => candidate.id === id);
        if (!collection || !OVERRIDABLE.includes(id)) {
          issue(
            `overrides.${id}`,
            `Only ${OVERRIDABLE.slice(0, -1).join(", ")} and ${OVERRIDABLE.at(-1)} can be overridden.`,
          );
          continue;
        }
        if (!isRecord(modes)) {
          issue(`overrides.${id}`, "Must map modes to token groups.");
          continue;
        }
        for (const [mode, group] of Object.entries(modes)) {
          const where = `overrides.${id}.${mode}`;
          if (!collection.modes.includes(mode)) {
            issue(
              where,
              `${collection.name} has no mode "${mode}": ${collection.modes.join(", ")}.`,
            );
            continue;
          }
          const result: TokenGroup = {};
          const seen = new Map<string, string>();
          walk(group, "", where, (written, node, at) => {
            const extra = Object.keys(node).filter((key) => key !== "$type" && key !== "$value");
            if (extra.length > 0)
              issue(at, `An override has only $type and $value, not ${extra[0]}.`);
            const path = follow(written, at);
            if (!path) return;
            const engine = known.get(path);
            if (engine?.collection !== id) {
              issue(at, `"${path}" isn't a ${collection.name.toLowerCase()} token.`);
              return;
            }
            if (isCompositeType(engine.type)) {
              issue(at, `"${path}" is a ${engine.type} token, which can't be overridden yet.`);
              return;
            }
            if (node.$type !== engine.type) {
              issue(at, `"${path}" is a ${engine.type} token, so its $type is "${engine.type}".`);
              return;
            }
            if (!isAlias(node.$value)) {
              issue(at, "An override is an alias of a primitive, such as {palette.blue.600}.");
              return;
            }
            const reference = referenceOf(aliasTarget(node.$value), at);
            if (!reference) return;
            if (reference.type !== engine.type) {
              issue(at, `"${reference.path}" is a ${reference.type}, not a ${engine.type}.`);
              return;
            }
            const earlier = seen.get(path);
            if (earlier) issue(at, `"${path}" is already overridden at ${earlier}.`);
            seen.set(path, at);
            setAt(result, path, {
              $type: engine.type,
              $value: `{${reference.path}}` as AliasValue,
            });
          });
          if (Object.keys(result).length > 0) {
            overrides[id] ??= {};
            (overrides[id] as Record<string, TokenGroup>)[mode] = result;
          }
        }
      }
    }
  }

  /** A primitive a reference points at, Engine or project, following renames. */
  function referenceOf(target: string, at: string): { path: string; type: TokenType } | undefined {
    const project = projectTypes.get(target);
    if (project) return { path: target, type: project };
    if (invalid.has(target)) return undefined;
    if (target.startsWith(`${namespace}.`)) {
      issue(at, `The project has no primitive "${target}".`);
      return undefined;
    }
    const path = follow(target, at);
    if (!path) return undefined;
    const found = known.get(path) as { collection: string; type: TokenType };
    if (found.collection !== "primitives") {
      issue(at, `"${path}" isn't a primitive. Point at an Engine primitive or the project's own.`);
      return undefined;
    }
    return { path, type: found.type };
  }

  if (issues.length > 0) return { issues, warnings };

  const canonical: TokenOverrides = {
    $schema: TOKEN_OVERRIDES_SCHEMA_URL,
    tokenOverridesVersion: TOKEN_OVERRIDES_VERSION,
    engineVersion,
    namespace,
    primitives: sortGroup(primitives),
    overrides: Object.fromEntries(
      Object.keys(overrides)
        .sort()
        .map((id) => {
          const modes = overrides[id] as Record<string, TokenGroup>;
          return [
            id,
            Object.fromEntries(
              Object.keys(modes)
                .sort()
                .map((mode) => [mode, sortGroup(modes[mode] as TokenGroup)]),
            ),
          ];
        }),
    ),
  };

  const applied = applyTokenOverrides(options.collections, canonical);
  const resolver = createTokenResolver(applied);
  const density = applied.find(({ id }) => id === "density");
  for (const mode of density?.modes ?? []) {
    for (const { path } of flattenTokens(density?.tokens[mode] ?? {})) {
      if (!path.startsWith("control.height.")) continue;
      const { value } = resolver.resolve(path, { density: mode }).value as DimensionValue;
      if (value < MIN_CONTROL_HEIGHT) {
        issue(
          `overrides.density.${mode}.${path}`,
          `Controls must be at least ${MIN_CONTROL_HEIGHT} px high, but "${path}" is ${value} px in ${mode}.`,
        );
      }
      const size = path.slice("control.height.".length);
      const px = (token: string) =>
        resolver.get(token, { density: mode })
          ? (resolver.resolve(token, { density: mode }).value as DimensionValue).value
          : undefined;
      const padding = px(`control.padding-icon.${size}`);
      const icon = px(`icon.size.${size}`);
      if (padding === undefined || icon === undefined || 2 * padding + icon === value) continue;
      warnings.push({
        path: `overrides.density.${mode}.control.padding-icon.${size}`,
        message: `"control.padding-icon.${size}" is ${padding} px in ${mode}, but an icon-only control centers its icon ${(value - icon) / 2} px in, half of "${path}" (${value} px) minus "icon.size.${size}" (${icon} px). Icons next to a label won't line up with icon-only controls.`,
      });
    }
  }
  const theme = applied.find(({ id }) => id === "theme");
  for (const mode of theme?.modes ?? []) {
    const px = (token: string) =>
      resolver.get(token, { theme: mode })
        ? (resolver.resolve(token, { theme: mode }).value as DimensionValue).value
        : undefined;
    const outer = px("radius.control");
    const inner = px("radius.control-inner");
    if (outer === undefined || inner === undefined) continue;
    const concentric = Math.max(0, outer - CONTROL_TRACK_INSET);
    if (inner === concentric) continue;
    warnings.push({
      path: `overrides.theme.${mode}.radius.control-inner`,
      message: `"radius.control-inner" is ${inner} px, but a control ${CONTROL_TRACK_INSET} px inside a track follows its corners at ${concentric} px, "radius.control" (${outer} px) minus the inset. A segmented control's segments won't follow its corners.`,
    });
  }
  for (const problem of contrastProblems(applied)) {
    warnings.push({
      path: `overrides.color-mode.${problem.mode}`,
      message: `${problem.foreground} on ${problem.background} is ${problem.ratio.toFixed(2)}:1 in ${problem.mode}, below the ${problem.minimum}:1 WCAG AA minimum.`,
    });
  }
  return issues.length > 0 ? { issues, warnings } : { issues, warnings, overrides: canonical };
}

/** A project primitive in canonical form, or undefined after reporting what's wrong. */
function primitive(
  node: Record<string, unknown>,
  at: string,
  issue: (path: string, message: string) => void,
): Token | undefined {
  const extra = Object.keys(node).filter(
    (key) => !["$type", "$value", "$description", "$extensions"].includes(key),
  );
  if (extra.length > 0) {
    issue(at, `A primitive has $type, $value, $description and $extensions, not ${extra[0]}.`);
    return undefined;
  }
  const type = node.$type as TokenType;
  if (!PRIMITIVE_TYPES.includes(type)) {
    issue(at, "Project primitives are colors, dimensions or durations.");
    return undefined;
  }
  const value = node.$value;
  if (isAlias(value)) {
    issue(at, "A primitive holds a value, not an alias.");
    return undefined;
  }
  let token: Token;
  if (type === "color") {
    const color = isRecord(value) ? value : {};
    const { colorSpace, components, alpha, hex } = color;
    if (colorSpace !== "srgb" || typeof hex !== "string" || !HEX.test(hex)) {
      issue(at, 'A color is {"colorSpace": "srgb", "components", "alpha", "hex": "#rrggbb"}.');
      return undefined;
    }
    if (typeof alpha !== "number" || alpha < 0 || alpha > 1) {
      issue(at, "A color's alpha is from 0 to 1.");
      return undefined;
    }
    const parsed = parseHex(hex);
    const matches =
      Array.isArray(components) &&
      components.length === 3 &&
      components.every((channel, index) => round(channel) === parsed.components[index]);
    if (!matches) {
      issue(at, `The components don't match ${hex}: they're ${JSON.stringify(parsed.components)}.`);
      return undefined;
    }
    token = { $type: "color", $value: { ...parsed, alpha: round(alpha) } };
  } else {
    const { value: amount, unit } = isRecord(value) ? value : {};
    const expected = type === "duration" ? "ms" : "px";
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0 || unit !== expected) {
      issue(at, `A ${type} is {"value": a number of at least 0, "unit": "${expected}"}.`);
      return undefined;
    }
    token =
      type === "duration"
        ? { $type: "duration", $value: { value: amount, unit: "ms" } }
        : { $type: "dimension", $value: { value: amount, unit: "px" } };
  }
  if (node.$description !== undefined) {
    if (typeof node.$description !== "string") issue(at, "$description is text.");
    else token.$description = node.$description;
  }
  if (node.$extensions !== undefined) {
    const key =
      isRecord(node.$extensions) && isRecord(node.$extensions.uiuxengine)
        ? node.$extensions.uiuxengine.key
        : undefined;
    if (
      typeof key !== "string" ||
      key === "" ||
      Object.keys(node.$extensions as object).length !== 1 ||
      Object.keys((node.$extensions as { uiuxengine: object }).uiuxengine).length !== 1
    ) {
      issue(at, '$extensions holds only {"uiuxengine": {"key": "<the path it had>"}}.');
    } else token.$extensions = { uiuxengine: { key } };
  }
  return token;
}

function replaceTokens(tree: TokenGroup, group: TokenGroup): TokenGroup {
  const result: TokenGroup = { ...tree };
  for (const [key, node] of Object.entries(group)) {
    const current = tree[key] as Token | TokenGroup;
    result[key] =
      "$value" in node
        ? { ...(current as Token), $value: (node as Token).$value }
        : replaceTokens(current as TokenGroup, node as TokenGroup);
  }
  return result;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * The collections with the overrides applied, then the project's primitives as a single-mode
 * collection of their own. Overridden tokens keep their description and key.
 */
export function applyTokenOverrides(
  collections: readonly TokenCollection[],
  overrides: TokenOverrides,
): TokenCollection[] {
  const result = collections.map((collection): TokenCollection => {
    const modes = overrides.overrides[collection.id];
    if (!modes) return collection;
    const tokens: Record<string, TokenGroup> = {};
    for (const mode of collection.modes) {
      const tree = collection.tokens[mode] as TokenGroup;
      const group = modes[mode];
      tokens[mode] = group ? replaceTokens(tree, group) : tree;
    }
    return { ...collection, tokens };
  });
  if (Object.keys(overrides.primitives).length > 0) {
    result.push({
      id: projectCollectionId(overrides.namespace),
      name: `${capitalize(overrides.namespace)} primitives`,
      modes: ["value"],
      defaultMode: "value",
      tokens: { value: overrides.primitives },
    });
  }
  return result;
}

function declarations(group: TokenGroup): string[] {
  return flattenTokens(group).map(({ path, token }) => `${cssVar(path)}: ${cssValue(token)};`);
}

/**
 * CSS for the project's primitives and every overridden path and mode, with the selectors
 * `emitTokensCSS` uses. Load it after the Engine's styles. `collections` are the Engine's.
 */
export function emitTokenOverridesCSS(
  collections: readonly TokenCollection[],
  overrides: TokenOverrides,
): string {
  const blocks: string[] = [];
  if (Object.keys(overrides.primitives).length > 0) {
    blocks.push(block(":root", declarations(overrides.primitives)));
  }
  for (const collection of collections) {
    const modes = overrides.overrides[collection.id];
    if (!modes) continue;
    for (const mode of collection.modes) {
      const group = modes[mode];
      if (group) blocks.push(block(modeSelector(collection, mode), declarations(group)));
    }
    const dark = modes.dark;
    if (collection.id === "color-mode" && dark) {
      blocks.push(systemDarkBlock(collection, declarations(dark)));
    }
  }
  return blocks.length > 0 ? `${blocks.join("\n\n")}\n` : "";
}

/**
 * The CSS custom properties the overrides set in one choice of modes, for a preview that sets
 * them inline on an element. `collections` are the Engine's.
 */
export function tokenOverrideProperties(
  collections: readonly TokenCollection[],
  overrides: TokenOverrides,
  modes: ModeSelection = {},
): Record<string, string> {
  const properties: Record<string, string> = {};
  const add = (group: TokenGroup) => {
    for (const { path, token } of flattenTokens(group)) properties[cssVar(path)] = cssValue(token);
  };
  add(overrides.primitives);
  for (const collection of collections) {
    const group =
      overrides.overrides[collection.id]?.[modes[collection.id] ?? collection.defaultMode];
    if (group) add(group);
  }
  return properties;
}
