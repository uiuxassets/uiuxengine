import { describe, expect, it } from "vitest";
import {
  type ColorValue,
  collections,
  createTokenResolver,
  emitTokensCSS,
  flattenTokens,
  iconDefaults,
  isAlias,
  parseHex,
  primitives,
  type ShadowLayer,
  shadow,
  styles,
  type TokenGroup,
  typography,
} from "./index.ts";

const resolver = createTokenResolver(collections);
const semantic = collections.filter((collection) => collection.id !== primitives.id);

function allModeSelections() {
  const selections: Record<string, string>[] = [{}];
  for (const collection of semantic) {
    const next: Record<string, string>[] = [];
    for (const selection of selections) {
      for (const mode of collection.modes) next.push({ ...selection, [collection.id]: mode });
    }
    selections.splice(0, selections.length, ...next);
  }
  return selections;
}

describe("collections", () => {
  it.each(semantic.map((collection) => [collection.id, collection] as const))(
    "%s defines the same tokens with the same types in every mode",
    (_id, collection) => {
      const signature = (mode: string) => {
        const tree = collection.tokens[mode];
        if (!tree) throw new Error(`missing mode ${mode}`);
        return flattenTokens(tree).map(({ path, token }) => `${path}:${token.$type}`);
      };
      const reference = signature(collection.defaultMode);
      for (const mode of collection.modes) expect(signature(mode)).toEqual(reference);
    },
  );

  it("resolves every semantic token in every mode combination", () => {
    for (const modes of allModeSelections()) {
      for (const collection of semantic) {
        const tree = collection.tokens[collection.defaultMode];
        if (!tree) throw new Error("missing default mode");
        for (const { path } of flattenTokens(tree)) {
          expect(() => resolver.resolve(path, modes)).not.toThrow();
        }
      }
    }
  });

  it("aliases primitives from every semantic color and dimension token", () => {
    for (const collection of semantic) {
      for (const mode of collection.modes) {
        const tree = collection.tokens[mode];
        if (!tree) throw new Error("missing mode");
        for (const { path, token } of flattenTokens(tree)) {
          if (token.$type !== "color" && token.$type !== "dimension") continue;
          expect(isAlias(token.$value), `${collection.id}.${mode}: ${path}`).toBe(true);
          const target = String(token.$value).slice(1, -1);
          expect(resolver.collectionOf(target)?.id, path).toBe(primitives.id);
        }
      }
    }
  });

  it("reports unknown tokens and cycles", () => {
    expect(() => resolver.resolve("color.nope")).toThrow(/Unknown token/);
    const looping = createTokenResolver([
      {
        id: "loop",
        name: "Loop",
        modes: ["value"],
        defaultMode: "value",
        tokens: {
          value: { a: { $type: "color", $value: "{b}" }, b: { $type: "color", $value: "{a}" } },
        },
      },
    ]);
    expect(() => looping.resolve("a")).toThrow(/cycle/);
  });
});

