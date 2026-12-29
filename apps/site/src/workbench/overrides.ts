import {
  aliasTarget,
  applyTokenOverrides,
  type ContrastPair,
  type ContrastProblem,
  checkTokenOverrides,
  collections,
  contrastProblems,
  createTokenResolver,
  emitTokenOverridesCSS,
  flattenTokens,
  isAlias,
  type ModeSelection,
  parseHex,
  TOKEN_OVERRIDES_SCHEMA_URL,
  TOKEN_OVERRIDES_VERSION,
  type Token,
  type TokenOverrides,
  type TokenOverridesCheck,
  type TokenResolver,
  type TokenType,
  tokenOverrideProperties,
  tokenRecords,
} from "@uiuxengine/tokens";

/**
 * The localStorage key. It stays the same when the token override file's version goes up, so
 * `loadStored` finds edits saved in another version and clears them.
 */
export const TOKENS_KEY = "uiuxengine.tokens.v1";

/** The namespace of the primitives the editor creates. */
export const SITE_NAMESPACE = "site";

/** Preview only sets the overrides on a stage. Whole site applies them to every page. */
export type Scope = "preview" | "site";

export interface StoredTokens {
  /** The version of the token override file inside. */
  tokenOverridesVersion: number;
  /** The Engine version the file was checked against. */
  engineVersion: string;
  scope: Scope;
  file: TokenOverrides;
  /** What `uiuxengine generate` would emit, for the script that applies it before paint. */
  css: string;
}

/**
 * The pairs the docs themselves draw: body, muted and link text on the page and on surfaces,
 * focus rings, and primary buttons. The whole-site scope requires every one to pass AA.
 */
export const SITE_PAIRS: readonly ContrastPair[] = [
  { foreground: "color.fg.default", background: "color.bg.canvas", minimum: 4.5 },
  { foreground: "color.fg.default", background: "color.bg.surface", minimum: 4.5 },
  { foreground: "color.fg.muted", background: "color.bg.canvas", minimum: 4.5 },
  { foreground: "color.fg.muted", background: "color.bg.surface", minimum: 4.5 },
  { foreground: "color.fg.link", background: "color.bg.canvas", minimum: 4.5 },
  { foreground: "color.fg.link", background: "color.bg.surface", minimum: 4.5 },
  { foreground: "color.action.primary.fg", background: "color.action.primary.bg", minimum: 4.5 },
  { foreground: "color.focus.ring", background: "color.bg.canvas", minimum: 3 },
  { foreground: "color.focus.ring", background: "color.bg.surface", minimum: 3 },
];

const resolver = createTokenResolver(collections);

/** The collections a file may override, with their modes. */
export const EDITABLE = collections.filter(({ id }) =>
  ["color-mode", "theme", "density"].includes(id),
);

/** Every token a file may override, with its collection and type. */
export const editableTokens = EDITABLE.flatMap((collection) =>
  flattenTokens(collection.tokens[collection.defaultMode] ?? {}).map(({ path, token }) => ({
    path,
    collection: collection.id,
    type: token.$type,
  })),
);

/** The Engine's primitives of a type, which an override may point at. */
export function enginePrimitives(type: TokenType): string[] {
  const primitives = collections.find(({ id }) => id === "primitives");
  return flattenTokens(primitives?.tokens.value ?? {})
    .filter(({ token }) => token.$type === type)
    .map(({ path }) => path);
}

/** The project's primitives, by path. */
export function projectPrimitives(file: TokenOverrides): { path: string; token: Token }[] {
  return flattenTokens(file.primitives);
}

export function emptyOverrides(engine: string): TokenOverrides {
  return {
    $schema: TOKEN_OVERRIDES_SCHEMA_URL,
    tokenOverridesVersion: TOKEN_OVERRIDES_VERSION,
    engineVersion: engine,
    namespace: SITE_NAMESPACE,
    primitives: {},
    overrides: {},
  };
}

export function checkFile(file: unknown, engine: string): TokenOverridesCheck {
  return checkTokenOverrides(file, { collections, records: tokenRecords, engineVersion: engine });
}

export function isEmpty(file: TokenOverrides): boolean {
  return Object.keys(file.primitives).length === 0 && Object.keys(file.overrides).length === 0;
}

/** The docs' pairs the file takes below AA, in either color mode. */
export function siteProblems(file: TokenOverrides): ContrastProblem[] {
  return contrastProblems(applyTokenOverrides(collections, file), SITE_PAIRS);
}

