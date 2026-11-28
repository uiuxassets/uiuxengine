import {
  type CompositeRef,
  compositeProblems,
  compositeRefs,
  isCompositeType,
  type ResolvedShadowLayer,
  type ResolvedTypography,
} from "./composite.ts";
import { aliasTarget, isAlias } from "./helpers.ts";
import type { Token, TokenCollection, TokenGroup, TokenType, TokenValueByType } from "./types.ts";

export interface FlatToken {
  path: string;
  token: Token;
}

export function isToken(node: Token | TokenGroup): node is Token {
  return typeof node.$type === "string" && "$value" in node;
}

/** Lists the tokens of a tree in definition order. */
export function flattenTokens(group: TokenGroup, prefix = ""): FlatToken[] {
  const result: FlatToken[] = [];
  for (const [key, node] of Object.entries(group)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (isToken(node)) result.push({ path, token: node });
    else result.push(...flattenTokens(node, path));
  }
  return result;
}

export interface ResolvedToken<T extends TokenType = TokenType> {
  path: string;
  type: T;
  value: TokenValueByType[T];
  /** Token paths followed to reach the value, starting with the requested path. */
  chain: string[];
}

export type ModeSelection = Readonly<Record<string, string>>;

export interface TokenResolver {
  /** The collection that defines a path, or undefined if no collection does. */
  collectionOf(path: string): TokenCollection | undefined;
  /** The token at a path in the given modes, without following aliases. */
  get(path: string, modes?: ModeSelection): Token | undefined;
  /** Follows aliases to a literal value. Throws on unknown paths, cycles and type mismatches. */
  resolve(path: string, modes?: ModeSelection): ResolvedToken;
  /** Resolves every field of a composite token in the given modes. */
  resolveComposite(path: string, modes?: ModeSelection): ResolvedComposite;
}

export type ResolvedComposite =
  | { type: "typography"; value: ResolvedTypography }
  | { type: "shadow"; value: ResolvedShadowLayer[] };

export function createTokenResolver(collections: readonly TokenCollection[]): TokenResolver {
  const index = new Map<string, { collection: TokenCollection; byMode: Map<string, Token> }>();

  for (const collection of collections) {
    for (const mode of collection.modes) {
      const tree = collection.tokens[mode];
      if (!tree) throw new Error(`Collection "${collection.id}" has no tokens for mode "${mode}".`);
      for (const { path, token } of flattenTokens(tree)) {
        const entry = index.get(path) ?? { collection, byMode: new Map<string, Token>() };
        if (entry.collection !== collection) {
          throw new Error(
            `Token "${path}" is defined in both "${entry.collection.id}" and "${collection.id}".`,
          );
        }
        entry.byMode.set(mode, token);
        index.set(path, entry);
      }
    }
  }

  const get = (path: string, modes: ModeSelection = {}) => {
    const entry = index.get(path);
    if (!entry) return undefined;
    const mode = modes[entry.collection.id] ?? entry.collection.defaultMode;
    return entry.byMode.get(mode);
  };

  const problems: string[] = [];
  for (const [path, entry] of index) {
    for (const [mode, token] of entry.byMode) {
      for (const problem of compositeProblems(token, (target) => get(target)?.$type)) {
        problems.push(`${path} (${mode}): ${problem}`);
      }
    }
  }
  if (problems.length > 0) throw new Error(`Invalid composite tokens:\n${problems.join("\n")}`);

  const resolver: TokenResolver = {
    collectionOf: (path) => index.get(path)?.collection,
    get,
    resolveComposite(path, modes = {}) {
      const token = get(path, modes);
      if (!token) throw new Error(`Unknown token "${path}".`);
      if (!isCompositeType(token.$type)) throw new Error(`Token "${path}" isn't a composite.`);
      const value = (field: CompositeRef) => {
        const resolved = resolver.resolve(field.path, modes).value;
        return typeof resolved === "object" && "unit" in resolved ? resolved.value : resolved;
      };
      const refs = compositeRefs(token);
      if (token.$type === "typography") {
        const fields = Object.fromEntries(refs.map((field) => [field.field, value(field)]));
        return { type: "typography", value: fields as unknown as ResolvedTypography };
      }
      const layers: Record<string, unknown>[] = [];
      for (const field of refs) {
        const layer = field.layer ?? 0;
        layers[layer] = { ...layers[layer], [field.field]: value(field) };
      }
      return { type: "shadow", value: layers as unknown as ResolvedShadowLayer[] };
    },
    resolve(path, modes = {}) {
      const chain: string[] = [];
      let current = path;
      let type: TokenType | undefined;
      for (;;) {
        if (chain.includes(current)) {
          throw new Error(`Token alias cycle: ${[...chain, current].join(" -> ")}`);
        }
        chain.push(current);
        const token = get(current, modes);
        if (!token) throw new Error(`Unknown token "${current}" (from "${path}").`);
        if (type && token.$type !== type) {
          throw new Error(`Token "${current}" is ${token.$type}, but "${path}" expects ${type}.`);
        }
        type = token.$type;
        if (!isAlias(token.$value)) {
          return { path, type, value: token.$value, chain } as ResolvedToken;
        }
        current = aliasTarget(token.$value);
      }
    },
  };
  return resolver;
}
