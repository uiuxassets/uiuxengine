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

/** The id of a typography style's underlined copy, which an underlined text uses. */
export function underlinedStyleId(id: string): string {
  return `${id}#underline`;
}

/** The styles, with the underlined copy of each typography style an underlined text uses. */
export function withUnderlinedStyles(
  styles: readonly StylePlan[],
  used: ReadonlySet<string>,
): StylePlan[] {
  const copies = styles.flatMap((style): StylePlan[] =>
    style.type === "TEXT" && used.has(underlinedStyleId(style.id))
      ? [
          {
            ...style,
            id: underlinedStyleId(style.id),
            name: `${style.name} underlined`,
            description: `${style.description} Underlined.`.trim(),
            underline: true,
          },
        ]
      : [],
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
