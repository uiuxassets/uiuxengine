import { collections, type TokenType } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { emitCSS } from "./css.ts";
import {
  type ComponentContract,
  type DesignDefinition,
  defineContract,
  defineDesign,
  type Indicator,
  indicatorSelectors,
  prop,
  slot,
  state,
  validateDesign,
} from "./index.ts";

const messages = (issues: readonly { path: string; message: string }[]) =>
  issues.map(({ path, message }) => `${path}: ${message}`);

const item = defineContract({
  id: "test.item",
  name: "item",
  version: "1.0.0",
  props: {
    value: prop.text({ required: true }),
    label: prop.text({ required: true }),
    disabled: prop.boolean({ default: false }),
  },
  state: { chosen: state.boolean({ description: "Set by the group." }) },
  semantics: { role: "radio", nativeElement: "button" },
});

const itemDesign = defineDesign({
  component: "test.item",
  axes: [],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover"] },
    focus: { kind: "focus" },
    chosen: { kind: "state", state: "chosen" },
    disabled: { kind: "prop", prop: "disabled", suppresses: ["pointer", "focus"] },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "horizontal" },
    style: { radius: { token: "radius.control-inner" }, foreground: { token: "color.fg.default" } },
    children: [
      { id: "label", kind: "text", content: { prop: "label" }, placeholder: "Item", style: {} },
      {
        id: "mark",
        kind: "frame",
        layout: { direction: "horizontal", height: { fixed: 2 } },
        children: [],
      },
    ],
  },
  rules: [
    {
      id: "chosen",
      when: { states: { chosen: true } },
      set: {
        root: {
          style: {
            fill: { token: "color.action.secondary.bg" },
            stroke: {
              color: { token: "color.action.secondary.border" },
              width: { token: "stroke.control" },
            },
          },
        },
        mark: { style: { fill: { token: "color.item.indicator" } } },
      },
    },
    {
      id: "chosen-hover",
      when: { states: { chosen: true, pointer: "hover" } },
      set: { root: { style: { fill: { token: "color.action.secondary.bg-hover" } } } },
    },
    {
      id: "focus",
      when: { states: { focus: true } },
      set: { root: { style: { ring: { color: { token: "color.focus.ring" }, width: 2 } } } },
    },
  ],
});

const group = (multiple = true) =>
  defineContract({
    id: "test.group",
    name: "group",
    version: "1.0.0",
    props: {},
    slots: { items: slot.content({ accepts: ["test.item"], multiple }) },
    state: { value: state.text({ event: "valueChange" }) },
    events: {},
    semantics: { role: "radiogroup" },
  });

const groupDesign = (indicator: Indicator): DesignDefinition =>
  defineDesign({
    component: "test.group",
    axes: [],
    states: {},
    root: {
      id: "root",
      kind: "frame",
      layout: { direction: "horizontal", padding: { x: 2, y: 2 } },
      children: [
        {
          id: "items",
          kind: "slot",
          source: { slot: "items" },
          layout: { direction: "horizontal", gap: 2 },
          indicator,
        },
      ],
    },
    rules: [],
  });

const definitions = [{ contract: item as ComponentContract, design: itemDesign }];
const options = {
  component: (id: string) => (id === "test.item" ? (item as ComponentContract) : undefined),
  design: (id: string) => (id === "test.item" ? itemDesign : undefined),
  tokenType: (path: string): TokenType => (path.startsWith("duration.") ? "duration" : "color"),
};

const css = (indicator: Indicator) =>
  emitCSS(group(), groupDesign(indicator), collections, definitions);

