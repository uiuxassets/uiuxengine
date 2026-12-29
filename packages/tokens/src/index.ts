export {
  type ColorMode,
  type ColorModeTokenPath,
  collections,
  colorMode,
  type DensityMode,
  type DensityTokenPath,
  density,
  primitives,
  type SemanticTokenPath,
  type StyleTokenPath,
  SYSTEM_TOKEN_ROOTS,
  styles,
  type ThemeTokenPath,
  theme,
  tokenRecords,
} from "./collections.ts";
export {
  COMPOSITE_FIELDS,
  type CompositeRef,
  compositeProblems,
  compositeRefs,
  isCompositeType,
  type ResolvedShadowLayer,
  type ResolvedTypography,
  shadow,
  typography,
} from "./composite.ts";
export {
  type ContrastPair,
  type ContrastProblem,
  contrastPairs,
  contrastProblems,
  contrastRatio,
} from "./contrast.ts";
export {
  cssValue,
  cssVar,
  dataAttribute,
  emitTokensCSS,
  namespaceProblem,
  renamedTokens,
  type TokensCSSOptions,
  UIUX_NAMESPACE,
} from "./css.ts";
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
  tokenKey,
  withKey,
} from "./helpers.ts";
export { type IconDefaults, iconDefaults } from "./icons.ts";
export {
  applyTokenOverrides,
  type CheckTokenOverridesOptions,
  CONTROL_TRACK_INSET,
  checkTokenOverrides,
  emitTokenOverridesCSS,
  MIN_CONTROL_HEIGHT,
  projectCollectionId,
  TOKEN_OVERRIDES_SCHEMA_URL,
  TOKEN_OVERRIDES_VERSION,
  type TokenIssue,
  type TokenOverrides,
  type TokenOverridesCheck,
  tokenOverrideProperties,
} from "./overrides.ts";
export { tokenOverridesSchema } from "./overrides-schema.ts";
export type { PrimitiveTokenPath } from "./primitives.ts";
export {
  createTokenResolver,
  type FlatToken,
  flattenTokens,
  isToken,
  type ModeSelection,
  type ResolvedComposite,
  type ResolvedToken,
  type TokenResolver,
} from "./resolve.ts";
export type {
  AliasValue,
  ColorValue,
  CompositeTokenType,
  DimensionValue,
  DurationValue,
  SameShape,
  ShadowLayer,
  SingleTokenType,
  Token,
  TokenCollection,
  TokenGroup,
  TokenPaths,
  TokenRecord,
  TokenRef,
  TokenType,
  TokenValueByType,
  TypographyValue,
} from "./types.ts";

import type { SemanticTokenPath } from "./collections.ts";
import type { TokenRef } from "./types.ts";

/** Binds a design property to a semantic token. */
export function token(path: SemanticTokenPath): TokenRef {
  return { token: path };
}
