import {
  aliasTarget,
  createTokenResolver,
  cssVar,
  flattenTokens,
  isAlias,
  isCompositeType,
  namespaceProblem,
  renamedTokens,
  type SingleTokenType,
  type Token,
  type TokenCollection,
  type TokenRecord,
  type TokenType,
  type TokenValueByType,
  tokenKey,
} from "@uiuxengine/tokens";
import { dependencies, orderByDependency } from "./composition.ts";
import type { ComponentContract } from "./contract.ts";
import type { DesignDefinition } from "./design.ts";
import { walkDesign } from "./design.ts";
import { validateDesign } from "./design-validate.ts";
import { contentHash, stableStringify } from "./hash.ts";
import { type IdentityRecord, identityEntries, identityIssues } from "./identity.ts";
import {
  componentClass,
  ENGINE_NAMESPACE,
  NAMESPACE_PATTERN,
  namespaceOf,
  reservedWordProblem,
} from "./ids.ts";
import { type JsonSchema, toJSONSchema } from "./json-schema.ts";
import { validateContract } from "./validate.ts";

/**
 * 2 adds component state, state dimensions, overlays, scrolling and derived text (ADR 0024). 3 adds
 * rules on present props and padding per side (ADR 0041). 4 names the icon axis `variant`, in
 * icon defaults and references (ADR 0053).
 */
export const MANIFEST_VERSION = 4;

/** The fields of a composite, each an alias to a token path. */
export type ManifestCompositeFields = Record<string, { alias: string }>;

export type ManifestTokenValue =
  | TokenValueByType[SingleTokenType]
  | { alias: string }
  | ManifestCompositeFields
  | ManifestCompositeFields[];

function compositeFields(fields: object): ManifestCompositeFields {
  return Object.fromEntries(
    Object.entries(fields).map(([field, value]) => [field, { alias: aliasTarget(value) }]),
  );
}

function manifestValue(token: Token): ManifestTokenValue {
  const value = token.$value;
  if (isAlias(value)) return { alias: aliasTarget(value) };
  if (!isCompositeType(token.$type)) return value as TokenValueByType[SingleTokenType];
  return Array.isArray(value)
    ? (value as object[]).map(compositeFields)
    : compositeFields(value as object);
}

export interface ManifestToken {
  path: string;
  /** Identity in design tools, when it differs from the path. */
  key?: string;
  type: TokenType;
  cssVar: string;
  description?: string;
  /** Value per mode: a literal, or an alias to another token path. */
  values: Record<string, ManifestTokenValue>;
  /** The Engine's values in the modes a project overrides (ADR 0039). */
  defaults?: Record<string, ManifestTokenValue>;
}

export interface ManifestCollection {
  id: string;
  name: string;
  modes: string[];
  defaultMode: string;
  modeAttribute?: string;
  tokens: ManifestToken[];
}

export interface ManifestComponent {
  id: string;
  /** Who publishes it: the first segment of the id. */
  namespace: string;
  name: string;
  version: string;
  /** Hash of the contract and design. Changes whenever either changes. */
  hash: string;
  className: string;
  contract: ComponentContract;
  design: DesignDefinition;
  schema: JsonSchema;
}

export interface EngineManifest {
  manifestVersion: typeof MANIFEST_VERSION;
  engineVersion: string;
  tokens: { hash: string; collections: ManifestCollection[] };
  icons: {
    /** Variant and weight for icon references that don't set them. */
    defaults: { variant: string; weight: string };
    /** Icons that designs use directly or as placeholders. */
    referenced: string[];
  };
  components: ManifestComponent[];
  /** Renamed and removed names, for tools that explain them. Identity comes from keys. */
  records: IdentityRecord[];
}

/**
 * Definitions from one publisher: components whose ids start with the namespace, the token
 * collections they add, and records for their own renames. The Engine's components are the
 * `engine` set; each block, other package and a project's own components are sets of their own.
 * Sets may share a namespace, as the Engine's components and blocks do, and ids stay unique.
 */
export interface DefinitionSet {
  namespace: string;
  components: readonly { contract: ComponentContract; design: DesignDefinition }[];
  collections?: readonly TokenCollection[];
  records?: readonly IdentityRecord[];
}

/**
 * Combines definition sets into manifest input, in order. Throws when two sets define a collection,
 * or a set has a component or a record outside its namespace. `createManifest` then checks ids,
 * classes and dependencies across all of them.
 */
