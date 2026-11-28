import type { AliasValue, ColorValue, Token, TokenType } from "./types.ts";

const HEX = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i;

export function parseHex(hex: string): ColorValue {
  const match = HEX.exec(hex);
  if (!match?.[1]) throw new Error(`Invalid color "${hex}". Use #rrggbb or #rrggbbaa.`);
  const rgb = match[1];
  const channel = (offset: number) => Number.parseInt(rgb.slice(offset, offset + 2), 16) / 255;
  const alpha = match[2] ? Number.parseInt(match[2], 16) / 255 : 1;
  return {
    colorSpace: "srgb",
    components: [round(channel(0)), round(channel(2)), round(channel(4))],
    alpha: round(alpha),
    hex: `#${rgb.toLowerCase()}`,
  };
}

function round(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function color(hex: string, description?: string): Token<"color"> {
  return withDescription({ $type: "color", $value: parseHex(hex) }, description);
}

export function px(value: number): Token<"dimension"> {
  return { $type: "dimension", $value: { value, unit: "px" } };
}

export function ms(value: number): Token<"duration"> {
  return { $type: "duration", $value: { value, unit: "ms" } };
}

export function fontFamily(...families: string[]): Token<"fontFamily"> {
  return { $type: "fontFamily", $value: families };
}

export function fontWeight(value: number): Token<"fontWeight"> {
  return { $type: "fontWeight", $value: value };
}

export function text(value: string, description?: string): Token<"string"> {
  return withDescription({ $type: "string", $value: value }, description);
}

export function alias<T extends TokenType>(type: T, path: string, description?: string): Token<T> {
  return withDescription({ $type: type, $value: `{${path}}` as AliasValue }, description);
}

export function isAlias(value: unknown): value is AliasValue {
  return typeof value === "string" && value.startsWith("{") && value.endsWith("}");
}

export function aliasTarget(value: AliasValue): string {
  return value.slice(1, -1);
}

/**
 * Keeps a token's identity across a rename: pass the key it had before, which is its old path
 * unless it already had a key. Set it in every mode.
 */
export function withKey<T extends Token>(token: T, key: string): T {
  return { ...token, $extensions: { ...token.$extensions, uiuxengine: { key } } };
}

/** A token's identity in design tools: its key if it has one, otherwise its path. */
export function tokenKey(path: string, token: Token): string {
  return token.$extensions?.uiuxengine?.key ?? path;
}

function withDescription<T extends Token>(token: T, description: string | undefined): T {
  return description ? { ...token, $description: description } : token;
}
