import {
  type ComponentContract,
  type DesignDefinition,
  type EngineManifest,
  MANIFEST_VERSION,
  type ManifestComponent,
  type ManifestToken,
  validateContract,
  validateDesign,
} from "@uiuxengine/core";
import { planComponentSet } from "./component.ts";
import { flattenNodes } from "./diff.ts";
import { planStyles, withUnderlinedStyles } from "./styles.ts";
import type { ComponentSetPlan, SyncPlan } from "./types.ts";
import { planCollections } from "./variables.ts";

export * from "./bundle.ts";
export * from "./component.ts";
export * from "./diff.ts";
export * from "./icons.ts";
export * from "./styles.ts";
export type * from "./types.ts";
export * from "./variables.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const MAX_REPORTED = 5;

/**
 * Checks a manifest before planning: its shape, and every contract and design with core's
 * validators, against the manifest's own tokens and components. Throws with the first problems.
 */
export function parseManifest(input: unknown): EngineManifest {
  if (!isRecord(input)) throw new Error("The manifest must be a JSON object.");
  if (input.manifestVersion !== MANIFEST_VERSION) {
    throw new Error(
      `Unsupported manifest version ${String(input.manifestVersion)}. This plugin reads version ${MANIFEST_VERSION}.`,
    );
  }
  if (typeof input.engineVersion !== "string")
    throw new Error("The manifest has no Engine version.");
  if (!isRecord(input.tokens) || !Array.isArray(input.tokens.collections)) {
    throw new Error("The manifest has no token collections.");
  }
  const icons = input.icons;
  if (!isRecord(icons) || !isRecord(icons.defaults) || !Array.isArray(icons.referenced)) {
    throw new Error("The manifest has no icon defaults.");
  }
  if (!Array.isArray(input.components)) throw new Error("The manifest has no components.");
  if (!Array.isArray(input.records)) throw new Error("The manifest has no records.");

  const tokens = new Map<string, ManifestToken["type"]>();
  for (const collection of input.tokens.collections as unknown[]) {
    if (!isRecord(collection) || !Array.isArray(collection.tokens)) {
      throw new Error("A token collection in the manifest has no tokens.");
    }
    for (const token of collection.tokens as unknown[]) {
      if (!isRecord(token) || typeof token.path !== "string" || typeof token.type !== "string") {
        throw new Error("A token in the manifest has no path or type.");
      }
      tokens.set(token.path, token.type as ManifestToken["type"]);
    }
  }
  const contracts = new Map<string, ComponentContract>();
  const designs = new Map<string, DesignDefinition>();
  for (const [index, component] of (input.components as unknown[]).entries()) {
    const { contract, design } = isRecord(component) ? component : {};
    if (
      !isRecord(contract) ||
      typeof contract.id !== "string" ||
      !isRecord(contract.props) ||
      !isRecord(design) ||
      !isRecord(design.root) ||
      !Array.isArray(design.axes) ||
      !isRecord(design.states) ||
      !Array.isArray(design.rules)
    ) {
      throw new Error(`Component ${index} in the manifest has no contract or design.`);
    }
    contracts.set(contract.id, contract as unknown as ComponentContract);
    designs.set(contract.id, design as unknown as DesignDefinition);
  }

  const problems: string[] = [];
  for (const component of input.components as ManifestComponent[]) {
    const { contract, design } = component;
    const issues = [
      ...validateContract(contract),
      ...validateDesign(design, contract, {
        hasToken: (path) => tokens.has(path),
        tokenType: (path) => tokens.get(path),
        component: (id) => contracts.get(id),
        design: (id) => designs.get(id),
      }),
    ];
    problems.push(
      ...issues.map(
        (issue) => `${contract.id}${issue.path ? `.${issue.path}` : ""}: ${issue.message}`,
      ),
    );
  }
  if (problems.length > 0) {
    const more = problems.length - MAX_REPORTED;
    throw new Error(
      [
        "The manifest has invalid definitions:",
        ...problems.slice(0, MAX_REPORTED),
        ...(more > 0 ? [`and ${more} more`] : []),
      ].join("\n"),
    );
  }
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
  const icons = new Map<string, { id: string; variant: string; weight: string }>();
  const textStyles = new Set<string>();
  for (const set of componentSets) {
    for (const variant of set.variants) {
      for (const node of flattenNodes(variant.root)) {
        if (node.props.kind === "text" && node.props.textStyle)
          textStyles.add(node.props.textStyle);
        if (node.props.kind === "icon") {
          const { icon } = node.props;
          icons.set(`${icon.id}/${icon.variant}/${icon.weight}`, { ...icon });
        }
      }
    }
  }
  return {
    engineVersion: manifest.engineVersion,
    collections: planCollections(manifest),
    styles: withUnderlinedStyles(planStyles(manifest), textStyles),
    componentSets,
    icons: [...icons.values()].sort((a, b) => a.id.localeCompare(b.id)),
    limitations: [
      ...componentSets.flatMap((set) =>
        set.limitations.map((message) => `${set.name}: ${message}`),
      ),
      "Focus rings, transitions and other browser-only styles in *.platform.css aren't synced.",
    ],
    warnings: componentSets.flatMap((set) =>
      set.warnings.map((message) => `${set.name}: ${message}`),
    ),
  };
}
