import { type DocumentSnapshot, flattenNodes } from "./diff.ts";
import type { SyncPlan } from "./types.ts";

/**
 * How a document synced while a focus dimension was a variant property maps onto a plan where a
 * BOOLEAN property toggles it (ADR 0029). A node of an unfocused variant is the same node under an
 * id without the dimension, so it is renamed and keeps its instances and overrides. A focused
 * variant is replaced: its instances in the file move to the unfocused variant with the property on,
 * and the variant is removed.
 */
export interface Migration {
  /** New ids of nodes, by old id. */
  renamed: Record<string, string>;
  /** Focused variant roots by old id, with the variant root that replaces them and its property. */
  replaced: Record<string, { variant: string; set: string; properties: Record<string, boolean> }>;
}

export function planMigration(plan: SyncPlan, ids: Iterable<string>): Migration {
  const migration: Migration = { renamed: {}, replaced: {} };
  const existing = new Set(ids);
  const planned = new Set(
    plan.componentSets.flatMap((set) =>
      set.variants.flatMap((variant) => flattenNodes(variant.root).map((node) => node.id)),
    ),
  );
  for (const set of plan.componentSets) {
    const toggles = new Set(set.toggles ?? []);
    if (toggles.size === 0) continue;
    const prefix = `${set.id}/`;
    for (const id of existing) {
      if (!id.startsWith(prefix)) continue;
      const rest = id.slice(prefix.length);
      const end = rest.indexOf("/");
      const key = end === -1 ? rest : rest.slice(0, end);
      const tail = end === -1 ? "" : rest.slice(end);
      const segments = key.split(",").map((segment) => segment.split("="));
      const removed = segments.filter(([name]) => name !== undefined && toggles.has(name));
      if (removed.length === 0) continue;
      const kept = segments.filter((segment) => !removed.includes(segment));
      const target = `${prefix}${kept.map((segment) => segment.join("=")).join(",")}${tail}`;
      if (!planned.has(target)) continue;
      if (removed.every(([, value]) => value === "false")) {
        if (!existing.has(target)) migration.renamed[id] = target;
      } else if (tail === "") {
        migration.replaced[id] = {
          variant: target,
          set: set.id,
          properties: Object.fromEntries(removed.map(([name, value]) => [name, value === "true"])),
        };
      }
    }
  }
  return migration;
}

/**
 * The snapshot as it reads once the migration has run: renamed nodes under their new ids, and
 * replaced variants gone with their layers.
 */
export function migrateSnapshot(
  snapshot: DocumentSnapshot,
  migration: Migration,
): DocumentSnapshot {
  const replaced = Object.keys(migration.replaced);
  const nodes: DocumentSnapshot["nodes"] = {};
  for (const [id, observed] of Object.entries(snapshot.nodes)) {
    if (replaced.some((root) => id === root || id.startsWith(`${root}/`))) continue;
    nodes[migration.renamed[id] ?? id] = observed;
  }
  return { ...snapshot, nodes };
}

/** What a migration does, one line per component set, for the preview. */
export function describeMigration(plan: SyncPlan, migration: Migration): string[] {
  return plan.componentSets.flatMap((set) => {
    const toggles = (set.toggles ?? []).map((name) => `"${name}"`).join(", ");
    const inSet = (id: string) => id.startsWith(`${set.id}/`);
    const renamed = Object.keys(migration.renamed).filter(inSet).length;
    const replaced = Object.keys(migration.replaced).filter(inSet).length;
    if (renamed + replaced === 0) return [];
    return [
      `${set.name}: ${toggles} becomes a property. ${renamed} layers keep their instances under new ids, and ${replaced} focused variants are removed after their instances in this file switch to the property.`,
    ];
  });
}