export function toStored(file: TokenOverrides, scope: Scope, engine: string): StoredTokens {
  return {
    tokenOverridesVersion: TOKEN_OVERRIDES_VERSION,
    engineVersion: engine,
    scope,
    file,
    css: emitTokenOverridesCSS(collections, file),
  };
}

/** Resolves tokens as the editor shows them: the Engine's collections with the file applied. */
export function previewResolver(file: TokenOverrides): TokenResolver {
  return createTokenResolver(applyTokenOverrides(collections, file));
}

/** The properties to set inline on a stage in the given modes. */
export function stageProperties(
  file: TokenOverrides,
  modes: ModeSelection,
): Record<string, string> {
  return tokenOverrideProperties(collections, file, modes);
}

/**
 * A primitive from what was typed: `#rrggbb` for a color, pixels for a dimension, milliseconds for
 * a duration.
 */
export function primitiveOf(type: TokenType, text: string): { token: Token } | { error: string } {
  const value = text.trim();
  if (type === "color") {
    try {
      return { token: { $type: "color", $value: parseHex(value) } };
    } catch {
      return { error: "Type a color as #rrggbb or #rrggbbaa." };
    }
  }
  if (type === "dimension") {
    const pixels = Number(value.replace(/px$/, ""));
    if (value === "" || !Number.isFinite(pixels) || pixels < 0) {
      return { error: "Type a dimension as a number of pixels, 0 or more." };
    }
    return { token: { $type: "dimension", $value: { value: pixels, unit: "px" } } };
  }
  if (type === "duration") {
    const milliseconds = Number(value.replace(/ms$/, ""));
    if (value === "" || !Number.isFinite(milliseconds) || milliseconds < 0) {
      return { error: "Type a duration as a number of milliseconds, 0 or more." };
    }
    return { token: { $type: "duration", $value: { value: milliseconds, unit: "ms" } } };
  }
  return { error: `Only colors, dimensions and durations can be typed, not ${type}.` };
}

/** The primitive a file points a token at in a mode, if it overrides it there. */
export function overrideOf(
  file: TokenOverrides,
  collection: string,
  mode: string,
  path: string,
): string | undefined {
  const token = at(file.overrides as unknown as Json, [collection, mode, ...path.split(".")]);
  const value = token?.$value;
  return typeof value === "string" && isAlias(value) ? aliasTarget(value) : undefined;
}

/** The file as a project would save it: canonical, two-space indented. */
export function exportFile(file: TokenOverrides): string {
  return `${JSON.stringify(file, null, 2)}\n`;
}

export function exportCSS(file: TokenOverrides): string {
  return emitTokenOverridesCSS(collections, file);
}

type Json = { [key: string]: unknown };

function clone(file: TokenOverrides): Json {
  return JSON.parse(JSON.stringify(file)) as Json;
}

function at(root: Json, keys: readonly string[]): Json | undefined {
  let node: unknown = root;
  for (const key of keys) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Json)[key];
  }
  return typeof node === "object" && node !== null ? (node as Json) : undefined;
}

/** Deletes the value at `keys`. `pruned` then removes the groups it leaves empty. */
function remove(root: Json, keys: readonly string[]): boolean {
  const parent = at(root, keys.slice(0, -1));
  const last = keys.at(-1);
  if (!parent || last === undefined || !(last in parent)) return false;
  delete parent[last];
  return true;
}

/** The file without empty groups, which deletions leave behind. */
function pruned(copy: Json): Json {
  const prune = (node: Json): boolean => {
    for (const [key, child] of Object.entries(node)) {
      if (typeof child === "object" && child !== null && !("$value" in child)) {
        if (prune(child as Json)) delete node[key];
      }
    }
    return Object.keys(node).length === 0;
  };
  for (const field of ["overrides", "primitives"]) {
    const group = copy[field];
    if (typeof group === "object" && group !== null) prune(group as Json);
  }
  return copy;
}

function put(root: Json, keys: readonly string[], value: unknown): void {
  let node = root;
  for (const key of keys.slice(0, -1)) {
    if (typeof node[key] !== "object" || node[key] === null) node[key] = {};
    node = node[key] as Json;
  }
  node[keys.at(-1) as string] = value;
}

/** The file with a path pointed at a primitive in one mode, or back at the default. */
export function withOverride(
  file: TokenOverrides,
  collection: string,
  mode: string,
  path: string,
  reference: string | undefined,
): Json {
  const copy = clone(file);
  const keys = ["overrides", collection, mode, ...path.split(".")];
  if (reference === undefined) remove(copy, keys);
  else put(copy, keys, { $type: resolver.get(path)?.$type, $value: `{${reference}}` });
  return pruned(copy);
}

