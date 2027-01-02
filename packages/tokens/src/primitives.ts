import { color, fontFamily, fontWeight, ms, px } from "./helpers.ts";
import type { TokenGroup, TokenPaths } from "./types.ts";

const sizes = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48,
] as const;

export const primitiveTokens = {
  palette: {
    transparent: color("#00000000"),
    neutral: {
      "0": color("#ffffff"),
      "50": color("#f7f8f9"),
      "100": color("#eef0f2"),
      "200": color("#e1e4e8"),
      "300": color("#cdd2d8"),
      "400": color("#a3abb5"),
      "450": color("#87909b"),
      "500": color("#77818d"),
      "550": color("#656e79"),
      "600": color("#5a636e"),
      "700": color("#424a54"),
      "800": color("#2c323a"),
      "850": color("#242930"),
      "900": color("#1c2026"),
      "950": color("#121519"),
    },
    blue: {
      "300": color("#93b8ff"),
      "400": color("#6b9bff"),
      "500": color("#3d7bff"),
      "600": color("#2563eb"),
      "700": color("#1d4fc4"),
      "800": color("#183f9c"),
    },
    red: {
      "400": color("#f87171"),
      "500": color("#ef4444"),
      "600": color("#dc2626"),
      "700": color("#b91c1c"),
      "800": color("#991b1b"),
    },
    violet: {
      "400": color("#a66bf8"),
      "500": color("#8a38f5"),
    },
    /** Translucent black, for shadows. Named by opacity in percent. */
    black: {
      "8": color("#00000014"),
      "12": color("#0000001f"),
      "40": color("#00000066"),
      "60": color("#00000099"),
    },
  },
  size: Object.fromEntries(sizes.map((size) => [String(size), px(size)])) as Record<
    `${(typeof sizes)[number]}`,
    ReturnType<typeof px>
  >,
  font: {
    family: {
      sans: fontFamily("Inter", "ui-sans-serif", "system-ui", "sans-serif"),
      mono: fontFamily("JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"),
    },
    weight: {
      regular: fontWeight(400),
      medium: fontWeight(500),
      semibold: fontWeight(600),
    },
  },
  duration: {
    none: ms(0),
    fast: ms(100),
    normal: ms(160),
  },
} satisfies TokenGroup;

export type PrimitiveTokenPath = TokenPaths<typeof primitiveTokens>;
