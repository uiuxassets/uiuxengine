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

type SingleType = Exclude<ManifestToken["type"], "typography" | "shadow">;

/** Composite tokens become styles, not variables. */
export function isComposite(token: ManifestToken): boolean {
  return token.type === "typography" || token.type === "shadow";
}

const figmaType: Record<SingleType, FigmaVariableType> = {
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
export function figmaValue(type: SingleType, value: Literal): Rgba | number | string {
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

/** The Engine's primitives, or a project's (`acme.primitives`, ADR 0039). */
export function isPrimitives(collection: string): boolean {
  return collection === "primitives" || collection.endsWith(".primitives");
}

/**
 * Where the variable appears in Figma's pickers. Primitives are hidden so designers bind semantic
 * tokens, which carry the color, theme and density modes.
 */
export function variableScopes(collection: string, token: ManifestToken): string[] {
  if (isPrimitives(collection)) return [];
  const path = token.path;
  switch (token.type) {
    case "color":
      if (/(^|\.)shadow(\.|$)/.test(path)) return ["EFFECT_COLOR"];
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

function collectionPlan(
  collection: ManifestCollection,
  idOf: (path: string) => string,
): CollectionPlan {
  return {
    id: collection.id,
    name: collection.name,
    modes: [...collection.modes],
    variables: singleTokens(collection).map((token): VariablePlan => {
      const type = token.type as SingleType;
      const values: Record<string, VariableValue> = {};
      for (const mode of collection.modes) {
        const value = token.values[mode];
        if (value === undefined) throw new Error(`${token.path} has no value for mode ${mode}.`);
        values[mode] = isAlias(value)
          ? { alias: idOf(value.alias) }
          : figmaValue(type, value as Literal);
      }
      return {
        path: token.key ?? token.path,
        name: variableName(token.path),
        collection: collection.id,
        type: figmaType[type],
        values,
        scopes: variableScopes(collection.id, token).sort(),
        codeSyntax: `var(${token.cssVar})`,
        description: token.description ?? "",
        hiddenFromPublishing: isPrimitives(collection.id),
      };
    }),
  };
}

function singleTokens(collection: ManifestCollection): ManifestToken[] {
  return collection.tokens.filter((token) => !isComposite(token));
}

/** Variable collections. A collection that holds only composites has none. */
export function planCollections(manifest: EngineManifest): CollectionPlan[] {
  const resolver = createManifestResolver(manifest);
  return manifest.tokens.collections
    .filter((collection) => singleTokens(collection).length > 0)
    .map((collection) => collectionPlan(collection, resolver.id));
}

/**
 * Resolves a token path to its literal value in the default modes, following aliases, and to the
 * Engine id of its variable.
 */
export function createManifestResolver(manifest: EngineManifest) {
  const tokens = new Map<string, { token: ManifestToken; collection: ManifestCollection }>();
  for (const collection of manifest.tokens.collections) {
    for (const token of collection.tokens) tokens.set(token.path, { token, collection });
  }
  const resolve = (path: string, seen: string[] = []): Rgba | number | string => {
    const entry = tokens.get(path);
    if (!entry) throw new Error(`Unknown token "${path}".`);
    if (seen.includes(path)) throw new Error(`Token alias cycle: ${[...seen, path].join(" -> ")}`);
    if (isComposite(entry.token)) throw new Error(`"${path}" is a composite token.`);
    const value = entry.token.values[entry.collection.defaultMode];
    if (value === undefined) throw new Error(`${path} has no default value.`);
    return isAlias(value)
      ? resolve(value.alias, [...seen, path])
      : figmaValue(entry.token.type as SingleType, value as Literal);
  };
  const id = (path: string): string => {
    const entry = tokens.get(path);
    if (!entry) throw new Error(`Unknown token "${path}".`);
    return entry.token.key ?? path;
  };
  const token = (path: string): ManifestToken => {
    const entry = tokens.get(path);
    if (!entry) throw new Error(`Unknown token "${path}".`);
    return entry.token;
  };
  return { has: (path: string) => tokens.has(path), resolve, id, token };
}
