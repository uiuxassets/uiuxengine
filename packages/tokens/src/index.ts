export {
  collections,
  type DensityMode,
  type DensityTokenPath,
  density,
  primitives,
  type SemanticTokenPath,
  type ThemeMode,
  type ThemeTokenPath,
  theme,
} from "./collections.ts";
export { CSS_PREFIX, cssValue, cssVar, emitTokensCSS } from "./css.ts";
export { emitDtcgFiles } from "./dtcg.ts";
export {
  alias,
  aliasTarget,
  color,
  fontFamily,
  fontWeight,
  isAlias,
  ms,
  parseHex,
  px,
  text,
} from "./helpers.ts";
export { type IconDefaults, iconDefaults } from "./icons.ts";
export {
  createTokenResolver,
  type FlatToken,
  flattenTokens,
  isToken,
  type ModeSelection,
  type ResolvedToken,
  type TokenResolver,
} from "./resolve.ts";
export type { PrimitiveTokenPath, SameShape } from "./theme.ts";
export type {
  AliasValue,
  ColorValue,
  DimensionValue,
  DurationValue,
  Token,
  TokenCollection,
  TokenGroup,
  TokenPaths,
  TokenRef,
  TokenType,
  TokenValueByType,
} from "./types.ts";

import type { SemanticTokenPath } from "./collections.ts";
import type { TokenRef } from "./types.ts";

/** Binds a design property to a semantic token. */
export function token(path: SemanticTokenPath): TokenRef {
  return { token: path };
}
