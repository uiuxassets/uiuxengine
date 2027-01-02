import { collections } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { emitCSS } from "./css.ts";
import {
  ariaAttributes,
  defineContract,
  defineDesign,
  previewCases,
  prop,
  resolveDesign,
  stateCombinations,
  validateContract,
  validateDesign,
} from "./index.ts";
import { effectiveStates, forcedStateAttributes, stateLabel } from "./states.ts";

/** The lookup for designs that contain no other component. */
const standalone = { component: () => undefined };

const t = (path: string) => ({ token: path });

const contract = defineContract({
  id: "test.row",
  name: "row",
  version: "0.1.0",
  props: {
    label: prop.text({ required: true }),
    selected: prop.boolean({ default: false }),
    disabled: prop.boolean({ default: false }),
  },
  semantics: {
    role: "option",
    states: { selected: "aria-selected", disabled: "aria-disabled" },
  },
});

const design = defineDesign({
  component: "test.row",
  axes: [],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover", "pressed"] },
    focus: { kind: "focus" },
    selected: { kind: "prop", prop: "selected" },
    disabled: { kind: "prop", prop: "disabled", suppresses: ["pointer", "focus"] },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "horizontal" },
    style: { fill: t("bg"), foreground: { token: "color.fg.default" } },
    children: [
      { id: "label", kind: "text", content: { prop: "label" }, placeholder: "Row", style: {} },
    ],
  },
  rules: [
    {
      id: "hover",
      when: { states: { pointer: "hover" } },
      set: { root: { style: { fill: t("hover") } } },
    },
    {
      id: "pressed",
      when: { states: { pointer: "pressed" } },
      set: { root: { style: { fill: t("pressed") } } },
    },
    {
      id: "selected",
      when: { states: { selected: true } },
      set: { root: { style: { fill: t("selected") } } },
    },
    {
      id: "selected-hover",
      when: { states: { pointer: "hover", selected: true } },
      set: { root: { style: { fill: t("selected-hover") } } },
    },
    {
      id: "focus",
      when: { states: { focus: true } },
      set: { root: { style: { ring: { color: t("ring"), width: 2, offset: t("gap") } } } },
    },
    {
      id: "disabled",
      when: { states: { disabled: true } },
      set: { root: { style: { fill: t("muted") } } },
    },
  ],
});

const fill = (input: Parameters<typeof resolveDesign>[1]) =>
  resolveDesign(design, input).style.fill?.token;

