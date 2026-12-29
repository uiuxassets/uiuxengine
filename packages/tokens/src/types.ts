/** Token types that Figma variables can hold. */
export type SingleTokenType =
  | "color"
  | "dimension"
  | "number"
  | "fontWeight"
  | "fontFamily"
  | "string"
  | "duration";

/**
 * Token types made of other tokens. They become Figma text and effect styles and are expanded
 * where they're used in CSS (ADR 0013).
 */
export type CompositeTokenType = "typography" | "shadow";

export type TokenType = SingleTokenType | CompositeTokenType;

export interface ColorValue {
  colorSpace: "srgb";
  components: [number, number, number];
  alpha: number;
  hex: string;
}

export interface DimensionValue {
  value: number;
  unit: "px";
}

export interface DurationValue {
  value: number;
  unit: "ms";
}

/** A reference to another token, in DTCG syntax: `{palette.blue.600}`. */
export type AliasValue = `{${string}}`;

/**
 * DTCG typography. Every field is an alias, so the composite follows the modes of the tokens it
 * refers to. Unlike DTCG, `lineHeight` is a dimension, as in Figma. More fields can be added.
 */
export interface TypographyValue {
  fontFamily: AliasValue;
  fontSize: AliasValue;
  lineHeight: AliasValue;
  fontWeight: AliasValue;
}

/** One layer of a DTCG shadow. Every field is an alias. */
export interface ShadowLayer {
  color: AliasValue;
  offsetX: AliasValue;
  offsetY: AliasValue;
  blur: AliasValue;
  spread: AliasValue;
  /** Part of the format, but rejected until a design needs an inner shadow. */
  inset?: boolean;
}

export interface TokenValueByType {
  color: ColorValue;
  dimension: DimensionValue;
  number: number;
  fontWeight: number;
  fontFamily: string[];
  string: string;
  duration: DurationValue;
  typography: TypographyValue;
  /** Always a list of layers, the first drawn on top. */
  shadow: ShadowLayer[];
}

export interface Token<T extends TokenType = TokenType> {
  $type: T;
  $value: TokenValueByType[T] | AliasValue;
  $description?: string;
  /** `uiuxengine.key` is the token's identity in design tools when it differs from its path. */
  $extensions?: { uiuxengine?: { key?: string } };
}

/**
 * A token that was renamed or removed. Compatibility metadata only: identity comes from keys.
 * `since` is the Engine version that made the change.
 */
export type TokenRecord =
  | { kind: "token"; from: string; to: string; since: string }
  | { kind: "token"; from: string; removed: true; since: string };

export interface TokenGroup {
  [key: string]: Token | TokenGroup;
}

export interface TokenCollection {
  id: string;
  name: string;
  modes: readonly string[];
  defaultMode: string;
  /** The CSS attribute that selects a mode, for example `data-uiux-color-mode`. Absent for single-mode collections. */
  modeAttribute?: string;
  tokens: Readonly<Record<string, TokenGroup>>;
}

/** A binding from a design definition to a semantic token. */
export interface TokenRef {
  token: string;
}

/** Turns a token tree into a union of its dot-separated token paths. */
export type TokenPaths<T> = {
  [K in keyof T & string]: T[K] extends { $type: TokenType } ? K : `${K}.${TokenPaths<T[K]>}`;
}[keyof T & string];

/** Requires a mode to define exactly the same token paths as the reference mode. */
export type SameShape<T> = {
  [K in keyof T]: T[K] extends Token ? Token : SameShape<T[K]>;
};
