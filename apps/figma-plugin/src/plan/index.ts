import { type EngineManifest, MANIFEST_VERSION } from "@uiuxengine/core";
import { planComponentSet } from "./component.ts";
import { flattenNodes } from "./diff.ts";
import { planStyles } from "./styles.ts";
import type { ComponentSetPlan, SyncPlan } from "./types.ts";
import { planCollections } from "./variables.ts";

export * from "./component.ts";
export * from "./diff.ts";
export * from "./icons.ts";
export * from "./migrate.ts";
export * from "./styles.ts";
export type * from "./types.ts";
export * from "./variables.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Checks the parts of a manifest the plugin relies on before planning. */
export function parseManifest(input: unknown): EngineManifest {
  if (!isRecord(input)) throw new Error("The manifest must be a JSON object.");
  if (input.manifestVersion !== MANIFEST_VERSION) {
    throw new Error(
      `Unsupported manifest version ${String(input.manifestVersion)}. This plugin reads version ${MANIFEST_VERSION}.`,
    );
  }
  if (!isRecord(input.tokens) || !Array.isArray(input.tokens.collections)) {
    throw new Error("The manifest has no token collections.");
  }
  if (!Array.isArray(input.components)) throw new Error("The manifest has no components.");
  return input as unknown as EngineManifest;
}

/** The complete desired Figma state for a manifest. */
export function planSync(manifest: EngineManifest): SyncPlan {
  // The manifest lists components after the components they contain, which plan first.
  const sets = new Map<string, ComponentSetPlan>();
  const componentSets = manifest.components.map((component) => {
    const set = planComponentSet(component, manifest, sets);
    sets.set(set.id, set);
    return set;
  });
  const icons = new Map<string, { id: string; style: string; weight: string }>();
  for (const set of componentSets) {
    for (const variant of set.variants) {
      for (const node of flattenNodes(variant.root)) {
        if (node.props.kind === "icon") {
          const { id, style, weight } = node.props.icon;
          icons.set(`${id}/${style}/${weight}`, { id, style, weight });
        }
      }
    }
  }
  return {
    engineVersion: manifest.engineVersion,
    collections: planCollections(manifest),
    styles: planStyles(manifest),
    componentSets,
    icons: [...icons.values()].sort((a, b) => a.id.localeCompare(b.id)),
    unsupported: [
      ...componentSets.flatMap((set) =>
        set.unsupported.map((message) => `${set.name}: ${message}`),
      ),
      "Focus rings, transitions and other browser-only styles in *.platform.css aren't synced.",
    ],
  };
}
