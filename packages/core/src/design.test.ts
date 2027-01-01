import { collections, createTokenResolver } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { emitCSS } from "./css.ts";
import {
  contentHash,
  type DesignDefinition,
  dataAttributes,
  defineContract,
  defineDesign,
  icon,
  isPartVisible,
  prop,
  resolveDesign,
  slot,
  stableStringify,
  validateDesign,
} from "./index.ts";

/** The lookup for designs that contain no other component. */
const standalone = { component: () => undefined };

const t = (path: string) => ({ token: path });

const contract = defineContract({
  id: "test.tag",
  name: "tag",
  version: "0.1.0",
  props: {
    tone: prop.enum(["neutral", "accent"], { default: "neutral" }),
    label: prop.text(),
    disabled: prop.boolean({ default: false }),
    busy: prop.boolean({ default: false }),
  },
  slots: { icon: slot.icon() },
  semantics: { role: "status" },
});

const design = defineDesign({
  component: "test.tag",
  axes: ["tone"],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover"] },
    disabled: { kind: "prop", prop: "disabled", suppresses: ["pointer"] },
    busy: { kind: "prop", prop: "busy", suppresses: ["pointer"] },
  },
  root: {
    id: "root",
    kind: "frame",
    inline: true,
    layout: { direction: "horizontal", align: "center", gap: 4, padding: { x: t("pad"), y: 0 } },
    style: { fill: t("bg"), foreground: t("fg"), radius: 4 },
    children: [
      {
        id: "icon",
        kind: "icon",
        source: { slot: "icon" },
        placeholder: icon("star"),
        visibleWhen: [{ prop: "icon", present: true }],
        style: { size: 16 },
      },
      {
        id: "spinner",
        kind: "icon",
        source: { icon: icon("spinner") },
        visibleWhen: [{ prop: "busy", equals: true }],
        style: { size: 16 },
      },
      {
        id: "label",
        kind: "text",
        content: { prop: "label" },
        placeholder: "Tag",
        style: { fontSize: 12 },
      },
    ],
  },
  rules: [
    {
      id: "accent",
      when: { props: { tone: "accent" } },
      set: { root: { style: { fill: t("accent") } } },
    },
    {
      id: "accent-hover",
      when: { props: { tone: "accent" }, states: { pointer: "hover" } },
      set: { root: { style: { fill: t("accent-hover") } } },
    },
    {
      id: "disabled",
      when: { states: { disabled: true } },
      set: { root: { style: { fill: t("muted"), foreground: t("fg-muted") } } },
    },
    {
      id: "with-icon",
      when: { present: ["icon"] },
      set: { root: { layout: { padding: { start: t("pad-icon") } } } },
    },
    {
      id: "icon-only",
      when: { absent: ["label"] },
      set: { root: { layout: { padding: { x: 0 } } }, icon: { style: { size: 20 } } },
    },
  ],
});

describe("validateDesign", () => {
  it("accepts a design that matches its contract", () => {
    expect(validateDesign(design, contract, standalone)).toEqual([]);
  });

  it("reports mismatches with the contract and unknown tokens", () => {
    const broken = {
      ...design,
      axes: ["label"],
      rules: [
        { id: "x", when: { props: { tone: "loud" }, states: { focus: true } }, set: { nope: {} } },
        { id: "x", when: {}, set: { label: { style: { fill: t("bg") } } } },
      ],
    };
    const issues = validateDesign(broken, contract, {
      ...standalone,
      hasToken: (path) => path !== "accent",
    });
    expect(issues.map((issue) => issue.message)).toEqual([
      '"label" must be an enum prop.',
      '"tone" is not a variant axis.',
      'Unknown state dimension "focus".',
      'Unknown part "nope".',
      'Duplicate rule id "x".',
      '"fill" doesn\'t apply to text nodes.',
    ]);
    const presence = {
      ...design,
      rules: [{ id: "p", when: { present: ["icon", "nope"], absent: ["icon"] }, set: {} }],
    };
    expect(validateDesign(presence, contract, standalone).map((issue) => issue.message)).toEqual([
      '"nope" is not a prop or slot.',
      '"icon" can\'t be both present and absent, so the rule never applies.',
    ]);
    expect(
      validateDesign(design, contract, { ...standalone, hasToken: (path) => path !== "accent" }),
    ).toEqual([expect.objectContaining({ message: 'Unknown token "accent".' })]);
  });
});