describe("an indicator", () => {
  it("names an owner-set state and a frame of each item, in a slot of several", () => {
    const valid = groupDesign({ state: "chosen", part: "root" });
    expect(messages(validateDesign(valid, group(), options))).toEqual([]);
    expect(
      messages(
        validateDesign(
          groupDesign({ state: "missing", part: "label", duration: { token: "color.fg.default" } }),
          group(false),
          options,
        ),
      ),
    ).toEqual([
      "nodes.items.indicator: An indicator moves between items, so the slot takes several.",
      'nodes.items.indicator: duration must be a duration token; "color.fg.default" is color.',
      `nodes.items.indicator: "missing" must be a boolean state that test.item's owner sets.`,
      'nodes.items.indicator: A state dimension of test.item must follow "missing".',
      `nodes.items.indicator: "label" isn't a frame of test.item.`,
    ]);
  });

  it("draws the item's look on one layer under data-uiux-indicator, and the item draws none", () => {
    const out = css({ state: "chosen", part: "root" });
    const slotSelector = '.test-group[data-uiux-indicator] > [data-uiux-part="items"]';
    expect(out).toContain(
      `${slotSelector}:has(> .test-item:where([data-uiux-chosen]))::before {\n    background-color: var(--uiux-color-action-secondary-bg);\n    box-shadow: inset 0 0 0 var(--uiux-stroke-control) var(--uiux-color-action-secondary-border);\n    border-radius: var(--uiux-radius-control-inner);\n  }`,
    );
    expect(out).toContain(
      `${slotSelector}:has(> .test-item:where([data-uiux-chosen]:is(:hover, [data-uiux-pointer="hover"]):not([data-uiux-disabled])))::before {\n    background-color: var(--uiux-color-action-secondary-bg-hover);`,
    );
    expect(out).toContain(
      `${slotSelector} > .test-item:where([data-uiux-chosen]) {\n    background-color: transparent;\n    box-shadow: none;\n  }`,
    );
    expect(out.match(/:has\(/g)).toHaveLength(2);
    expect(out).not.toContain("outline");
  });

  it("takes a part's look, and the part draws none", () => {
    const out = css({ state: "chosen", part: "mark" });
    expect(out).toContain("background-color: var(--uiux-color-item-indicator);");
    expect(out).toContain(
      '.test-group[data-uiux-indicator] > [data-uiux-part="items"] > .test-item:where([data-uiux-chosen]) > [data-uiux-part="mark"] {',
    );
    expect(out).toContain("border-radius: 0;");
  });

  it("moves only once placed, and not under reduced motion or forced colors", () => {
    const out = css({ state: "chosen", part: "root", duration: { token: "duration.fast" } });
    const [, looks = "", motion = ""] = out.split("@media");
    expect(looks.startsWith(" (forced-colors: none) {")).toBe(true);
    expect(looks).toContain("top: var(--_uiux-indicator-y);\n    left: var(--_uiux-indicator-x);");
    expect(looks).not.toContain("translate");
    expect(looks).not.toContain("transition");
    expect(
      motion.startsWith(" (forced-colors: none) and (prefers-reduced-motion: no-preference) {"),
    ).toBe(true);
    expect(motion).toContain(
      '.test-group[data-uiux-indicator="moving"] > [data-uiux-part="items"]::before {\n    transition: left var(--uiux-duration-fast) ease-out, top var(--uiux-duration-fast) ease-out, width var(--uiux-duration-fast) ease-out, height var(--uiux-duration-fast) ease-out,',
    );
    expect(out).toContain(
      '/* indicator */\n.test-group > [data-uiux-part="items"] {\n  position: relative;\n  isolation: isolate;\n}',
    );
  });

  it("needs the items' definitions", () => {
    expect(() =>
      emitCSS(group(), groupDesign({ state: "chosen", part: "root" }), collections),
    ).toThrow("The indicator of test.group needs the definition of test.item.");
  });

  it("gives renderers the selectors to measure with", () => {
    expect(
      indicatorSelectors(group(), groupDesign({ state: "chosen", part: "mark" }), definitions),
    ).toEqual({
      slot: '[data-uiux-part="items"]',
      items: [
        { selector: ".test-item:where([data-uiux-chosen])", part: '[data-uiux-part="mark"]' },
      ],
    });
    expect(indicatorSelectors(item, itemDesign, definitions)).toBeUndefined();
  });
});
