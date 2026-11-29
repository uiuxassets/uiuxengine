import type { Migration } from "../plan/index.ts";
import { type Handles, NAMESPACE, propertyKeyOf } from "./read.ts";

export interface MigrationResult {
  /** Instances moved off focused variants, with the property values to set once they exist. */
  swapped: { instance: InstanceNode; set: string; properties: Record<string, boolean> }[];
  removed: number;
  errors: string[];
}

/**
 * Runs a migration before a sync (ADR 0029): renames layers, moves the instances of focused
 * variants to their unfocused variant, and removes the focused variants. The variant property has
 * to be gone before the sync adds a BOOLEAN property of the same name.
 */
export async function runMigration(
  migration: Migration,
  handles: Handles,
): Promise<MigrationResult> {
  for (const [from, to] of Object.entries(migration.renamed)) {
    const node = handles.nodes.get(from);
    if (!node) continue;
    node.setSharedPluginData(NAMESPACE, "id", to);
    handles.nodes.delete(from);
    handles.nodes.set(to, node);
  }
  const result: MigrationResult = { swapped: [], removed: 0, errors: [] };
  for (const [from, { variant, set, properties }] of Object.entries(migration.replaced)) {
    const old = handles.nodes.get(from);
    const target = handles.nodes.get(variant);
    if (old?.type !== "COMPONENT" || target?.type !== "COMPONENT") {
      result.errors.push(`Couldn't replace ${from} with ${variant}.`);
      continue;
    }
    for (const instance of await old.getInstancesAsync()) {
      instance.swapComponent(target);
      result.swapped.push({ instance, set, properties });
    }
    for (const id of [...handles.nodes.keys()]) {
      if (id === from || id.startsWith(`${from}/`)) handles.nodes.delete(id);
    }
    old.remove();
    result.removed += 1;
  }
  return result;
}

/** Turns the toggled properties on for the instances a migration moved, once the sync added them. */
export function finishMigration(result: MigrationResult, handles: Handles): string[] {
  const errors: string[] = [];
  for (const { instance, set, properties } of result.swapped) {
    const node = handles.componentSets.get(set);
    if (!node || instance.removed) continue;
    const keyOf = propertyKeyOf(node);
    const values: Record<string, boolean> = {};
    for (const name of Object.keys(instance.componentProperties)) {
      const value = properties[keyOf(name)];
      if (value !== undefined) values[name] = value;
    }
    try {
      instance.setProperties(values);
    } catch (error) {
      errors.push(`Couldn't turn focus on for "${instance.name}": ${String(error)}`);
    }
  }
  return errors;
}
