import type { EngineManifest, ManifestCollection, ManifestToken } from "@uiuxengine/core";
import type {
  CollectionPlan,
  FigmaVariableType,
  Rgba,
  VariablePlan,
  VariableValue,
} from "./types.ts";

type Literal = Exclude<ManifestToken["values"][string], { alias: string }>;

function isAlias(value: unknown): value is { alias: string } {
  return typeof value === "object" && value !== null && "alias" in value;
}

const figmaType: Record<ManifestToken["type"], FigmaVariableType> = {
  color: "COLOR",
  dimension: "FLOAT",
  number: "FLOAT",
  fontWeight: "FLOAT",
  duration: "FLOAT",
  fontFamily: "STRING",
  string: "STRING",
};

function round(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/** Converts a literal token value to the value Figma stores. */
export function figmaValue(type: ManifestToken["type"], value: Literal): Rgba | number | string {
  switch (type) {
    case "color": {
      const color = value as { components: [number, number, number]; alpha: number };
      const [r, g, b] = color.components;
      return { r: round(r), g: round(g), b: round(b), a: round(color.alpha) };
    }
    case "dimension":
    case "duration":
      return (value as { value: number }).value;
    case "number":
    case "fontWeight":
      return value as number;
    case "fontFamily":
      // Figma variables hold one family. The rest of the CSS stack is a browser fallback.
      return Array.isArray(value) ? String(value[0]) : String(value);
    case "string":
      return value as string;
  }
}

/**
 * Where the variable appears in Figma's pickers. Primitives are hidden so designers bind semantic
 * tokens, which carry the theme and density modes.
 */
export function variableScopes(collection: string, token: ManifestToken): string[] {
  if (collection === "primitives") return [];
  const path = token.path;
  switch (token.type) {
    case "color":
      if (/(^|\.)(border|ring)(\.|$)/.test(path)) return ["STROKE_COLOR"];
      if (/(^|\.)(fg|icon)(\.|$)/.test(path)) return ["TEXT_FILL", "SHAPE_FILL"];
      return ["FRAME_FILL", "SHAPE_FILL"];
    case "dimension":
      if (path.startsWith("radius.")) return ["CORNER_RADIUS"];
      if (path.startsWith("stroke.")) return ["STROKE_FLOAT"];
      if (path.includes(".font-size")) return ["FONT_SIZE"];
      if (path.includes(".line-height")) return ["LINE_HEIGHT"];
      if (path.includes(".padding") || path.includes(".gap")) return ["GAP"];
      return ["WIDTH_HEIGHT"];
    case "fontWeight":
      return ["FONT_WEIGHT"];
    case "fontFamily":
      return ["FONT_FAMILY"];
    default:
      return [];
  }
}

export function variableName(path: string): string {
  return path.split(".").join("/");
}

function collectionPlan(collection: ManifestCollection): CollectionPlan {
  return {
    id: collection.id,
    name: collection.name,
    modes: [...collection.modes],
    variables: collection.tokens.map((token): VariablePlan => {
      const values: Record<string, VariableValue> = {};
      for (const mode of collection.modes) {
        const value = token.values[mode];
        if (value === undefined) throw new Error(`${token.path} has no value for mode ${mode}.`);
        values[mode] = isAlias(value) ? { alias: value.alias } : figmaValue(token.type, value);
      }
      return {
        path: token.path,
        name: variableName(token.path),
        collection: collection.id,
        type: figmaType[token.type],
        values,
        scopes: variableScopes(collection.id, token).sort(),
        codeSyntax: `var(${token.cssVar})`,
        description: token.description ?? "",
        hiddenFromPublishing: collection.id === "primitives",
      };
    }),
  };
}

export function planCollections(manifest: EngineManifest): CollectionPlan[] {
  return manifest.tokens.collections.map(collectionPlan);
}

/** Resolves a token path to its literal value in the default modes, following aliases. */
export function createManifestResolver(manifest: EngineManifest) {
  const tokens = new Map<string, { token: ManifestToken; collection: ManifestCollection }>();
  for (const collection of manifest.tokens.collections) {
    for (const token of collection.tokens) tokens.set(token.path, { token, collection });
  }
  const resolve = (path: string, seen: string[] = []): Rgba | number | string => {
    const entry = tokens.get(path);
    if (!entry) throw new Error(`Unknown token "${path}".`);
    if (seen.includes(path)) throw new Error(`Token alias cycle: ${[...seen, path].join(" -> ")}`);
    const value = entry.token.values[entry.collection.defaultMode];
    if (value === undefined) throw new Error(`${path} has no default value.`);
    return isAlias(value)
      ? resolve(value.alias, [...seen, path])
      : figmaValue(entry.token.type, value);
  };
  return { has: (path: string) => tokens.has(path), resolve };
}
