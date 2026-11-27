import { comfortableDensity, compactDensity, standardDensity } from "./density.ts";
import { primitiveTokens } from "./primitives.ts";
import { darkTheme, lightTheme } from "./theme.ts";
import type { TokenCollection, TokenPaths } from "./types.ts";

export const primitives = {
  id: "primitives",
  name: "Primitives",
  modes: ["value"],
  defaultMode: "value",
  tokens: { value: primitiveTokens },
} as const satisfies TokenCollection;

export const theme = {
  id: "theme",
  name: "Theme",
  modes: ["light", "dark"],
  defaultMode: "light",
  modeAttribute: "data-theme",
  tokens: { light: lightTheme, dark: darkTheme },
} as const satisfies TokenCollection;

export const density = {
  id: "density",
  name: "Density",
  modes: ["compact", "standard", "comfortable"],
  defaultMode: "standard",
  modeAttribute: "data-density",
  tokens: { compact: compactDensity, standard: standardDensity, comfortable: comfortableDensity },
} as const satisfies TokenCollection;

/** All collections, in dependency order: semantic collections alias primitives. */
export const collections: readonly TokenCollection[] = [primitives, theme, density];

export type ThemeTokenPath = TokenPaths<typeof lightTheme>;
export type DensityTokenPath = TokenPaths<typeof standardDensity>;
/** Paths components may bind to. Components never bind to primitives directly. */
export type SemanticTokenPath = ThemeTokenPath | DensityTokenPath;
export type ThemeMode = (typeof theme.modes)[number];
export type DensityMode = (typeof density.modes)[number];
