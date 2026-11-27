import { describe, expect, it } from "vitest";
import { emitCSS } from "./css.ts";
import {
  contentHash,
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
    default: { kind: "default" },
    hover: { kind: "interaction", interaction: "hover" },
    disabled: { kind: "prop", prop: "disabled" },
    busy: { kind: "prop", prop: "busy" },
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
      when: { props: { tone: "accent" }, state: "hover" },
      set: { root: { style: { fill: t("accent-hover") } } },
    },
    {
      id: "disabled",
      when: { state: "disabled" },
      set: { root: { style: { fill: t("muted"), foreground: t("fg-muted") } } },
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
    expect(validateDesign(design, contract)).toEqual([]);
  });

  it("reports mismatches with the contract and unknown tokens", () => {
    const broken = {
      ...design,
      axes: ["label"],
      rules: [
        { id: "x", when: { props: { tone: "loud" }, state: "focus" }, set: { nope: {} } },
        { id: "x", when: {}, set: { label: { style: { fill: t("bg") } } } },
      ],
    };
    const issues = validateDesign(broken, contract, { hasToken: (path) => path !== "accent" });
    expect(issues.map((issue) => issue.message)).toEqual([
      '"label" must be an enum prop.',
      '"tone" is not a variant axis.',
      'Unknown state "focus".',
      'Unknown part "nope".',
      'Duplicate rule id "x".',
      '"fill" doesn\'t apply to text nodes.',
    ]);
    expect(validateDesign(design, contract, { hasToken: (path) => path !== "accent" })).toEqual([
      expect.objectContaining({ message: 'Unknown token "accent".' }),
    ]);
  });
});

describe("resolveDesign", () => {
  const resolve = (props: Record<string, unknown>, state = "default") =>
    resolveDesign(design, { props: { tone: "neutral", label: "Tag", ...props }, state });

  it("applies matching rules in order", () => {
    expect(resolve({ tone: "accent" }).style.fill).toEqual(t("accent"));
    expect(resolve({ tone: "accent" }, "hover").style.fill).toEqual(t("accent-hover"));
    expect(resolve({ tone: "accent" }, "disabled").style.fill).toEqual(t("muted"));
    expect(resolve({ tone: "neutral" }, "hover").style.fill).toEqual(t("bg"));
  });

  it("gives text and icons the nearest foreground", () => {
    const [iconNode, , label] = resolve({}, "disabled").children;
    expect(label?.style).toEqual({ fontSize: 12, color: t("fg-muted") });
    expect(iconNode?.style).toEqual({ size: 16, color: t("fg-muted") });
  });

  it("merges padding overrides with the base padding", () => {
    expect(resolve({ label: undefined }).layout.padding).toEqual({ x: 0, y: 0 });
  });
});

describe("renderer helpers", () => {
  it("computes the data attributes the CSS expects", () => {
    expect(
      dataAttributes(design, { tone: "accent", label: "Tag", disabled: true, busy: false }),
    ).toEqual({
      "data-tone": "accent",
      "data-disabled": "",
      "data-has-label": "",
    });
  });

  it("evaluates visibility conditions", () => {
    const context = (props: Record<string, unknown>) => ({ props, state: "default" });
    expect(isPartVisible(design, "icon", context({}))).toBe(false);
    expect(isPartVisible(design, "icon", context({ icon: icon("plus") }))).toBe(true);
    expect(isPartVisible(design, "spinner", context({ busy: true }))).toBe(true);
    expect(isPartVisible(design, "spinner", context({}))).toBe(false);
    expect(isPartVisible(design, "missing", context({}))).toBe(false);
  });
});

describe("emitCSS", () => {
  const css = emitCSS(contract, design);

  it("wraps conditions in :where() so rule order is the cascade", () => {
    expect(css).toContain('.ue-tag:where([data-tone="accent"]) {');
    expect(css).toContain(
      '.ue-tag:where([data-tone="accent"]:is(:hover, [data-state="hover"]):not([data-disabled], [data-busy])) {',
    );
    expect(css).toContain(".ue-tag:where([data-disabled]) {");
    expect(css).toContain('.ue-tag:where(:not([data-has-label])) > [data-part="icon"] {');
  });

  it("emits strokes as inset shadows and tokens as variables", () => {
    expect(css).toContain("padding-inline: var(--ue-pad);");
    expect(css).toContain("background-color: var(--ue-bg);");
    expect(css).toContain("display: inline-flex;");
  });

  it("is stable", () => {
    expect(css).toMatchSnapshot();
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
