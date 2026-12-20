import { describe, expect, it } from "vitest";
import {
  collections,
  contrastPairs,
  contrastProblems,
  contrastRatio,
  createTokenResolver,
  type DimensionValue,
  emitTokensCSS,
  flattenTokens,
  iconDefaults,
  isAlias,
  MIN_CONTROL_HEIGHT,
  parseHex,
  primitives,
  type ShadowLayer,
  shadow,
  styles,
  type TokenGroup,
  tokenRecords,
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
    expect(emitTokensCSS(collections)).not.toMatch(/--(uiux-)?(text|shadow)-/);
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
      expect(iconDefaults(modes)).toEqual({ variant: "line", weight: "regular" });
    }
  });
});

describe("contrast", () => {
  it("meets WCAG AA for every pair in every theme", () => {
    expect(contrastProblems(collections)).toEqual([]);
  });

  it("tests every pair the components draw, text at 4.5 and indicators at 3", () => {
    for (const { foreground, background } of contrastPairs) {
      expect(resolver.collectionOf(foreground)?.id).toBe("theme");
      expect(resolver.collectionOf(background)?.id).toBe("theme");
    }
    expect(new Set(contrastPairs.map(({ minimum }) => minimum))).toEqual(new Set([4.5, 3]));
  });

  it("computes the WCAG ratio", () => {
    expect(contrastRatio(parseHex("#000000"), parseHex("#ffffff"))).toBeCloseTo(21, 5);
    expect(contrastRatio(parseHex("#777777"), parseHex("#ffffff"))).toBeCloseTo(4.48, 2);
    expect(contrastRatio(parseHex("#123456"), parseHex("#123456"))).toBe(1);
  });
});

describe("density", () => {
  it(`keeps every control at least ${MIN_CONTROL_HEIGHT} px high, the WCAG 2.2 target size`, () => {
    const density = collections.find(({ id }) => id === "density");
    for (const mode of density?.modes ?? []) {
      const heights = flattenTokens(density?.tokens[mode] ?? {}).filter(({ path }) =>
        path.startsWith("control.height."),
      );
      expect(heights.length).toBeGreaterThan(0);
      for (const { path } of heights) {
        const { value } = resolver.resolve(path, { density: mode }).value as DimensionValue;
        expect(value, `${path} in ${mode}`).toBeGreaterThanOrEqual(MIN_CONTROL_HEIGHT);
      }
    }
  });

  it("puts an icon as far from a control's edge as an icon-only control centers it", () => {
    for (const mode of collections.find(({ id }) => id === "density")?.modes ?? []) {
      for (const size of ["sm", "md", "lg"]) {
        const px = (path: string) =>
          (resolver.resolve(path, { density: mode }).value as DimensionValue).value;
        expect(
          2 * px(`control.padding-icon.${size}`) + px(`icon.size.${size}`),
          `${size} in ${mode}`,
        ).toBe(px(`control.height.${size}`));
      }
    }
  });
});

describe("type ramp", () => {
  const steps = ["xs", "sm", "md", "lg", "xl", "2xl", "3xl"];
  const px = (path: string, density: string) =>
    (resolver.resolve(path, { density }).value as DimensionValue).value;
  const ramp = (density: string) =>
    steps.map((step) => [
      px(`font.size.${step}`, density),
      px(`font.line-height.${step}`, density),
    ]);

  it("is one ramp that each density shifts by a step", () => {
    const standard = ramp("standard");
    expect(ramp("compact").slice(1)).toEqual(standard.slice(0, -1));
    expect(ramp("comfortable").slice(0, -1)).toEqual(standard.slice(1));
    expect(standard).toEqual([
      [12, 16],
      [13, 18],
      [14, 20],
      [16, 24],
      [18, 24],
      [20, 28],
      [24, 32],
    ]);
  });

  it("grows from xs to 3xl in every density, never with less line height than text", () => {
    for (const density of ["compact", "standard", "comfortable"]) {
      const pairs = ramp(density);
      for (const [index, [size, lineHeight]] of pairs.entries()) {
        expect(lineHeight, `${steps[index]} in ${density}`).toBeGreaterThan(size ?? 0);
        const previous = pairs[index - 1];
        if (previous)
          expect(size, `${steps[index]} in ${density}`).toBeGreaterThan(previous[0] ?? 0);
      }
    }
  });

  it("makes a heading larger and heavier than body text in every mode", () => {
    for (const modes of allModeSelections()) {
      const heading = resolver.resolveComposite("text.heading.md", modes).value;
      const body = resolver.resolveComposite("text.body.md", modes).value;
      if (!("fontSize" in heading) || !("fontSize" in body)) throw new Error("Not typography");
      expect(heading.fontSize).toBeGreaterThan(body.fontSize);
      expect(heading.fontWeight).toBeGreaterThan(body.fontWeight);
    }
  });

  it("keeps the identity of the control font tokens it renamed", () => {
    for (const size of ["sm", "md", "lg"]) {
      for (const [path, old] of [
        [`font.size.${size}`, `control.font-size.${size}`],
        [`font.line-height.${size}`, `control.line-height.${size}`],
      ] as const) {
        expect(resolver.get(path)?.$extensions?.uiuxengine?.key).toBe(old);
        expect(emitTokensCSS(collections, { records: tokenRecords })).toContain(
          `--uiux-${old.replaceAll(".", "-")}: var(--uiux-${path.replaceAll(".", "-")});`,
        );
      }
    }
  });

  it("keeps the identity of the icon style token it renamed", () => {
    expect(resolver.get("icon.variant")?.$extensions?.uiuxengine?.key).toBe("icon.style");
    expect(emitTokensCSS(collections, { records: tokenRecords })).toContain(
      "--uiux-icon-style: var(--uiux-icon-variant);",
    );
  });
});

describe("emitTokensCSS", () => {
  const css = emitTokensCSS(collections);

  it("puts default modes on :root and other modes behind attributes", () => {
    expect(css).toContain(':where(:root), [data-uiux-theme="light"] {');
    expect(css).toContain('[data-uiux-theme="dark"] {');
    expect(css).toContain(':where(:root), [data-uiux-density="standard"] {');
    expect(css).toContain('[data-uiux-density="compact"] {');
    expect(css).toContain("@media (prefers-color-scheme: dark)");
  });

  it("emits aliases as var() references and literals as CSS values", () => {
    expect(css).toContain("--uiux-color-action-primary-bg: var(--uiux-palette-blue-600);");
    expect(css).toContain("--uiux-palette-blue-600: #2563eb;");
    expect(css).toContain("--uiux-palette-transparent: #00000000;");
    expect(css).toContain("--uiux-size-24: 24px;");
    expect(css).toContain("--uiux-font-family-sans: Inter, ui-sans-serif, system-ui, sans-serif;");
    expect(css).toContain("--uiux-icon-variant: line;");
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
      "--uiux-color-ring: var(--uiux-color-focus-ring); /* Deprecated: use color.focus.ring. */";
    const blocks = renamed
      .split("\n\n")
      .filter((block) => block.includes("--uiux-color-focus-ring:"));
    expect(blocks).toHaveLength(3);
    for (const block of blocks) {
      expect(block).toContain(alias);
      expect(block).toContain("--uiux-color-outline: var(--uiux-color-focus-ring);");
    }
    expect(renamed).not.toContain("--uiux-size-huge");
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