describe("resolveDesign", () => {
  const resolve = (props: Record<string, unknown>, states: Record<string, string> = {}) =>
    resolveDesign(design, { props: { tone: "neutral", label: "Tag", ...props }, states });
  const hover = { pointer: "hover" };

  it("applies matching rules in order", () => {
    expect(resolve({ tone: "accent" }).style.fill).toEqual(t("accent"));
    expect(resolve({ tone: "accent" }, hover).style.fill).toEqual(t("accent-hover"));
    expect(resolve({ tone: "accent", disabled: true }).style.fill).toEqual(t("muted"));
    expect(resolve({ tone: "accent", disabled: true }, hover).style.fill).toEqual(t("muted"));
    expect(resolve({ tone: "neutral" }, hover).style.fill).toEqual(t("bg"));
  });

  it("gives text and icons the nearest foreground", () => {
    const [iconNode, , label] = resolve({ disabled: true }).children;
    expect(label && "style" in label && label.style).toEqual({
      fontSize: 12,
      color: t("fg-muted"),
    });
    expect(iconNode && "style" in iconNode && iconNode.style).toEqual({
      size: 16,
      color: t("fg-muted"),
    });
  });

  it("merges padding overrides with the base padding", () => {
    expect(resolve({ label: undefined }).layout.padding).toEqual({ x: 0, y: 0 });
  });

  it("applies a rule on a present prop, and sets one side of the padding", () => {
    expect(resolve({ icon: icon("plus") }).layout.padding).toEqual({
      x: t("pad"),
      y: 0,
      start: t("pad-icon"),
    });
  });

  it("resets both sides when a later rule sets x, as padding-inline does", () => {
    expect(resolve({ icon: icon("plus"), label: undefined }).layout.padding).toEqual({
      x: 0,
      y: 0,
    });
  });
});

describe("renderer helpers", () => {
  it("computes the data attributes the CSS expects", () => {
    expect(
      dataAttributes(design, {
        tone: "accent",
        label: "Tag",
        icon: icon("plus"),
        disabled: true,
        busy: false,
      }),
    ).toEqual({
      "data-uiux-tone": "accent",
      "data-uiux-disabled": "",
      "data-uiux-has-icon": "",
      "data-uiux-has-label": "",
    });
  });

  it("evaluates visibility conditions", () => {
    const context = (props: Record<string, unknown>) => ({ props });
    expect(isPartVisible(design, "icon", context({}))).toBe(false);
    expect(isPartVisible(design, "icon", context({ icon: icon("plus") }))).toBe(true);
    expect(isPartVisible(design, "spinner", context({ busy: true }))).toBe(true);
    expect(isPartVisible(design, "spinner", context({}))).toBe(false);
    expect(isPartVisible(design, "missing", context({}))).toBe(false);
  });
});