export function mergeDefinitionSets(
  sets: readonly DefinitionSet[],
): Pick<ManifestInput, "components" | "collections" | "records"> {
  const problems: string[] = [];
  const collections = new Map<string, string>();
  for (const set of sets) {
    const taken = namespaceProblem(set.namespace);
    if (!NAMESPACE_PATTERN.test(set.namespace)) {
      problems.push(
        `"${set.namespace}" isn't a namespace: one word of lowercase letters and digits, starting with a letter.`,
      );
    } else if (taken) {
      problems.push(`${taken} Give the set and its component ids a namespace of their own.`);
    }
    for (const { contract } of set.components) {
      if (namespaceOf(contract.id) !== set.namespace) {
        problems.push(`${contract.id} is in the "${set.namespace}" set but not its namespace.`);
      }
    }
    for (const collection of set.collections ?? []) {
      const owner = collections.get(collection.id);
      if (owner) {
        problems.push(
          `The "${set.namespace}" and "${owner}" sets both have a "${collection.id}" collection.`,
        );
      }
      collections.set(collection.id, set.namespace);
      if (set.namespace === ENGINE_NAMESPACE) continue;
      const outside = new Set<string>();
      for (const mode of collection.modes) {
        for (const { path } of flattenTokens(collection.tokens[mode] ?? {})) {
          if (path.split(".")[0] !== set.namespace) outside.add(path);
        }
      }
      for (const path of outside) {
        problems.push(
          `The "${collection.id}" collection of the "${set.namespace}" set has "${path}", outside its namespace. Its tokens start with "${set.namespace}.".`,
        );
      }
    }
    for (const record of set.records ?? []) {
      const subjects =
        record.kind === "token"
          ? []
          : record.kind === "component"
            ? [record.from, "to" in record ? record.to : record.from]
            : [record.component ?? ""];
      const outside = subjects.find((id) => namespaceOf(id) !== set.namespace);
      if (outside !== undefined) {
        problems.push(
          `A record of the "${set.namespace}" set is about ${outside || "no component"}.`,
        );
      }
    }
  }
  if (problems.length > 0) throw new Error(`Invalid definition sets:\n${problems.join("\n")}`);
  return {
    components: sets.flatMap((set) => set.components),
    collections: sets.flatMap((set) => set.collections ?? []),
    records: sets.flatMap((set) => set.records ?? []),
  };
}

/**
 * Two token paths that would be one CSS variable, such as `a.b-c` and `a.b.c`, among the
 * collections' tokens and the old names rename records keep as aliases. A rename whose old and
 * new path are one variable would alias itself.
 */
function variableProblems(
  collections: readonly TokenCollection[],
  records: readonly TokenRecord[],
): string[] {
  const problems = new Set<string>();
  const owners = new Map<string, string>();
  const claim = (variable: string, path: string, label = `"${path}"`) => {
    const owner = owners.get(variable);
    if (owner === undefined) owners.set(variable, path);
    else if (owner !== path) problems.add(`${label} and "${owner}" would both be ${variable}.`);
  };
  for (const collection of collections) {
    for (const mode of collection.modes) {
      for (const { path, token } of flattenTokens(collection.tokens[mode] ?? {})) {
        if (!isCompositeType(token.$type)) claim(cssVar(path), path);
      }
    }
  }
  for (const [from, to] of renamedTokens(records)) {
    const variable = cssVar(from);
    if (owners.get(variable) === from) {
      problems.add(`"${from}" is renamed to "${to}" but is still a token.`);
    } else if (variable === cssVar(to)) {
      problems.add(
        `The rename of "${from}" to "${to}" keeps ${variable}, which would alias itself.`,
      );
    } else claim(variable, from, `"${from}", renamed to "${to}",`);
  }
  return [...problems];
}

export interface ManifestInput {
  engineVersion: string;
  collections: readonly TokenCollection[];
  iconDefaults: { variant: string; weight: string };
  components: readonly { contract: ComponentContract; design: DesignDefinition }[];
  records?: readonly IdentityRecord[];
  /** The collections before a project's token overrides. Overridden tokens record these values. */
  defaults?: readonly TokenCollection[];
}

