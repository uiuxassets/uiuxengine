import { stableStringify } from "@uiuxengine/core";
import type {
  CollectionPlan,
  ComponentPropertyPlan,
  ComponentSetPlan,
  EffectStylePlan,
  NodePlan,
  NodeProps,
  StylePlan,
  SyncPlan,
  TextStylePlan,
  VariablePlan,
} from "./types.ts";

export type Status = "create" | "update" | "unchanged" | "conflict";

export interface Change {
  kind: "collection" | "variable" | "style" | "componentSet" | "node";
  id: string;
  label: string;
  status: Status;
  /** For updates, the fields that will change. For conflicts, the fields edited in Figma. */
  fields: string[];
}

/** What the Figma layer read from the document for one Engine-managed object. */
export interface Observed<T> {
  actual: T;
  /** The state the plugin applied last time, from shared plugin data. */
  applied?: T;
  /** Fields whose bindings are right but whose rendering in Figma is out of date. */
  stale?: string[];
}

export type CollectionState = { name: string; modes: string[] };
export type VariableState = Omit<VariablePlan, "path" | "collection">;
/** A style's bindings. The literal values follow from them, so they aren't compared. */
export type StyleState =
  | Omit<TextStylePlan, "id" | "literal">
  | Omit<EffectStylePlan, "id" | "literal">;
/**
 * Variant options and defaults follow layer order and position in Figma, so variant values compare
 * as sorted sets and variant defaults aren't compared.
 */
export type ComponentPropertyState =
  | { name: string; type: "VARIANT"; values: string[] }
  | Exclude<ComponentPropertyPlan, { type: "VARIANT" }>;

export type ComponentSetState = {
  name: string;
  description: string;
  fill?: string;
  properties: ComponentPropertyState[];
};

/** How nodes refer to a property: by key, which is the name unless the property was renamed. */
export function propertyKey(property: ComponentPropertyPlan | ComponentPropertyState): string {
  return ("key" in property ? property.key : undefined) ?? property.name;
}

export function normalizeProperties(
  properties: readonly (ComponentPropertyPlan | ComponentPropertyState)[],
): ComponentPropertyState[] {
  return properties
    .map(
      (property): ComponentPropertyState =>
        property.type === "VARIANT"
          ? { name: property.name, type: "VARIANT", values: [...property.values].sort() }
          : property,
    )
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

export interface DocumentSnapshot {
  collections: Record<string, Observed<CollectionState>>;
  variables: Record<string, Observed<VariableState>>;
  styles: Record<string, Observed<StyleState>>;
  componentSets: Record<string, Observed<ComponentSetState>>;
  nodes: Record<string, Observed<NodeProps>>;
}

export function emptySnapshot(): DocumentSnapshot {
  return { collections: {}, variables: {}, styles: {}, componentSets: {}, nodes: {} };
}

function changedFields(a: unknown, b: unknown): string[] {
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return stableStringify(a) === stableStringify(b) ? [] : ["value"];
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys]
    .filter(
      (key) =>
        stableStringify((a as Record<string, unknown>)[key]) !==
        stableStringify((b as Record<string, unknown>)[key]),
    )
    .sort();
}

/**
 * Compares desired, last applied and actual state. A node whose actual state differs from what the
 * plugin applied was edited in Figma: that is a conflict, never silently overwritten.
 */
export function compare<T>(
  desired: T,
  observed: Observed<T> | undefined,
): { status: Status; fields: string[] } {
  if (!observed) return { status: "create", fields: [] };
  const { actual, applied, stale } = observed;
  if (stableStringify(desired) === stableStringify(actual)) {
    return stale?.length
      ? { status: "update", fields: [...stale].sort() }
      : { status: "unchanged", fields: [] };
  }
  if (applied !== undefined && stableStringify(applied) !== stableStringify(actual)) {
    return { status: "conflict", fields: changedFields(applied, actual) };
  }
  return { status: "update", fields: changedFields(actual, desired) };
}

export function collectionState(plan: CollectionPlan): CollectionState {
  return { name: plan.name, modes: plan.modes };
}

export function variableState(plan: VariablePlan): VariableState {
  const { path: _path, collection: _collection, ...state } = plan;
  return state;
}

export function styleState(plan: StylePlan): StyleState {
  const { id: _id, literal: _literal, ...state } = plan;
  return state;
}

export function componentSetState(plan: ComponentSetPlan): ComponentSetState {
  return {
    name: plan.name,
    description: plan.description,
    ...(plan.fill ? { fill: plan.fill } : {}),
    properties: normalizeProperties(plan.properties),
  };
}

export function flattenNodes(node: NodePlan): NodePlan[] {
  return [node, ...node.children.flatMap(flattenNodes)];
}

export function diffSync(plan: SyncPlan, snapshot: DocumentSnapshot): Change[] {
  const changes: Change[] = [];
  for (const collection of plan.collections) {
    changes.push({
      kind: "collection",
      id: collection.id,
      label: collection.name,
      ...compare(collectionState(collection), snapshot.collections[collection.id]),
    });
    for (const variable of collection.variables) {
      changes.push({
        kind: "variable",
        id: variable.path,
        label: `${collection.name} / ${variable.name}`,
        ...compare(variableState(variable), snapshot.variables[variable.path]),
      });
    }
  }
  for (const style of plan.styles) {
    changes.push({
      kind: "style",
      id: style.id,
      label: `${style.type === "TEXT" ? "Text style" : "Effect style"} / ${style.name}`,
      ...compare(styleState(style), snapshot.styles[style.id]),
    });
  }
  for (const set of plan.componentSets) {
    changes.push({
      kind: "componentSet",
      id: set.id,
      label: set.name,
      ...compare(componentSetState(set), snapshot.componentSets[set.id]),
    });
    for (const variant of set.variants) {
      for (const node of flattenNodes(variant.root)) {
        changes.push({
          kind: "node",
          id: node.id,
          label:
            node === variant.root
              ? `${set.name} / ${variant.name}`
              : `${set.name} / ${variant.name} / ${node.props.name}`,
          ...compare(node.props, snapshot.nodes[node.id]),
        });
      }
    }
  }
  return changes;
}

export interface SyncSummary {
  create: number;
  update: number;
  unchanged: number;
  conflict: number;
  /** Engine objects in the document that the plan no longer contains. They are left in place. */
  obsolete: string[];
}

/**
 * Changes that still differ when the document is read back after an apply, other than the
 * conflicts the apply was told to keep. Empty when Figma holds exactly what was applied.
 */
export function unverifiedChanges(
  applied: readonly Change[],
  after: readonly Change[],
  options: { overwriteConflicts: boolean },
): Change[] {
  const key = (change: Change) => `${change.kind}:${change.id}`;
  const kept = new Set(
    options.overwriteConflicts
      ? []
      : applied.filter((change) => change.status === "conflict").map(key),
  );
  return after.filter((change) => change.status !== "unchanged" && !kept.has(key(change)));
}

export function summarize(changes: Change[], snapshot: DocumentSnapshot): SyncSummary {
  const summary: SyncSummary = { create: 0, update: 0, unchanged: 0, conflict: 0, obsolete: [] };
  for (const change of changes) summary[change.status] += 1;
  const planned = new Set(changes.map((change) => change.id));
  for (const id of [
    ...Object.keys(snapshot.collections),
    ...Object.keys(snapshot.variables),
    ...Object.keys(snapshot.styles),
    ...Object.keys(snapshot.componentSets),
    ...Object.keys(snapshot.nodes),
  ]) {
    if (!planned.has(id)) summary.obsolete.push(id);
  }
  return summary;
}
