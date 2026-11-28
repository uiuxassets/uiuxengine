import { aliasTarget, isAlias } from "./helpers.ts";
import type {
  AliasValue,
  ColorValue,
  CompositeTokenType,
  ShadowLayer,
  SingleTokenType,
  Token,
  TokenType,
  TypographyValue,
} from "./types.ts";

/** The single-value token type each composite field refers to. */
export const COMPOSITE_FIELDS = {
  typography: {
    fontFamily: "fontFamily",
    fontSize: "dimension",
    lineHeight: "dimension",
    fontWeight: "fontWeight",
  },
  shadow: {
    color: "color",
    offsetX: "dimension",
    offsetY: "dimension",
    blur: "dimension",
    spread: "dimension",
  },
} as const satisfies Record<CompositeTokenType, Record<string, SingleTokenType>>;

export function isCompositeType(type: TokenType): type is CompositeTokenType {
  return type === "typography" || type === "shadow";
}

const ref = (path: string): AliasValue => `{${path}}`;

export function typography(
  fields: Record<keyof TypographyValue, string>,
  description?: string,
): Token<"typography"> {
  const token: Token<"typography"> = {
    $type: "typography",
    $value: {
      fontFamily: ref(fields.fontFamily),
      fontSize: ref(fields.fontSize),
      lineHeight: ref(fields.lineHeight),
      fontWeight: ref(fields.fontWeight),
    },
  };
  return description ? { ...token, $description: description } : token;
}

/** A shadow from its layers, the first drawn on top. */
export function shadow(
  layers: readonly Record<Exclude<keyof ShadowLayer, "inset">, string>[],
  description?: string,
): Token<"shadow"> {
  const token: Token<"shadow"> = {
    $type: "shadow",
    $value: layers.map((layer) => ({
      color: ref(layer.color),
      offsetX: ref(layer.offsetX),
      offsetY: ref(layer.offsetY),
      blur: ref(layer.blur),
      spread: ref(layer.spread),
    })),
  };
  return description ? { ...token, $description: description } : token;
}

/** One field of a composite and the token it refers to. */
export interface CompositeRef {
  field: string;
  /** The shadow layer, for shadows. */
  layer?: number;
  path: string;
  type: SingleTokenType;
}

function fieldsOf(record: object, type: CompositeTokenType): [string, unknown][] {
  return Object.keys(COMPOSITE_FIELDS[type]).map((field) => [
    field,
    (record as Record<string, unknown>)[field],
  ]);
}

/**
 * The problems of a composite token: its value must be the composite itself, every field an alias
 * to a token of the field's type, and no shadow layer may be inset yet.
 */
export function compositeProblems(
  token: Token,
  typeOf: (path: string) => TokenType | undefined,
): string[] {
  if (!isCompositeType(token.$type)) return [];
  const type = token.$type;
  const value = token.$value as unknown;
  if (isAlias(value)) return [`A ${type} token can't be an alias; spell out its fields.`];
  const problems: string[] = [];
  const records: [object, number | undefined][] =
    type === "shadow"
      ? Array.isArray(value)
        ? value.map((layer, index) => [layer as object, index])
        : []
      : [[value as object, undefined]];
  if (type === "shadow" && (!Array.isArray(value) || value.length === 0)) {
    problems.push("A shadow is a non-empty list of layers.");
  }
  for (const [record, layer] of records) {
    const at = layer === undefined ? "" : `layer ${layer} `;
    if (type === "shadow" && (record as ShadowLayer).inset) {
      problems.push(`${at}is inset. Inner shadows aren't supported yet.`);
    }
    for (const [field, alias] of fieldsOf(record, type)) {
      const expected = (COMPOSITE_FIELDS[type] as Record<string, SingleTokenType>)[field];
      if (!isAlias(alias)) {
        problems.push(`${at}${field} must be an alias to a ${expected} token.`);
        continue;
      }
      const actual = typeOf(aliasTarget(alias));
      if (actual !== expected) {
        problems.push(
          `${at}${field} refers to "${aliasTarget(alias)}", which is ${actual ? `a ${actual} token` : "not a token"}, not ${expected}.`,
        );
      }
    }
  }
  return problems;
}

/** The tokens a composite refers to, field by field. Assumes the token passed validation. */
export function compositeRefs(token: Token): CompositeRef[] {
  if (!isCompositeType(token.$type)) return [];
  const type = token.$type;
  const fields = COMPOSITE_FIELDS[type] as Record<string, SingleTokenType>;
  const records: [object, number | undefined][] =
    type === "shadow"
      ? (token.$value as ShadowLayer[]).map((layer, index) => [layer, index])
      : [[token.$value as object, undefined]];
  return records.flatMap(([record, layer]) =>
    fieldsOf(record, type).map(([field, alias]) => ({
      field,
      ...(layer === undefined ? {} : { layer }),
      path: aliasTarget(alias as AliasValue),
      type: fields[field] as SingleTokenType,
    })),
  );
}

export interface ResolvedTypography {
  fontFamily: string[];
  fontSize: number;
  lineHeight: number;
  fontWeight: number;
}

export interface ResolvedShadowLayer {
  color: ColorValue;
  offsetX: number;
  offsetY: number;
  blur: number;
  spread: number;
}