function manifestCollection(
  collection: TokenCollection,
  defaults: TokenCollection | undefined,
): ManifestCollection {
  const reference = collection.tokens[collection.defaultMode];
  if (!reference) throw new Error(`Collection "${collection.id}" has no default mode tokens.`);
  const byMode = (source: TokenCollection, mode: string) =>
    new Map(flattenTokens(source.tokens[mode] ?? {}).map((entry) => [entry.path, entry.token]));
  const modes = new Map(collection.modes.map((mode) => [mode, byMode(collection, mode)]));
  const defaultModes = defaults
    ? new Map(defaults.modes.map((mode) => [mode, byMode(defaults, mode)]))
    : undefined;
  const tokens = flattenTokens(reference).map(({ path, token }) => {
    const values: Record<string, ManifestTokenValue> = {};
    const overridden: Record<string, ManifestTokenValue> = {};
    for (const mode of collection.modes) {
      const modeToken = modes.get(mode)?.get(path);
      if (!modeToken) throw new Error(`Token "${path}" is missing in mode "${mode}".`);
      if (tokenKey(path, modeToken) !== tokenKey(path, token)) {
        throw new Error(`Token "${path}" has a different key in mode "${mode}".`);
      }
      values[mode] = manifestValue(modeToken);
      const before = defaultModes?.get(mode)?.get(path);
      if (before && stableStringify(before.$value) !== stableStringify(modeToken.$value)) {
        overridden[mode] = manifestValue(before);
      }
    }
    const entry: ManifestToken = { path, type: token.$type, cssVar: cssVar(path), values };
    const key = tokenKey(path, token);
    if (key !== path) entry.key = key;
    if (token.$description) entry.description = token.$description;
    if (Object.keys(overridden).length > 0) entry.defaults = overridden;
    return entry;
  });
  const result: ManifestCollection = {
    id: collection.id,
    name: collection.name,
    modes: [...collection.modes],
    defaultMode: collection.defaultMode,
    tokens,
  };
  if (collection.modeAttribute) result.modeAttribute = collection.modeAttribute;
  return result;
}

/**
 * Builds the manifest the Figma plugin, the runtime and agents read. Throws if any contract or
 * design is invalid, binds to a token that doesn't exist, or components contain each other.
 * Components come after the components they place. The output is deterministic.
 */
export function createManifest(input: ManifestInput): EngineManifest {
  const resolver = createTokenResolver(input.collections);
  const problems: string[] = [];
  const referenced = new Set<string>();
  const contracts = new Map(input.components.map(({ contract }) => [contract.id, contract]));
  const designs = new Map(input.components.map(({ contract, design }) => [contract.id, design]));
  const classes = new Map<string, string>();
  for (const { contract } of input.components) {
    const className = componentClass(contract);
    const owner = classes.get(className);
    if (owner === contract.id) problems.push(`${contract.id} is defined twice.`);
    else if (owner)
      problems.push(`${contract.id} and ${owner} both have the class "${className}".`);
    classes.set(className, contract.id);
    const reserved =
      namespaceOf(contract.id) === ENGINE_NAMESPACE &&
      reservedWordProblem(contract.id.slice(ENGINE_NAMESPACE.length + 1));
    if (reserved) problems.push(`${contract.id}: ${reserved}`);
  }
  const tokenRecords = (input.records ?? []).filter(
    (record): record is TokenRecord => record.kind === "token",
  );
  problems.push(...variableProblems(input.collections, tokenRecords));
  const { ordered, cycles } = orderByDependency(input.components, ({ contract, design }) =>
    dependencies(contract, design),
  );
  for (const cycle of cycles) problems.push(`Components contain each other: ${cycle.join(" > ")}.`);

  const components = ordered.map(({ contract, design }) => {
    const issues = [
      ...validateContract(contract),
      ...validateDesign(design, contract, {
        hasToken: (path) => resolver.collectionOf(path) !== undefined,
        tokenType: (path) => resolver.get(path)?.$type,
        component: (id) => contracts.get(id),
        design: (id) => designs.get(id),
      }),
    ];
    for (const [name, slot] of Object.entries(contract.slots ?? {})) {
      for (const id of slot.kind === "content" ? slot.accepts : []) {
        if (!contracts.has(id))
          issues.push({
            code: "invalid_definition",
            path: `slots.${name}`,
            message: `Accepts unknown component "${id}".`,
          });
      }
    }
    for (const issue of issues) problems.push(`${contract.id} ${issue.path}: ${issue.message}`);
    walkDesign(design.root, (node) => {
      if (node.kind !== "icon") return;
      if ("icon" in node.source) referenced.add(node.source.icon.id);
      if (node.placeholder) referenced.add(node.placeholder.id);
    });
    const component: ManifestComponent = {
      id: contract.id,
      namespace: namespaceOf(contract.id),
      name: contract.name,
      version: contract.version,
      hash: contentHash({ contract, design }),
      className: componentClass(contract),
      contract,
      design,
      schema: toJSONSchema(contract),
    };
    return component;
  });

  const records = input.records ?? [];
  for (const issue of identityIssues(identityEntries(input), records)) {
    problems.push(`${issue.path}: ${issue.message}`);
  }
  if (problems.length > 0) throw new Error(`Invalid definitions:\n${problems.join("\n")}`);

  const collections = input.collections.map((collection) =>
    manifestCollection(
      collection,
      input.defaults?.find(({ id }) => id === collection.id),
    ),
  );
  return {
    manifestVersion: MANIFEST_VERSION,
    engineVersion: input.engineVersion,
    tokens: { hash: contentHash(collections), collections },
    icons: { defaults: { ...input.iconDefaults }, referenced: [...referenced].sort() },
    components,
    records: records.map((record) => ({ ...record })),
  };
}
