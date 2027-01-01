import type { EngineManifest, ManifestCompositeFields } from "@uiuxengine/core";
import type {
  EffectStylePlan,
  Rgba,
  ShadowLayerLiteral,
  StylePlan,
  TextStylePlan,
} from "./types.ts";
import { createManifestResolver, variableName } from "./variables.ts";

const fontStyles: Record<number, string> = {
  100: "Thin",
  200: "Extra Light",
  300: "Light",
  400: "Regular",
  500: "Medium",
  600: "Semi Bold",
  700: "Bold",
  800: "Extra Bold",
  900: "Black",
};

/** The Figma font style for a numeric weight. */
export function fontStyle(weight: number): string {
  return fontStyles[weight] ?? "Regular";
}

/** The italic of a Figma font style: "Medium Italic", and "Italic" for "Regular". */
export function italicStyle(style: string): string {
  return style === "Regular" ? "Italic" : `${style} Italic`;
}

type Resolver = ReturnType<typeof createManifestResolver>;

function field(fields: ManifestCompositeFields, name: string): string {
  const value = fields[name];
  if (!value) throw new Error(`Composite field "${name}" is missing.`);
  return value.alias;
}

function textStyle(
  id: string,
  path: string,
  description: string,
  fields: ManifestCompositeFields,
  resolver: Resolver,
): TextStylePlan {
  const paths = {
    fontFamily: field(fields, "fontFamily"),
    fontSize: field(fields, "fontSize"),
    lineHeight: field(fields, "lineHeight"),
    fontWeight: field(fields, "fontWeight"),
  };
  return {
    id,
    type: "TEXT",
    name: variableName(path),
    description,
    fontFamily: resolver.id(paths.fontFamily),
    fontSize: resolver.id(paths.fontSize),
    lineHeight: resolver.id(paths.lineHeight),
    fontWeight: resolver.id(paths.fontWeight),
    literal: {
      fontFamily: String(resolver.resolve(paths.fontFamily)),
      fontStyle: fontStyle(Number(resolver.resolve(paths.fontWeight))),
      fontSize: Number(resolver.resolve(paths.fontSize)),
      lineHeight: Number(resolver.resolve(paths.lineHeight)),
    },
  };
}

function effectStyle(
  id: string,
  path: string,
  description: string,
  layers: ManifestCompositeFields[],
  resolver: Resolver,
): EffectStylePlan {
  const names = ["color", "offsetX", "offsetY", "blur", "spread"] as const;
  return {
    id,
    type: "EFFECT",
    name: variableName(path),
    description,
    layers: layers.map((layer) => {
      const [color, offsetX, offsetY, blur, spread] = names.map((name) =>
        resolver.id(field(layer, name)),
      ) as [string, string, string, string, string];
      return { color, offsetX, offsetY, blur, spread };
    }),
    literal: layers.map((layer): ShadowLayerLiteral => {
      const value = (name: (typeof names)[number]) => resolver.resolve(field(layer, name));
      return {
        color: value("color") as Rgba,
        offsetX: Number(value("offsetX")),
        offsetY: Number(value("offsetY")),
        blur: Number(value("blur")),
        spread: Number(value("spread")),
      };
    }),
  };
}

/** What a text adds to its typography style. Figma keeps it in a copy of the style. */
export interface StyleVariation {
  italic?: true | undefined;
  underline?: true | undefined;
}

const variations: readonly StyleVariation[] = [
  { italic: true },
  { underline: true },
  { italic: true, underline: true },
];

/** The id of a typography style's copy with a variation, or the style's own id without one. */
export function styleCopyId(id: string, { italic, underline }: StyleVariation): string {
  return `${id}${italic ? "#italic" : ""}${underline ? "#underline" : ""}`;
}

/** The styles, with the italic and underlined copies of each typography style that texts use. */
export function withStyleCopies(
  styles: readonly StylePlan[],
  used: ReadonlySet<string>,
): StylePlan[] {
  const copies = styles.flatMap((style) =>
    variations.flatMap((variation): StylePlan[] => {
      const id = styleCopyId(style.id, variation);
      if (style.type !== "TEXT" || !used.has(id)) return [];
      const { italic, underline } = variation;
      const name = [
        style.name,
        ...(italic ? ["italic"] : []),
        ...(underline ? ["underlined"] : []),
      ];
      const says = [...(italic ? ["Italic."] : []), ...(underline ? ["Underlined."] : [])];
      return [
        {
          ...style,
          id,
          name: name.join(" "),
          description: [style.description, ...says].join(" ").trim(),
          ...(italic
            ? {
                italic,
                literal: { ...style.literal, fontStyle: italicStyle(style.literal.fontStyle) },
              }
            : {}),
          ...(underline ? { underline } : {}),
        },
      ];
    }),
  );
  return [...styles, ...copies];
}

/**
 * Text and effect styles for the composite tokens. Styles have no modes: their fields bind to
 * variables, which follow the modes of the frame they're used in.
 */
export function planStyles(manifest: EngineManifest): StylePlan[] {
  const resolver = createManifestResolver(manifest);
  const styles: StylePlan[] = [];
  for (const collection of manifest.tokens.collections) {
    for (const token of collection.tokens) {
      if (token.type !== "typography" && token.type !== "shadow") continue;
      const value = token.values[collection.defaultMode];
      if (value === undefined) throw new Error(`${token.path} has no default value.`);
      const id = token.key ?? token.path;
      const description = token.description ?? "";
      styles.push(
        token.type === "typography"
          ? textStyle(id, token.path, description, value as ManifestCompositeFields, resolver)
          : effectStyle(id, token.path, description, value as ManifestCompositeFields[], resolver),
      );
    }
  }
  return styles;
}
