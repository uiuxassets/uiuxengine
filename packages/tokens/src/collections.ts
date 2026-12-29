import { darkColors, lightColors } from "./color-mode.ts";
import { comfortableDensity, compactDensity, standardDensity } from "./density.ts";
import { primitiveTokens } from "./primitives.ts";
import { flattenTokens } from "./resolve.ts";
import { styleTokens } from "./styles.ts";
import { defaultTheme } from "./theme.ts";
import type { TokenCollection, TokenPaths, TokenRecord } from "./types.ts";

export const primitives = {
  id: "primitives",
  name: "Primitives",
  modes: ["value"],
  defaultMode: "value",
  tokens: { value: primitiveTokens },
} as const satisfies TokenCollection;

/** Light or dark. It changes only colors, and follows the system until a page sets it (ADR 0058). */
export const colorMode = {
  id: "color-mode",
  name: "Color mode",
  modes: ["light", "dark"],
  defaultMode: "light",
  modeAttribute: "data-uiux-color-mode",
  tokens: { light: lightColors, dark: darkColors },
} as const satisfies TokenCollection;

/** The rest of the look, the same in light and dark. There's one theme, so nothing selects it. */
export const theme = {
  id: "theme",
  name: "Theme",
  modes: ["default"],
  defaultMode: "default",
  tokens: { default: defaultTheme },
} as const satisfies TokenCollection;

export const density = {
  id: "density",
  name: "Density",
  modes: ["compact", "standard", "comfortable"],
  defaultMode: "standard",
  modeAttribute: "data-uiux-density",
  tokens: { compact: compactDensity, standard: standardDensity, comfortable: comfortableDensity },
} as const satisfies TokenCollection;

/** Composite tokens, which become Figma text and effect styles rather than variables. */
export const styles = {
  id: "styles",
  name: "Styles",
  modes: ["value"],
  defaultMode: "value",
  tokens: { value: styleTokens },
} as const satisfies TokenCollection;

/** All collections, in dependency order: semantic collections alias primitives. */
export const collections: readonly TokenCollection[] = [
  primitives,
  colorMode,
  theme,
  density,
  styles,
];

/**
 * The first segments of the Engine's token paths, sorted. Their variables start with `--uiux-`,
 * and no namespace may be one, so every other root is the namespace that owns its tokens. Adding
 * a root is a breaking change (ADR 0053).
 */
export const SYSTEM_TOKEN_ROOTS: readonly string[] = [
  ...new Set(
    collections.flatMap((collection) =>
      collection.modes.flatMap((mode) =>
        flattenTokens(collection.tokens[mode] ?? {}).map(
          ({ path }) => path.split(".")[0] as string,
        ),
      ),
    ),
  ),
].sort();

/** Renamed and removed tokens, oldest first. Keep each record for the deprecation window in ADR 0012. */
export const tokenRecords: readonly TokenRecord[] = [];

export type ColorModeTokenPath = TokenPaths<typeof lightColors>;
export type ThemeTokenPath = TokenPaths<typeof defaultTheme>;
export type DensityTokenPath = TokenPaths<typeof standardDensity>;
export type StyleTokenPath = TokenPaths<typeof styleTokens>;
/** Paths components may bind to. Components never bind to primitives directly. */
export type SemanticTokenPath =
  | ColorModeTokenPath
  | ThemeTokenPath
  | DensityTokenPath
  | StyleTokenPath;
export type ColorMode = (typeof colorMode.modes)[number];
export type DensityMode = (typeof density.modes)[number];
