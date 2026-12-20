import { collections } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { emitCSS } from "./css.ts";
import {
  ariaAttributes,
  defineContract,
  defineDesign,
  partAriaAttributes,
  prop,
  rootRelationAttributes,
  state,
  validateContract,
  validateDesign,
} from "./index.ts";

const standalone = { component: () => undefined };
const messages = (issues: readonly { path: string; message: string }[]) =>
  issues.map(({ path, message }) => `${path}: ${message}`);

const tab = (semantics: Record<string, unknown> = {}) =>
  defineContract({
    id: "test.tab",
    name: "tab",
    version: "1.0.0",
    props: { value: prop.text({ required: true }), label: prop.text() },
    state: { selected: state.boolean({ description: "Whether it's selected." }) },
    semantics: {
      role: "tab",
      nativeElement: "button",
      host: ["controls"],
      states: { selected: "aria-selected" },
      ...semantics,
    },
  });

const panel = defineContract({
  id: "test.panel",
  name: "panel",
  version: "1.0.0",
  props: { value: prop.text({ required: true }) },
  semantics: { role: "tabpanel", host: ["labelledBy"] },
});

const list = (orientation: readonly string[] = ["horizontal", "vertical"], role = "tablist") =>
  defineContract({
    id: "test.list",
    name: "list",
    version: "1.0.0",
    props: {
      orientation: prop.enum(orientation as [string, ...string[]], {
        default: orientation[0] as string,
      }),
    },
    semantics: { role, orientation: "orientation" },
  });

describe("relationships to the host's elements", () => {
  it("relate a tab to the panel it controls, and the panel to the tab that names it", () => {
    expect(validateContract(tab())).toEqual([]);
    expect(validateContract(panel)).toEqual([]);
    const context = { id: (part: string) => part, host: { controls: "panel-1" } };
    expect(rootRelationAttributes(tab(), context)).toEqual({ "aria-controls": "panel-1" });
    expect(
      rootRelationAttributes(panel, { id: (part) => part, host: { labelledBy: "tab-1" } }),
    ).toEqual({ "aria-labelledby": "tab-1" });
  });

  it("leave out a relationship the host gives no id for, or doesn't declare", () => {
    expect(rootRelationAttributes(tab(), { id: (part) => part })).toEqual({});
    expect(
      rootRelationAttributes(tab(), { id: (part) => part, host: { labelledBy: "x" } }),
    ).toEqual({});
  });

  it("are relationships a part can take too", () => {
    const owner = defineContract({
      id: "test.splitter",
      name: "splitter",
      version: "1.0.0",
      props: {},
      semantics: {
        role: "generic",
        parts: { handle: { role: "separator", host: ["controls"] } },
      },
    });
    expect(validateContract(owner)).toEqual([]);
    expect(
      partAriaAttributes(owner, "handle", {
        props: {},
        id: (part) => part,
        host: { controls: "sidebar" },
      }),
    ).toEqual({ role: "separator", "aria-controls": "sidebar" });
  });

  it("are known relationships, each once, and not combined with the element's own", () => {
    expect(messages(validateContract(tab({ host: ["controls", "controls", "owns"] })))).toEqual([
      'semantics.host.1: "controls" is listed more than once.',
      'semantics.host.2: "owns" isn\'t one of controls, labelledBy.',
    ]);
    const both = defineContract({
      id: "test.both",
      name: "both",
      version: "1.0.0",
      props: {},
      semantics: {
        role: "group",
        parts: {
          title: { role: "generic" },
          trigger: {
            role: "button",
            controls: "title",
            host: ["controls", "labelledBy"],
            labelledBy: "title",
          },
        },
      },
    });
    expect(messages(validateContract(both))).toEqual([
      "semantics.parts.trigger.host: An element is labelled by its own part or by the host's, not both.",
      "semantics.parts.trigger.host: An element controls its own part or the host's, not both.",
    ]);
  });
});

describe("aria-orientation", () => {
  it("states an enum prop's orientation", () => {
    expect(validateContract(list())).toEqual([]);
    expect(ariaAttributes(list(), { orientation: "vertical" })).toEqual({
      role: "tablist",
      "aria-orientation": "vertical",
    });
    expect(ariaAttributes(list(), {})).toEqual({ role: "tablist" });
  });

  it("names an enum prop of horizontal and vertical, on a role that has an orientation", () => {
    expect(messages(validateContract(list(["horizontal", "diagonal"])))).toEqual([
      'semantics.orientation: "orientation" must be an enum prop of horizontal and vertical.',
    ]);
    expect(messages(validateContract(list(["horizontal"], "button")))).toEqual([
      'semantics.orientation: "aria-orientation" isn\'t allowed on role "button".',
    ]);
  });
});

describe("a native radio over its root", () => {
  const segment = defineContract({
    id: "test.segment",
    name: "segment",
    version: "1.0.0",
    props: { value: prop.text({ required: true }), label: prop.text({ required: true }) },
    state: { checked: state.boolean({ description: "Whether it's the chosen one." }) },
    semantics: {
      role: "generic",
      nativeElement: "label",
      parts: {
        input: {
          role: "radio",
          nativeElement: "input",
          nativeType: "radio",
          covers: "root",
          states: { checked: "aria-checked" },
        },
      },
    },
  });
  const design = defineDesign({
    component: "test.segment",
    axes: [],
    states: {
      focus: { kind: "focus", part: "input" },
      checked: { kind: "state", state: "checked" },
    },
    root: {
      id: "root",
      kind: "frame",
      layout: { direction: "horizontal" },
      style: { foreground: { token: "color.fg.default" } },
      children: [
        {
          id: "label",
          kind: "text",
          content: { prop: "label" },
          placeholder: "Segment",
          style: {},
        },
      ],
    },
    rules: [
      {
        id: "focus",
        when: { states: { focus: true } },
        set: { root: { style: { fill: { token: "color.bg.surface" } } } },
      },
    ],
  });

  it("is a radio by its type, which reports its checked state itself", () => {
    expect(validateContract(segment)).toEqual([]);
    expect(
      partAriaAttributes(segment, "input", { props: {}, state: { checked: true }, id: () => "" }),
    ).toEqual({});
  });

  it("covers the root, whose focus it styles", () => {
    expect(messages(validateDesign(design, segment, standalone))).toEqual([]);
    expect(emitCSS(segment, design, collections)).toContain(
      '.test-segment:where(:is(:has(> [data-uiux-part="input"]:focus-visible), [data-uiux-focus])) {',
    );
  });
});
