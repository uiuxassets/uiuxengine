import {
  type DesignContext,
  type DesignDefinition,
  type DesignNode,
  isTokenRef,
  type ResolvedNode,
  resolveDesign,
} from "@uiuxengine/core";
import {
  aliasTarget,
  compositeRefs,
  createTokenResolver,
  cssVar,
  flattenTokens,
  isAlias,
  type Token,
  type TokenCollection,
  type TokenResolver,
  type TokenType,
} from "@uiuxengine/tokens";

/** Where a design binds a token: a property of a part, at rest or set by a rule. */
export interface TokenUse {
  component: string;
  part: string;
  /** The property, as a path into the part: `style.background`, `layout.padding.x`. */
  property: string;
  /** The rule that sets it, or undefined for the part's own value. */
  rule?: string;
}

/** A token's value in one mode of its collection. */
export interface ModeValue {
  mode: string;
  /** Token paths followed to the value, starting with the token itself. */
  chain: string[];
  /** The value as CSS writes it. */
  value: string;
  /** For colors, the hex value, to paint a swatch. */
  color?: string;
}

export interface TokenEntry {
  path: string;
  collection: string;
  type: TokenType;
  description?: string;
  cssVar: string;
  modes: ModeValue[];
  /** Tokens whose value refers to this one in some mode, composites included. */
  referencedBy: string[];
  /** Design bindings to this token. */
  uses: TokenUse[];
}

export type TokenIndex = ReadonlyMap<string, TokenEntry>;

function walkRefs(
  value: unknown,
  path: string,
  found: (property: string, token: string) => void,
): void {
  if (isTokenRef(value)) {
    found(path, value.token);
    return;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return;
  for (const [key, child] of Object.entries(value)) {
    if (key === "children" || key === "placeholder" || key === "props") continue;
    walkRefs(child, path ? `${path}.${key}` : key, found);
  }
}

/** Every token binding of a design: each part's own values, then each rule's. */
export function designUses(design: DesignDefinition): (TokenUse & { token: string })[] {
  const uses: (TokenUse & { token: string })[] = [];
  const visit = (node: DesignNode) => {
    walkRefs(node, "", (property, token) =>
      uses.push({ component: design.component, part: node.id, property, token }),
    );
    if (node.kind === "frame") node.children.forEach(visit);
  };
  visit(design.root);
  for (const rule of design.rules) {
    for (const [part, override] of Object.entries(rule.set)) {
      walkRefs(override, "", (property, token) =>
        uses.push({ component: design.component, part, property, rule: rule.id, token }),
      );
    }
  }
  return uses;
}

/** A token value as the docs show it, with the color for a swatch. */
export function formatValue(type: TokenType, value: unknown): { value: string; color?: string } {
  if (type === "color") {
    const hex = (value as { hex: string }).hex;
    return { value: hex, color: hex };
  }
  if (type === "dimension") return { value: `${(value as { value: number }).value}px` };
  if (type === "duration") return { value: `${(value as { value: number }).value}ms` };
  if (type === "fontFamily") return { value: (value as string[]).join(", ") };
  return { value: String(value) };
}

/** A token's value in each mode of its collection, with the aliases followed to reach it. */
export function modeValues(
  resolver: TokenResolver,
  collection: TokenCollection,
  path: string,
): ModeValue[] {
  return collection.modes.map((mode) => {
    const modes = { [collection.id]: mode };
    const token = resolver.get(path, modes) as Token;
    if (token.$type === "typography" || token.$type === "shadow") {
      const refs = compositeRefs(token);
      const parts = refs.map((ref) => {
        const resolved = resolver.resolve(ref.path, modes);
        const shown = formatValue(resolved.type, resolved.value).value;
        return `${ref.layer === undefined ? "" : `${ref.layer}.`}${ref.field} ${shown}`;
      });
      return { mode, chain: [path], value: parts.join(", ") };
    }
    const resolved = resolver.resolve(path, modes);
    return { mode, chain: resolved.chain, ...formatValue(resolved.type, resolved.value) };
  });
}

/**
 * Every token of the collections with its values per mode, the tokens that refer to it and the
 * design parts bound to it. Built from public APIs only.
 */
export function tokenIndex(
  collections: readonly TokenCollection[],
  designs: Iterable<DesignDefinition>,
): TokenIndex {
  const resolver = createTokenResolver(collections);
  const index = new Map<string, TokenEntry>();
  const referencedBy = new Map<string, Set<string>>();
  const refer = (target: string, from: string) => {
    const set = referencedBy.get(target) ?? new Set<string>();
    set.add(from);
    referencedBy.set(target, set);
  };

  for (const collection of collections) {
    for (const mode of collection.modes) {
      for (const { path, token } of flattenTokens(collection.tokens[mode] ?? {})) {
        if (isAlias(token.$value)) refer(aliasTarget(token.$value), path);
        for (const ref of compositeRefs(token)) refer(ref.path, path);
        if (index.has(path)) continue;
        index.set(path, {
          path,
          collection: collection.id,
          type: token.$type,
          ...(token.$description ? { description: token.$description } : {}),
          cssVar: cssVar(path),
          modes: modeValues(resolver, collection, path),
          referencedBy: [],
          uses: [],
        });
      }
    }
  }
  for (const [path, from] of referencedBy) {
    const entry = index.get(path);
    if (entry) entry.referencedBy = [...from].sort();
  }
  for (const design of designs) {
    for (const { token, ...use } of designUses(design)) index.get(token)?.uses.push(use);
  }
  return index;
}

/** A contract name as people read it: `menuItem` is "Menu Item". */
export const displayName = (name: string) =>
  name.charAt(0).toUpperCase() + name.slice(1).replace(/([a-z])([A-Z])/g, "$1 $2");

/** The tokens and components a token reaches, following references transitively. */
export function dependentsOf(
  index: TokenIndex,
  path: string,
): { tokens: string[]; components: string[] } {
  const tokens = new Set<string>();
  const components = new Set<string>();
  const queue = [path];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    const entry = index.get(current);
    if (!entry) continue;
    for (const use of entry.uses) components.add(use.component);
    for (const next of entry.referencedBy) {
      if (tokens.has(next)) continue;
      tokens.add(next);
      queue.push(next);
    }
  }
  return { tokens: [...tokens].sort(), components: [...components].sort() };
}

