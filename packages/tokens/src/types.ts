/**
 * Token types that Figma variables can hold. Composite types (shadow, typography) are
 * intentionally excluded until they can be mapped to Figma styles.
 */
export type TokenType =
  | "color"
  | "dimension"
  | "number"
  | "fontWeight"
  | "fontFamily"
  | "string"
  | "duration";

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

export interface TokenValueByType {
  color: ColorValue;
  dimension: DimensionValue;
  number: number;
  fontWeight: number;
  fontFamily: string[];
  string: string;
  duration: DurationValue;
}

/** A reference to another token, in DTCG syntax: `{palette.blue.600}`. */
export type AliasValue = `{${string}}`;

export interface Token<T extends TokenType = TokenType> {
  $type: T;
  $value: TokenValueByType[T] | AliasValue;
  $description?: string;
}

export interface TokenGroup {
  [key: string]: Token | TokenGroup;
}

export interface TokenCollection {
  id: string;
  name: string;
  modes: readonly string[];
  defaultMode: string;
  /** The CSS attribute that selects a mode, for example `data-theme`. Absent for single-mode collections. */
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
