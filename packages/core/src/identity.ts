import {
  flattenTokens,
  type TokenCollection,
  type TokenRecord,
  tokenKey,
} from "@uiuxengine/tokens";
import type { ComponentContract } from "./contract.ts";
import { type DesignDefinition, type DesignNode, walkDesign } from "./design.ts";
import type { Issue } from "./issues.ts";

export type IdentityKind = "token" | "component" | "part" | "prop" | "value" | "slot";

/**
 * Where a component record applies, by current names: `component` is the component's name for
 * parts, props, slots and values, and `prop` is the prop's name for values.
 */
interface RecordScope {
  component?: string | undefined;
  prop?: string | undefined;
}

type ComponentKind = Exclude<IdentityKind, "token">;

export type ComponentRecord =
  | ({ kind: ComponentKind; from: string; to: string; since: string } & RecordScope)
  | ({ kind: ComponentKind; from: string; removed: true; since: string } & RecordScope);

/**
 * A rename or removal, as compatibility metadata for code: CSS aliases and validation messages.
 * Identity in design tools comes from keys, never from these records (ADR 0012). Names are the
 * ones consumers write: token paths, component names, part ids, prop, slot and value names.
 */
export type IdentityRecord = TokenRecord | ComponentRecord;

export function componentKey(contract: ComponentContract): string {
  return contract.key ?? contract.id;
}

/** The key of a prop or slot. */
export function propKey(contract: ComponentContract, name: string): string {
  return (contract.props[name] ?? contract.slots?.[name])?.key ?? name;
}

export function valueKey(contract: ComponentContract, prop: string, value: string): string {
  const def = contract.props[prop];
  return def?.kind === "enum" ? (def.valueKeys?.[value] ?? value) : value;
}

export function partKey(node: DesignNode): string {
  return node.key ?? node.id;
}

/** One named, keyed thing. The baseline guard compares lists of these between versions. */
export interface IdentityEntry {
  kind: IdentityKind;
  /** Where the key must be unique, built from keys, so it survives renames of the enclosing things. */
  scope: string;
  key: string;
  /** The current name. */
  name: string;
  /** Current names of the enclosing component and prop, to match records against. */
  component?: string;
  prop?: string;
}

export interface IdentityInput {
  collections: readonly TokenCollection[];
  components: readonly { contract: ComponentContract; design: DesignDefinition }[];
}

export function identityEntries(input: IdentityInput): IdentityEntry[] {
  const entries: IdentityEntry[] = [];
  for (const collection of input.collections) {
    const reference = collection.tokens[collection.defaultMode] ?? {};
    for (const { path, token } of flattenTokens(reference)) {
      entries.push({ kind: "token", scope: "tokens", key: tokenKey(path, token), name: path });
    }
  }
  for (const { contract, design } of input.components) {
    const key = componentKey(contract);
    const component = contract.name;
    entries.push({ kind: "component", scope: "components", key, name: component });
    walkDesign(design.root, (node) => {
      entries.push({ kind: "part", scope: key, key: partKey(node), name: node.id, component });
    });
    for (const [name, def] of Object.entries(contract.props)) {
      const prop = propKey(contract, name);
      entries.push({ kind: "prop", scope: `${key}/props`, key: prop, name, component });
      if (def.kind !== "enum") continue;
      for (const value of def.values) {
        entries.push({
          kind: "value",
          scope: `${key}/props/${prop}`,
          key: valueKey(contract, name, value),
          name: value,
          component,
          prop: name,
        });
      }
    }
    for (const name of Object.keys(contract.slots ?? {})) {
      const slot = propKey(contract, name);
      entries.push({ kind: "slot", scope: `${key}/props`, key: slot, name, component });
    }
  }
  return entries;
}

function inScope(record: IdentityRecord, kind: IdentityKind, scope: RecordScope): boolean {
  if (record.kind !== kind) return false;
  if (record.kind === "token") return true;
  return record.component === scope.component && record.prop === scope.prop;
}

/**
 * The current name for a former name, following chains of renames. Undefined when there is no
 * record, or when the chain ends in a removal.
 */