/** The file with a project primitive set: `name` is its path after the namespace. */
export function withPrimitive(file: TokenOverrides, name: string, token: Token): Json {
  const copy = clone(file);
  put(copy, ["primitives", file.namespace, ...name.split(".")], token);
  return copy;
}

function eachOverride(copy: Json, visit: (group: Json, key: string, token: Json) => void): void {
  const walk = (group: Json) => {
    for (const [key, node] of Object.entries(group)) {
      if (typeof node !== "object" || node === null) continue;
      if ("$value" in node) visit(group, key, node as Json);
      else walk(node as Json);
    }
  };
  for (const modes of Object.values((copy.overrides ?? {}) as Json)) {
    for (const group of Object.values(modes as Json)) walk(group as Json);
  }
}

/** The file without a project primitive, and without the overrides that pointed at it. */
export function withoutPrimitive(file: TokenOverrides, name: string): Json {
  const copy = clone(file);
  remove(copy, ["primitives", file.namespace, ...name.split(".")]);
  const reference = `{${file.namespace}.${name}}`;
  const doomed: [Json, string][] = [];
  eachOverride(copy, (group, key, token) => {
    if (token.$value === reference) doomed.push([group, key]);
  });
  for (const [group, key] of doomed) delete group[key];
  return pruned(copy);
}

/**
 * The file with a project primitive renamed. It keeps its identity through a key, as Engine
 * tokens do, and the overrides that pointed at it follow it.
 */
export function withRenamedPrimitive(file: TokenOverrides, from: string, to: string): Json {
  const copy = clone(file);
  const keys = ["primitives", file.namespace, ...from.split(".")];
  const token = at(copy, keys);
  if (!token) return copy;
  remove(copy, keys);
  const key = (token.$extensions as { uiuxengine?: { key?: string } } | undefined)?.uiuxengine?.key;
  put(copy, ["primitives", file.namespace, ...to.split(".")], {
    ...token,
    $extensions: { uiuxengine: { key: key ?? `${file.namespace}.${from}` } },
  });
  eachOverride(copy, (_group, _key, override) => {
    if (override.$value === `{${file.namespace}.${from}}`) {
      override.$value = `{${file.namespace}.${to}}`;
    }
  });
  return pruned(copy);
}

/**
 * Reads what's stored. Data that can't be parsed is cleared. A file the Engine no longer accepts
 * loses the entries it rejects, and a whole-site scope that fails the docs' contrast falls back
 * to preview only. The notice says what happened.
 */
export function loadStored(
  raw: string | null,
  engine: string,
): { stored: StoredTokens | undefined; notice?: string; changed: boolean } {
  if (raw === null) return { stored: undefined, changed: false };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      stored: undefined,
      notice: "Saved token overrides couldn't be read and were cleared.",
      changed: true,
    };
  }
  const record = (
    typeof parsed === "object" && parsed !== null ? parsed : {}
  ) as Partial<StoredTokens>;
  if (
    record.tokenOverridesVersion !== TOKEN_OVERRIDES_VERSION ||
    typeof record.file !== "object" ||
    record.file === null
  ) {
    return {
      stored: undefined,
      notice: "Saved token overrides were in an old format and were cleared.",
      changed: true,
    };
  }
  const file = JSON.parse(JSON.stringify(record.file)) as Json;
  let dropped = 0;
  let result = checkFile(file, engine);
  while (!result.overrides) {
    let removed = 0;
    for (const { path } of result.issues) {
      const inside = path.startsWith("overrides.") || path.startsWith("primitives.");
      if (inside && remove(file, path.split("."))) removed++;
    }
    if (removed === 0) break;
    dropped += removed;
    result = checkFile(pruned(file), engine);
  }
  if (!result.overrides) {
    return {
      stored: undefined,
      notice: "Saved token overrides weren't valid and were cleared.",
      changed: true,
    };
  }
  const notices: string[] = [];
  if (dropped > 0) {
    notices.push(
      `Dropped ${dropped} saved ${dropped === 1 ? "entry" : "entries"} this Engine doesn't accept.`,
    );
  }
  let scope: Scope = record.scope === "site" ? "site" : "preview";
  if (scope === "site" && siteProblems(result.overrides).length > 0) {
    scope = "preview";
    notices.push("The overrides fail the docs' contrast, so they're shown in previews only.");
  }
  const stored = toStored(result.overrides, scope, engine);
  const changed = JSON.stringify(stored) !== JSON.stringify(record);
  return notices.length > 0 ? { stored, notice: notices.join(" "), changed } : { stored, changed };
}
