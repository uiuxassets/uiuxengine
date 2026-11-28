import {
  aliasTarget,
  createTokenResolver,
  cssVar,
  flattenTokens,
  isAlias,
  isCompositeType,
  type SingleTokenType,
  type Token,
  type TokenCollection,
  type TokenType,
  type TokenValueByType,
  tokenKey,
} from "@uiuxengine/tokens";
import { dependencies, orderByDependency } from "./composition.ts";
import type { ComponentContract } from "./contract.ts";
import type { DesignDefinition } from "./design.ts";
import { walkDesign } from "./design.ts";
import { componentClass } from "./design-resolve.ts";
import { validateDesign } from "./design-validate.ts";
import { contentHash } from "./hash.ts";
import { type IdentityRecord, identityEntries, identityIssues } from "./identity.ts";
import { type JsonSchema, toJSONSchema } from "./json-schema.ts";
import { validateContract } from "./validate.ts";

export const MANIFEST_VERSION = 1;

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
    /** Style and weight for icon references that don't set them. */
    defaults: { style: string; weight: string };
    /** Icons that designs use directly or as placeholders. */
    referenced: string[];
  };
  components: ManifestComponent[];
  /** Renamed and removed names, for tools that explain them. Identity comes from keys. */
  records: IdentityRecord[];
}

export interface ManifestInput {
  engineVersion: string;
  collections: readonly TokenCollection[];
  iconDefaults: { style: string; weight: string };
  components: readonly { contract: ComponentContract; design: DesignDefinition }[];
  records?: readonly IdentityRecord[];
}

function manifestCollection(collection: TokenCollection): ManifestCollection {
  const reference = collection.tokens[collection.defaultMode];
  if (!reference) throw new Error(`Collection "${collection.id}" has no default mode tokens.`);
  const tokens = flattenTokens(reference).map(({ path, token }) => {
    const values: Record<string, ManifestTokenValue> = {};
    for (const mode of collection.modes) {
      const tree = collection.tokens[mode];
      const modeToken = tree
        ? flattenTokens(tree).find((entry) => entry.path === path)?.token
        : undefined;
      if (!modeToken) throw new Error(`Token "${path}" is missing in mode "${mode}".`);
      if (tokenKey(path, modeToken) !== tokenKey(path, token)) {
        throw new Error(`Token "${path}" has a different key in mode "${mode}".`);
      }
      values[mode] = manifestValue(modeToken);
    }
    const entry: ManifestToken = { path, type: token.$type, cssVar: cssVar(path), values };
    const key = tokenKey(path, token);
    if (key !== path) entry.key = key;
    if (token.$description) entry.description = token.$description;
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

  const collections = input.collections.map(manifestCollection);
  return {
    manifestVersion: MANIFEST_VERSION,
    engineVersion: input.engineVersion,
    tokens: { hash: contentHash(collections), collections },
    icons: { defaults: { ...input.iconDefaults }, referenced: [...referenced].sort() },
    components,
    records: records.map((record) => ({ ...record })),
  };
}