/** A token a visible part uses for the current props and state, and the rule that set it. */
export interface PartToken {
  part: string;
  property: string;
  token: string;
  /** The last rule that changed it, or undefined when it is the part's own value. */
  rule?: string;
}

function resolvedRefs(root: ResolvedNode): Map<string, string> {
  const refs = new Map<string, string>();
  const visit = (node: ResolvedNode) => {
    walkRefs(node, "", (property, token) => refs.set(`${node.id}\u0000${property}`, token));
    if (node.kind === "frame") node.children.forEach(visit);
  };
  visit(root);
  return refs;
}

/**
 * The tokens each part uses in a context, in part order. A token is attributed to the last rule
 * that changed it: the design is resolved with each prefix of its rules, through the public
 * `resolveDesign`.
 */
export function partTokens(design: DesignDefinition, context: DesignContext): PartToken[] {
  const final = resolvedRefs(resolveDesign(design, context));
  const attributed = new Map<string, string | undefined>();
  let previous = resolvedRefs(resolveDesign({ ...design, rules: [] }, context));
  for (const key of final.keys()) attributed.set(key, undefined);
  design.rules.forEach((rule, index) => {
    const current = resolvedRefs(
      resolveDesign({ ...design, rules: design.rules.slice(0, index + 1) }, context),
    );
    for (const [key, token] of current) {
      if (previous.get(key) !== token) attributed.set(key, rule.id);
    }
    previous = current;
  });
  return [...final].map(([key, token]) => {
    const [part, property] = key.split("\u0000") as [string, string];
    const rule = attributed.get(key);
    return { part, property, token, ...(rule ? { rule } : {}) };
  });
}
