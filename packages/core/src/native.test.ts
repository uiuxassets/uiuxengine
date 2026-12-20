import { collections } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { emitCSS } from "./css.ts";
import {
  type ComponentContract,
  defineContract,
  defineDesign,
  partAriaAttributes,
  prop,
  slot,
  slotAriaAttributes,
  state,
  validateContract,
  validateDesign,
} from "./index.ts";

const standalone = { component: () => undefined };

const toggle = (input: Record<string, unknown> = {}) =>
  defineContract({
    id: "test.toggle",
    name: "toggle",
    version: "1.0.0",
    props: { accessibleLabel: prop.text(), invalid: prop.boolean() },
    state: { checked: state.boolean({ description: "Whether it's checked." }) },
    semantics: {
      role: "generic",
      nativeElement: "label",
      parts: {
        input: {
          role: "checkbox",
          nativeElement: "input",
          nativeType: "checkbox",
          covers: "box",
          label: "accessibleLabel",
          states: { checked: "aria-checked", invalid: "aria-invalid" },
          ...input,
        },
      },
      labelable: "input",
    },
  });

const toggleDesign = (children: readonly { id: string; kind: "frame" | "text" }[] = []) =>
  defineDesign({
    component: "test.toggle",
    axes: [],
    states: { focus: { kind: "focus", part: "input" } },
    root: {
      id: "root",
      kind: "frame",
      layout: { direction: "horizontal" },
      style: { foreground: { token: "color.fg.default" } },
      children: [
        { id: "box", kind: "frame", layout: { direction: "horizontal" }, style: {}, children: [] },
        ...children.map((child) =>
          child.kind === "frame"
            ? {
                ...child,
                kind: "frame" as const,
                layout: { direction: "horizontal" as const },
                children: [],
              }
            : {
                ...child,
                kind: "text" as const,
                content: { prop: "accessibleLabel" },
                placeholder: "Label",
                style: {},
              },
        ),
      ],
    },
    rules: [
      {
        id: "focus",
        when: { states: { focus: true } },
        set: { box: { style: { fill: { token: "color.bg.surface" } } } },
      },
    ],
  });

const messages = (issues: readonly { path: string; message: string }[]) =>
  issues.map(({ path, message }) => `${path}: ${message}`);

describe("a native input", () => {
  it("takes its role from its type, so it states neither the role nor its checked state", () => {
    expect(validateContract(toggle())).toEqual([]);
    const attributes = (checked: boolean, invalid = false) =>
      partAriaAttributes(toggle(), "input", {
        props: { accessibleLabel: "Remember me", invalid },
        state: { checked },
        id: () => "",
      });
    expect(attributes(true)).toEqual({ "aria-label": "Remember me" });
    expect(attributes(false, true)).toEqual({
      "aria-label": "Remember me",
      "aria-invalid": "true",
    });
  });

  it("states its role when its type doesn't give it", () => {
    const untyped = toggle({ nativeType: undefined });
    expect(
      partAriaAttributes(untyped, "input", { props: {}, state: { checked: true }, id: () => "" }),
    ).toEqual({ role: "checkbox", "aria-checked": "true" });
  });

  it("has a type only when it's an input, and only a known one", () => {
    expect(messages(validateContract(toggle({ nativeElement: "button" })))).toEqual([
      "semantics.parts.input.nativeType: Only a native input has a type.",
    ]);
    expect(messages(validateContract(toggle({ nativeType: "range" })))).toEqual([
      'semantics.parts.input.nativeType: "range" isn\'t one of checkbox, radio.',
    ]);
  });
});

describe("a part that covers a frame", () => {
  it("isn't drawn, and its focus styles the frame it covers", () => {
    expect(messages(validateDesign(toggleDesign(), toggle(), standalone))).toEqual([]);
    const css = emitCSS(toggle(), toggleDesign(), collections);
    expect(css).toContain(
      '.test-toggle:where(:is(:has(> [data-uiux-part="box"] > [data-uiux-part="input"]:focus-visible), [data-uiux-focus])) > [data-uiux-part="box"]',
    );
  });

  it("covers a frame, and isn't a design part itself", () => {
    expect(
      messages(
        validateDesign(toggleDesign([{ id: "input", kind: "frame" }]), toggle(), standalone),
      ),
    ).toEqual(['semantics.parts.input: "input" covers a part, so it can\'t be one.']);
    expect(
      messages(validateDesign(toggleDesign(), toggle({ covers: "missing" }), standalone)),
    ).toEqual(['semantics.parts.input: covers names "missing", which isn\'t a frame.']);
    expect(
      messages(
        validateDesign(
          toggleDesign([{ id: "caption", kind: "text" }]),
          toggle({ covers: "caption" }),
          standalone,
        ),
      ),
    ).toEqual(['semantics.parts.input: covers names "caption", which isn\'t a frame.']);
  });

  it("covers a design frame, not another semantic part", () => {
    const contract = toggle({ covers: "hint" }) as ComponentContract;
    const withHint = {
      ...contract,
      semantics: {
        ...contract.semantics,
        parts: { ...contract.semantics.parts, hint: { role: "generic" } },
      },
    } as ComponentContract;
    expect(messages(validateContract(withHint))).toEqual([
      'semantics.parts.input.covers: "hint" is a semantic part, which covers nothing.',
    ]);
  });
});

describe("an item that is its own label", () => {
  const field = defineContract({
    id: "test.field",
    name: "field",
    version: "1.0.0",
    props: { label: prop.text({ required: true }) },
    slots: { control: slot.content({ accepts: ["test.toggle"], required: true }) },
    semantics: {
      role: "generic",
      parts: { label: { role: "generic", nativeElement: "label" } },
      slots: { control: { labelledBy: "label" } },
    },
  });

  it("is named by its owner's label by id, so the owner's label isn't one of its labels", () => {
    expect(
      slotAriaAttributes(field, "control", toggle(), {
        props: {},
        id: (part) => `f-${part}`,
        shown: () => true,
      }),
    ).toEqual({ item: { "aria-labelledby": "f-label" }, labelFor: false });
  });
});
