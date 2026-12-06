import { comfortableDensity, compactDensity, standardDensity } from "./density.ts";
import { primitiveTokens } from "./primitives.ts";
import { styleTokens } from "./styles.ts";
import { darkTheme, lightTheme } from "./theme.ts";
import type { TokenCollection, TokenPaths, TokenRecord } from "./types.ts";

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

/** Composite tokens, which become Figma text and effect styles rather than variables. */
export const styles = {
  id: "styles",
  name: "Styles",
  modes: ["value"],
  defaultMode: "value",
  tokens: { value: styleTokens },
} as const satisfies TokenCollection;

/** All collections, in dependency order: semantic collections alias primitives. */
export const collections: readonly TokenCollection[] = [primitives, theme, density, styles];

/** Renamed and removed tokens, oldest first. Keep each record for the deprecation window in ADR 0012. */
export const tokenRecords: readonly TokenRecord[] = (["sm", "md", "lg"] as const).flatMap(
  (size) => [
    { kind: "token", from: `control.font-size.${size}`, to: `font.size.${size}`, since: "0.5.0" },
    {
      kind: "token",
      from: `control.line-height.${size}`,
      to: `font.line-height.${size}`,
      since: "0.5.0",
    },
  ],
);

export type ThemeTokenPath = TokenPaths<typeof lightTheme>;
export type DensityTokenPath = TokenPaths<typeof standardDensity>;
export type StyleTokenPath = TokenPaths<typeof styleTokens>;
/** Paths components may bind to. Components never bind to primitives directly. */
export type SemanticTokenPath = ThemeTokenPath | DensityTokenPath | StyleTokenPath;
export type ThemeMode = (typeof theme.modes)[number];
export type DensityMode = (typeof density.modes)[number];