describe("state dimensions", () => {
  it("combine freely, except where a prop suppresses others", () => {
    const combinations = stateCombinations(design);
    // 3 pointer × 2 focus × 2 selected while enabled, and 2 selected while disabled.
    expect(combinations).toHaveLength(14);
    expect(combinations[0]).toEqual({
      pointer: "rest",
      focus: false,
      selected: false,
      disabled: false,
    });
    for (const combination of combinations.filter((values) => values.disabled)) {
      expect(combination).toMatchObject({ pointer: "rest", focus: false });
    }
  });

  it("put suppressed dimensions at rest, whatever is forced", () => {
    expect(effectiveStates(design, { disabled: true }, { pointer: "hover", focus: true })).toEqual({
      pointer: "rest",
      focus: false,
      selected: false,
      disabled: true,
    });
    expect(fill({ props: { disabled: true }, states: { pointer: "hover" } })).toBe("muted");
  });

  it("resolve in rule order, so later rules win", () => {
    expect(fill({ props: {} })).toBe("bg");
    expect(fill({ props: {}, states: { pointer: "hover" } })).toBe("hover");
    expect(fill({ props: { selected: true } })).toBe("selected");
    expect(fill({ props: { selected: true }, states: { pointer: "hover" } })).toBe(
      "selected-hover",
    );
    expect(fill({ props: { selected: true }, states: { pointer: "pressed" } })).toBe("selected");
    expect(resolveDesign(design, { props: {}, states: { focus: true } }).style.ring).toEqual({
      color: t("ring"),
      width: 2,
      offset: t("gap"),
    });
  });

  it("label and force combinations for previews", () => {
    const values = { pointer: "hover", focus: true, selected: true, disabled: false };
    expect(stateLabel(design, values)).toBe("hover, focus, selected");
    expect(stateLabel(design, stateCombinations(design)[0] ?? {})).toBe("rest");
    expect(forcedStateAttributes(design, values)).toEqual({
      "data-uiux-pointer": "hover",
      "data-uiux-focus": "",
    });
    const cases = previewCases(contract, design);
    expect(cases).toHaveLength(14);
    expect(cases.find((preview) => preview.state === "selected, disabled")).toMatchObject({
      props: { selected: true, disabled: true },
      forced: {},
    });
  });

  it("emit CSS with equal specificity, so rule order decides as it does in resolveDesign", () => {
    const css = emitCSS(contract, design, collections);
    const disabled = "[data-uiux-disabled]";
    expect(css).toContain(
      `.test-row:where(:is(:hover, [data-uiux-pointer="hover"]):not(:active, [data-uiux-pointer="pressed"]):not(${disabled})) {`,
    );
    expect(css).toContain(
      `.test-row:where(:is(:active, [data-uiux-pointer="pressed"]):not(${disabled})) {`,
    );
    const selected = ".test-row:where([data-uiux-selected]) {";
    const selectedHover = `.test-row:where(:is(:hover, [data-uiux-pointer="hover"]):not(:active, [data-uiux-pointer="pressed"]):not(${disabled})[data-uiux-selected]) {`;
    expect(css).toContain(selected);
    expect(css.indexOf(selectedHover)).toBeGreaterThan(css.indexOf(selected));
    expect(css).toContain(
      `.test-row:where(:is(:focus-visible, [data-uiux-focus]):not(${disabled})) {\n  outline: 2px solid var(--ring);\n  outline-offset: var(--gap);\n}`,
    );
  });

  it("reject invalid dimensions and conditions", () => {
    const broken = {
      ...design,
      states: {
        pointer: { kind: "pointer", values: ["hover", "hover", "dragged"] },
        part: { kind: "focus" },
        focus: { kind: "focus" },
        selected: { kind: "prop", prop: "selected", suppresses: ["disabled", "missing"] },
        disabled: { kind: "prop", prop: "disabled" },
      },
      rules: [
        { id: "a", when: { states: { pointer: "pressed" } }, set: {} },
        { id: "b", when: { states: { nope: true } }, set: {} },
        { id: "c", when: { state: "hover" }, set: {} },
      ],
    } as never;
    expect(validateDesign(broken, contract, standalone).map((issue) => issue.message)).toEqual([
      'A pointer dimension starts with "rest".',
      "Pointer values repeat.",
      '"dragged" isn\'t a pointer state.',
      '"part" is reserved: data-uiux-part is set by the Engine.',
      "Only one focus dimension is allowed.",
      "Can't suppress \"disabled\". Props can't be suppressed.",
      'Can\'t suppress unknown dimension "missing".',
      'data-uiux-part would come from both the parts and the state dimension "part".',
      '"pressed" is not a value of "pointer".',
      'Unknown state dimension "nope".',
      '"state" isn\'t a rule condition.',
    ]);
  });

  it("give every attribute a component emits one source", () => {
    const toned = defineContract({
      ...contract,
      props: { ...contract.props, tone: prop.enum(["plain", "accent"], { default: "plain" }) },
    });
    const clashing = {
      ...design,
      axes: ["tone"],
      states: { ...design.states, tone: { kind: "focus" } },
    } as never;
    expect(validateDesign(clashing, toned, standalone).map((issue) => issue.message)).toContain(
      'data-uiux-tone would come from both the axis "tone" and the state dimension "tone".',
    );
  });

  it("reserve the names of the attributes the Engine sets", () => {
    const reserved = defineContract({
      ...contract,
      props: {
        ...contract.props,
        theme: prop.text(),
        colorMode: prop.text(),
        node: prop.text(),
        hasLabel: prop.boolean({ default: false }),
        hash: prop.text(),
      },
      state: { indicator: { kind: "boolean", initial: false } },
    });
    expect(validateContract(reserved).map((issue) => issue.message)).toEqual([
      '"theme" is reserved: data-uiux-theme is set by the Engine.',
      '"colorMode" is reserved: data-uiux-color-mode is set by the Engine.',
      '"node" is reserved: data-uiux-node is set by the Engine.',
      '"hasLabel" is reserved: data-uiux-has-* attributes mark present props and slots.',
      '"indicator" is reserved: data-uiux-indicator is set by the Engine.',
    ]);
  });
});

describe("semantic states", () => {
  it("map props to ARIA attributes, stating false only where it means something", () => {
    expect(ariaAttributes(contract, { selected: false, disabled: false })).toEqual({
      role: "option",
      "aria-selected": "false",
    });
    expect(ariaAttributes(contract, { selected: true, disabled: true })).toEqual({
      role: "option",
      "aria-selected": "true",
      "aria-disabled": "true",
    });
  });

  it("leave out a role the native element already has", () => {
    const button = { semantics: { role: "button", nativeElement: "button" } };
    expect(ariaAttributes(button, {})).toEqual({});
    expect(ariaAttributes({ semantics: { role: "generic" } }, {})).toEqual({});
  });

  it("are checked against the role and the props", () => {
    const broken = {
      ...contract,
      semantics: {
        role: "button",
        states: { selected: "aria-selected", label: "aria-busy", disabled: "aria-busy" },
      },
    } as never;
    expect(validateContract(broken).map((issue) => issue.message)).toEqual([
      '"aria-selected" isn\'t allowed on role "button".',
      '"label" must be a boolean prop or state.',
      '"aria-busy" is set by more than one prop.',
    ]);
  });
});