describe("composite tokens", () => {
  const composites = flattenTokens(styles.tokens.value);

  it("resolves every field of every composite in every theme and density", () => {
    expect(composites.length).toBeGreaterThan(0);
    for (const modes of allModeSelections()) {
      for (const { path } of composites) {
        const resolved = resolver.resolveComposite(path, modes);
        const records = resolved.type === "shadow" ? resolved.value : [resolved.value];
        for (const record of records) {
          for (const [field, value] of Object.entries(record)) {
            expect(value, `${path}.${field}`).not.toBeUndefined();
          }
        }
      }
    }
  });

  it("follows the theme and density of the tokens it refers to", () => {
    const shadow = (theme: string) => resolver.resolveComposite("shadow.raised", { theme });
    expect(shadow("light")).not.toEqual(shadow("dark"));
    const size = (density: string) =>
      resolver.resolveComposite("text.control.md", { density }).value;
    expect(size("compact")).not.toEqual(size("comfortable"));
  });

  it("emits no variables for composites", () => {
    expect(emitTokensCSS(collections)).not.toMatch(/--ue-(text|shadow)-/);
  });

  const withStyles = (tokens: TokenGroup) =>
    createTokenResolver([
      primitives,
      {
        id: "test",
        name: "Test",
        modes: ["value"],
        defaultMode: "value",
        tokens: { value: tokens },
      },
    ]);
  const layer = {
    color: "palette.black.8",
    offsetX: "size.0",
    offsetY: "size.1",
    blur: "size.2",
    spread: "size.0",
  };

  it("requires every field to be an alias to a token of the field's type", () => {
    expect(() =>
      withStyles({
        bad: shadow([{ ...layer, blur: "palette.black.8" }]),
      }),
    ).toThrow(/blur refers to "palette.black.8", which is a color token, not dimension/);
    const literal = shadow([layer]);
    (literal.$value[0] as unknown as Record<string, unknown>).spread = "0px";
    expect(() => withStyles({ literal })).toThrow(/spread must be an alias to a dimension token/);
    expect(() =>
      withStyles({
        text: typography({
          fontFamily: "size.0",
          fontSize: "size.4",
          lineHeight: "size.4",
          fontWeight: "font.weight.regular",
        }),
      }),
    ).toThrow(/fontFamily refers to "size.0"/);
  });

  it("rejects inset shadows and composite aliases", () => {
    const plain = shadow([layer]).$value as ShadowLayer[];
    const inset = { $type: "shadow", $value: plain.map((entry) => ({ ...entry, inset: true })) };
    expect(() => withStyles({ inset } as TokenGroup)).toThrow(/inset/);
    expect(() =>
      withStyles({ a: shadow([layer]), b: { $type: "shadow", $value: "{a}" } as never }),
    ).toThrow(/can't be an alias/);
  });
});

describe("icon defaults", () => {
  it("is line / regular in every theme and density mode", () => {
    for (const modes of allModeSelections()) {
      expect(iconDefaults(modes)).toEqual({ style: "line", weight: "regular" });
    }
  });
});

describe("contrast", () => {
  const luminance = ({ components }: ColorValue) => {
    const [r, g, b] = components.map((channel) =>
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
    ) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: ColorValue, b: ColorValue) => {
    const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
    return (high + 0.05) / (low + 0.05);
  };
  const colorAt = (path: string, mode: string) =>
    resolver.resolve(path, { theme: mode }).value as ColorValue;

  const pairs: [foreground: string, background: string][] = [
    ["color.fg.default", "color.bg.canvas"],
    ["color.fg.default", "color.bg.surface"],
    ["color.fg.muted", "color.bg.surface"],
    ["color.fg.default", "color.item.bg-active"],
    ["color.invalid.fg", "color.bg.canvas"],
    ["color.invalid.fg", "color.bg.surface"],
  ];
  for (const variant of ["primary", "secondary", "ghost", "danger"]) {
    for (const state of ["bg", "bg-hover", "bg-pressed"]) {
      const background =
        variant === "ghost" && state === "bg"
          ? "color.bg.surface"
          : `color.action.${variant}.${state}`;
      pairs.push([`color.action.${variant}.fg`, background]);
    }
  }

  it.each(["light", "dark"])("meets WCAG AA for text in the %s theme", (mode) => {
    for (const [foreground, background] of pairs) {
      const value = ratio(colorAt(foreground, mode), colorAt(background, mode));
      expect(value, `${foreground} on ${background}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  const indicators: [indicator: string, background: string][] = [
    ["color.border.strong", "color.bg.surface"],
    ["color.invalid.border", "color.bg.surface"],
    ["color.item.indicator", "color.bg.surface"],
    ["color.item.indicator", "color.item.bg-active"],
  ];

  it.each(["light", "dark"])("meets WCAG AA for strokes and indicators in the %s theme", (mode) => {
    for (const [indicator, background] of indicators) {
      const value = ratio(colorAt(indicator, mode), colorAt(background, mode));
      expect(value, `${indicator} on ${background}`).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("emitTokensCSS", () => {
  const css = emitTokensCSS(collections);

  it("puts default modes on :root and other modes behind attributes", () => {
    expect(css).toContain(':where(:root), [data-theme="light"] {');
    expect(css).toContain('[data-theme="dark"] {');
    expect(css).toContain(':where(:root), [data-density="standard"] {');
    expect(css).toContain('[data-density="compact"] {');
    expect(css).toContain("@media (prefers-color-scheme: dark)");
  });

  it("emits aliases as var() references and literals as CSS values", () => {
    expect(css).toContain("--ue-color-action-primary-bg: var(--ue-palette-blue-600);");
    expect(css).toContain("--ue-palette-blue-600: #2563eb;");
    expect(css).toContain("--ue-palette-transparent: #00000000;");
    expect(css).toContain("--ue-size-24: 24px;");
    expect(css).toContain("--ue-font-family-sans: Inter, ui-sans-serif, system-ui, sans-serif;");
    expect(css).toContain("--ue-icon-style: line;");
  });

  it("keeps a renamed token's old variable as an alias in every mode block", () => {
    const renamed = emitTokensCSS(collections, {
      records: [
        { kind: "token", from: "color.ring", to: "color.outline", since: "1.1.0" },
        { kind: "token", from: "color.outline", to: "color.focus.ring", since: "1.2.0" },
        { kind: "token", from: "size.huge", removed: true, since: "1.2.0" },
      ],
    });
    const alias =
      "--ue-color-ring: var(--ue-color-focus-ring); /* Deprecated: use color.focus.ring. */";
    const blocks = renamed
      .split("\n\n")
      .filter((block) => block.includes("--ue-color-focus-ring:"));
    expect(blocks).toHaveLength(3);
    for (const block of blocks) {
      expect(block).toContain(alias);
      expect(block).toContain("--ue-color-outline: var(--ue-color-focus-ring);");
    }
    expect(renamed).not.toContain("--ue-size-huge");
    expect(() =>
      emitTokensCSS(collections, {
        records: [
          { kind: "token", from: "a", to: "b", since: "1.0.0" },
          { kind: "token", from: "b", to: "a", since: "1.0.0" },
        ],
      }),
    ).toThrow("Token rename cycle");
  });
});

describe("parseHex", () => {
  it("parses rgb and rgba hex colors", () => {
    expect(parseHex("#2563EB")).toEqual({
      colorSpace: "srgb",
      components: [0.1451, 0.3882, 0.9216],
      alpha: 1,
      hex: "#2563eb",
    });
    expect(parseHex("#00000000").alpha).toBe(0);
    expect(() => parseHex("blue")).toThrow();
  });
});