describe("emitCSS", () => {
  const css = emitCSS(contract, design, collections);

  it("wraps conditions in :where() so rule order is the cascade", () => {
    expect(css).toContain('.test-tag:where([data-uiux-tone="accent"]) {');
    expect(css).toContain(
      '.test-tag:where([data-uiux-tone="accent"]:is(:hover, [data-uiux-pointer="hover"]):not([data-uiux-disabled], [data-uiux-busy])) {',
    );
    expect(css).toContain(".test-tag:where([data-uiux-disabled]) {");
    expect(css).toContain(
      '.test-tag:where(:not([data-uiux-has-label])) > [data-uiux-part="icon"] {',
    );
    expect(css).toContain(
      ".test-tag:where([data-uiux-has-icon]) {\n  padding-inline-start: var(--pad-icon);\n}",
    );
  });

  it("emits strokes as inset shadows and tokens as variables", () => {
    expect(css).toContain("padding-inline: var(--pad);");
    expect(css).toContain("background-color: var(--bg);");
    expect(css).toContain("display: inline-flex;");
  });

  it("is stable", () => {
    expect(css).toMatchSnapshot();
  });

  it("undoes a fill when a rule sizes the axis another way", () => {
    const filled = defineDesign({
      ...design,
      root: {
        ...design.root,
        children: [
          {
            id: "bar",
            kind: "frame",
            layout: { direction: "horizontal", width: "fill", height: "fill" },
            style: { fill: t("bg") },
            children: [],
          },
        ],
      },
      rules: [
        {
          id: "accent",
          when: { props: { tone: "accent" } },
          set: { bar: { layout: { width: { fixed: 2 }, height: "hug" } } },
        },
      ],
    } as DesignDefinition);
    const accent = emitCSS(contract, filled, collections).split("/* accent */")[1];
    expect(accent).toContain(
      [
        "  flex: 0 1 auto;",
        "  min-width: auto;",
        "  align-self: auto;",
        "  width: 2px;",
        "  flex: none;",
      ].join("\n"),
    );
  });

  it("writes italic text, and refuses another font style", () => {
    const text = design.root.children.find((child) => child.kind === "text");
    if (!text) throw new Error("No text part");
    const styled = (fontStyle: string) =>
      ({
        ...design,
        rules: [{ id: "styled", when: {}, set: { [text.id]: { style: { fontStyle } } } }],
      }) as unknown as DesignDefinition;
    expect(emitCSS(contract, styled("italic"), collections)).toContain("font-style: italic;");
    expect(validateDesign(styled("italic"), contract, standalone)).toEqual([]);
    expect(
      validateDesign(styled("oblique"), contract, standalone).map(({ message }) => message),
    ).toEqual(['A font style is "italic" or "normal".']);
  });

  it("scrolls a row sideways, or a frame in the height it is given", () => {
    const scrolling = (root: object) =>
      ({ ...design, rules: [], root: { ...design.root, ...root } }) as unknown as DesignDefinition;
    const sideways = scrolling({ scroll: { inline: true } });
    expect(emitCSS(contract, sideways, collections)).toContain(
      "  overflow-x: auto;\n  overflow-y: hidden;",
    );
    expect(validateDesign(sideways, contract, standalone)).toEqual([]);
    const fill = { scroll: { block: "fill" }, layout: { direction: "vertical", height: "fill" } };
    const filling = emitCSS(contract, scrolling(fill), collections);
    expect(filling).toContain("  flex-basis: auto;\n  min-block-size: 0;\n  overflow-y: auto;");
    expect(filling).not.toContain("max-block-size");
    const messages = (root: object) =>
      validateDesign(scrolling(root), contract, standalone).map(({ message }) => message);
    expect(messages({ scroll: { inline: true }, layout: { direction: "vertical" } })).toContain(
      "Only a horizontal frame scrolls sideways.",
    );
    expect(messages({ scroll: { block: "fill" } })).toContain(
      "A frame that scrolls in the height it is given has the height `fill`.",
    );
  });

  it("underlines a text, and refuses another decoration or one on a frame", () => {
    const text = design.root.children.find((child) => child.kind === "text");
    if (!text) throw new Error("No text part");
    const underlined = {
      ...design,
      rules: [
        {
          id: "linked",
          when: { props: { tone: "accent" } },
          set: { [text.id]: { style: { decoration: "underline" } } },
        },
      ],
    } as DesignDefinition;
    const linked = emitCSS(contract, underlined, collections).split("/* linked */")[1];
    expect(linked).toContain("text-decoration-line: underline;");
    expect(validateDesign(underlined, contract, standalone)).toEqual([]);
    const wrong = {
      ...design,
      rules: [
        { id: "wavy", when: {}, set: { [text.id]: { style: { decoration: "wavy" } } } },
        { id: "boxed", when: {}, set: { root: { style: { decoration: "underline" } } } },
      ],
    } as unknown as DesignDefinition;
    expect(validateDesign(wrong, contract, standalone).map((issue) => issue.message)).toEqual([
      'A decoration is "underline" or "none".',
      '"decoration" doesn\'t apply to frame nodes.',
    ]);
  });
});