export function resolveRename(
  records: readonly IdentityRecord[],
  kind: IdentityKind,
  name: string,
  scope: RecordScope = {},
): string | undefined {
  const seen = new Set<string>();
  let current = name;
  for (;;) {
    const record = records.find((entry) => entry.from === current && inScope(entry, kind, scope));
    if (!record || seen.has(current)) return current === name ? undefined : current;
    if (!("to" in record)) return undefined;
    seen.add(current);
    current = record.to;
  }
}

function describe(record: IdentityRecord): string {
  const owner = record.kind === "token" ? [] : [record.component, record.prop].filter(Boolean);
  return `${record.kind} "${record.from}"${owner.length > 0 ? ` of ${owner.join(".")}` : ""}`;
}

/**
 * Checks that keys are unique where they must be, and that records describe former names: a
 * record's `from` must not be a live name, and a rename chain must end at one.
 */
export function identityIssues(
  entries: readonly IdentityEntry[],
  records: readonly IdentityRecord[],
): Issue[] {
  const issues: Issue[] = [];
  const problem = (path: string, message: string) =>
    issues.push({ code: "invalid_definition", path, message });

  const owners = new Map<string, IdentityEntry>();
  for (const entry of entries) {
    const id = `${entry.scope}\u0000${entry.key}`;
    const owner = owners.get(id);
    if (owner) {
      problem(
        entry.scope,
        `${entry.kind} "${entry.name}" and ${owner.kind} "${owner.name}" share the key "${entry.key}". A new name that reuses a former one needs its own key.`,
      );
    } else owners.set(id, entry);
  }

  const live = (kind: IdentityKind, name: string, scope: RecordScope) =>
    entries.some(
      (entry) =>
        entry.kind === kind &&
        entry.name === name &&
        (kind === "token" ||
          kind === "component" ||
          (entry.component === scope.component && entry.prop === scope.prop)),
    );

  for (const [index, record] of records.entries()) {
    const scope = record.kind === "token" ? {} : record;
    if (live(record.kind, record.from, scope)) {
      problem(
        `records.${index}`,
        `${describe(record)} is still in use. A record's "from" must be a former name.`,
      );
      continue;
    }
    if (!("to" in record)) continue;
    const target = resolveRename(records, record.kind, record.from, scope);
    if (target === undefined || !live(record.kind, target, scope)) {
      problem(
        `records.${index}`,
        `${describe(record)} is renamed to "${target ?? record.to}", which doesn't exist.`,
      );
    }
  }
  return issues;
}

/**
 * Compares the identities of the last published version with the current ones. Every key must
 * still exist, and every renamed or removed name needs a record. Things inside a removed
 * component or prop are covered by that removal.
 */
export function checkIdentity(
  baseline: readonly IdentityEntry[],
  current: readonly IdentityEntry[],
  records: readonly IdentityRecord[],
): Issue[] {
  const issues: Issue[] = [];
  const byKey = new Map(current.map((entry) => [`${entry.scope}\u0000${entry.key}`, entry]));
  const scopes = new Set(current.map((entry) => entry.scope));
  const nameOf = (scope: string, key: string | undefined) =>
    byKey.get(`${scope}\u0000${key}`)?.name;

  for (const entry of baseline) {
    const match = byKey.get(`${entry.scope}\u0000${entry.key}`);
    const at = `${entry.kind}.${entry.name}`;
    if (match) {
      if (match.name === entry.name) continue;
      const scope = { component: match.component, prop: match.prop };
      if (resolveRename(records, entry.kind, entry.name, scope) !== match.name) {
        issues.push({
          code: "invalid_definition",
          path: at,
          message: `${entry.kind} "${entry.name}" is now "${match.name}" but has no rename record.`,
        });
      }
      continue;
    }
    const enclosing = entry.kind === "token" || entry.kind === "component";
    if (!enclosing && !scopes.has(entry.scope)) continue;
    const [component, , prop] = entry.scope.split("/");
    const scope = enclosing
      ? {}
      : {
          component: nameOf("components", component),
          prop: entry.kind === "value" ? nameOf(`${component}/props`, prop) : undefined,
        };
    const removed = records.some(
      (record) =>
        "removed" in record && record.from === entry.name && inScope(record, entry.kind, scope),
    );
    if (!removed) {
      issues.push({
        code: "invalid_definition",
        path: at,
        message: `${entry.kind} "${entry.name}" (key "${entry.key}") is gone. Keys never change after a release; record a removal if that is intended.`,
      });
    }
  }
  return issues;
}