describe("composite tokens", () => {
  const styled = {
    ...design,
    root: {
      ...design.root,
      style: {
        ...design.root.style,
        stroke: { color: t("color.border.default"), width: 1 },
        shadow: t("shadow.raised"),
      },
      children: design.root.children.map((child) =>
        child.kind === "text" ? { ...child, style: { typography: t("text.body.md") } } : child,
      ),
    },
    rules: [
      ...design.rules,
      {
        id: "outlined",
        when: { states: { disabled: true } },
        set: {
          root: { style: { stroke: { color: t("color.focus.ring"), width: 2 }, shadow: "none" } },
        },
      },
    ],
  } as DesignDefinition;
  const resolver = createTokenResolver(collections);
  const tokenType = (path: string) => resolver.get(path)?.$type;

  it("expands typography to the variables of its fields", () => {
    const css = emitCSS(contract, styled, collections);
    expect(css).toContain(
      [
        "  font-family: var(--uiux-font-family-ui);",
        "  font-size: var(--uiux-font-size-md);",
        "  line-height: var(--uiux-font-line-height-md);",
        "  font-weight: var(--uiux-font-weight-body);",
      ].join("\n"),
    );
  });

  it("composes the shadow and the stroke into one box-shadow that rules change in parts", () => {
    const css = emitCSS(contract, styled, collections);
    expect(css).toContain(
      "--_uiux-shadow: var(--uiux-size-0) var(--uiux-size-1) var(--uiux-size-2) var(--uiux-size-0) var(--uiux-color-shadow-ambient), var(--uiux-size-0) var(--uiux-size-4) var(--uiux-size-12) var(--uiux-size-0) var(--uiux-color-shadow-key);",
    );
    expect(css).toContain("--_uiux-stroke: inset 0 0 0 1px var(--uiux-color-border-default);");
    expect(css).toContain("box-shadow: var(--_uiux-shadow), var(--_uiux-stroke);");
    const outlined = css.slice(css.indexOf("/* outlined */"));
    expect(outlined).toContain("--_uiux-shadow: 0 0 #0000;");
    expect(outlined).toContain("--_uiux-stroke: inset 0 0 0 2px var(--uiux-color-focus-ring);");
    expect(outlined).not.toContain("box-shadow");
  });

  it("keeps a plain box-shadow for parts without a shadow", () => {
    expect(emitCSS(contract, design, collections)).not.toContain("--_uiux-");
  });

  it("rejects mixing typography with font fields and composites in the wrong place", () => {
    const mixed = {
      ...styled,
      rules: [
        ...styled.rules,
        { id: "big", when: {}, set: { label: { style: { fontSize: 20 } } } },
        { id: "wrong", when: {}, set: { root: { style: { fill: t("text.body.md") } } } },
        { id: "swapped", when: {}, set: { label: { style: { typography: t("shadow.raised") } } } },
      ],
    } as DesignDefinition;
    expect(validateDesign(styled, contract, { ...standalone, tokenType })).toEqual([]);
    expect(
      validateDesign(mixed, contract, { ...standalone, tokenType }).map((issue) => issue.message),
    ).toEqual([
      "Uses a typography token and sets fontSize. Use one or the other.",
      'fill can\'t use the typography token "text.body.md".',
      'typography must be a typography token; "shadow.raised" is shadow.',
    ]);
  });
});

describe("hashing", () => {
  it("ignores key order and undefined values", () => {
    expect(stableStringify({ b: 1, a: { d: undefined, c: [1, 2] } })).toBe(
      '{"a":{"c":[1,2]},"b":1}',
    );
    expect(contentHash({ a: 1, b: 2 })).toBe(contentHash({ b: 2, a: 1 }));
    expect(contentHash({ a: 1 })).not.toBe(contentHash({ a: 2 }));
    expect(contentHash("x")).toMatch(/^[0-9a-f]{14}$/);
  });
});
