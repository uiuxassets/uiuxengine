import { token } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import {
  type ComponentContract,
  createManifest,
  defineContract,
  defineDesign,
  event,
  prop,
  slot,
  specRegistry,
  state,
  toSpecSchema,
  validateContract,
  validateDesign,
  validateSpec,
} from "./index.ts";

const box = defineContract({
  id: "test.box",
  name: "box",
  version: "1.0.0",
  props: {},
  slots: { items: slot.content({ accepts: "any", multiple: true }) },
  semantics: { role: "generic", nativeElement: "div" },
});

const boxDesign = (layout: object, rules: Parameters<typeof defineDesign>[0]["rules"] = []) =>
  defineDesign({
    component: "test.box",
    axes: [],
    states: {},
    root: {
      id: "root",
      kind: "frame",
      layout: { direction: "vertical" },
      children: [
        {
          id: "items",
          kind: "slot",
          source: { slot: "items" },
          layout: { direction: "vertical", gap: token("control.gap.sm"), ...layout },
        },
      ],
    },
    rules,
  });

const messages = (contract: ComponentContract) =>
  validateContract(contract).map(({ path }) => path);

describe('a slot that takes "any" component', () => {
  it("is valid, unless its semantics have to know the item", () => {
    expect(messages(box)).toEqual([]);
    const labelled = {
      ...box,
      slots: { items: slot.content({ accepts: "any" }) },
      semantics: { ...box.semantics, slots: { items: { labelledBy: "root" } } },
    };
    expect(messages(labelled)).toEqual(["slots.items"]);
    const wrong = { ...box, slots: { items: { kind: "content", accepts: "all" } } };
    expect(messages(wrong as unknown as ComponentContract)).toEqual(["slots.items"]);
  });

  it("places no dependency, so a container can hold its own kind", () => {
    const entry = { contract: box, design: boxDesign({}) };
    expect(() =>
      createManifest({
        engineVersion: "1.0.0",
        iconDefaults: { variant: "line", weight: "regular" },
        components: [entry],
        collections: [],
      }),
    ).not.toThrow(/cycle|contains itself/i);
  });
});

describe("a row that wraps", () => {
  const paths = (design: ReturnType<typeof boxDesign>) =>
    validateDesign(design, box, { component: () => undefined }).map(({ message }) => message);

  it("is a row, also when a rule turns it", () => {
    const wrapping = (design: ReturnType<typeof boxDesign>) =>
      paths(design).filter((message) => /wrap/i.test(message));
    expect(wrapping(boxDesign({ direction: "horizontal", wraps: true }))).toEqual([]);
    expect(wrapping(boxDesign({ wraps: true }))).toHaveLength(1);
    const turns = (layout: object) =>
      boxDesign({}, [{ id: "turn", when: {}, set: { items: { layout } } }]);
    expect(wrapping(turns({ direction: "horizontal", wraps: true }))).toEqual([]);
    expect(wrapping(turns({ wraps: true }))).toHaveLength(1);
  });
});

describe("a modal component and an activation", () => {
  const sheet = defineContract({
    id: "test.sheet",
    name: "sheet",
    version: "1.0.0",
    props: { dismissible: prop.boolean({ default: true }) },
    state: { open: state.boolean({ event: "openChange" }) },
    events: { openChange: event({ payload: { open: prop.boolean() } }) },
    modal: { open: "open", dismissible: "dismissible" },
    semantics: { role: "dialog", nativeElement: "dialog" },
  });

  it("name a boolean state with an event, and a boolean prop", () => {
    expect(messages(sheet)).toEqual([]);
    expect(messages({ ...sheet, modal: { open: "shown", dismissible: "size" } })).toEqual([
      "modal.open",
      "modal.dismissible",
    ]);
    expect(messages({ ...sheet, state: { open: state.boolean() } })).toEqual(["modal.open"]);
  });

  it("is only ever true", () => {
    const events = { ...sheet.events, press: { activation: false } };
    expect(messages({ ...sheet, events } as unknown as ComponentContract)).toEqual([
      "events.press.activation",
    ]);
  });
});

describe("a text state that starts as text", () => {
  const input = (initial: string | undefined, nullable: boolean) =>
    defineContract({
      id: "test.input",
      name: "input",
      version: "1.0.0",
      props: {},
      state: {
        value: state.text({
          event: "valueChange",
          ...(initial === undefined ? {} : { initial }),
        }),
      },
      events: {
        valueChange: event({ payload: { value: prop.text(nullable ? { nullable } : {}) } }),
      },
      semantics: { role: "textbox", nativeElement: "input" },
    });

  it("may report text only, and one that starts as null has to report null", () => {
    expect(messages(input("", false))).toEqual([]);
    expect(messages(input("", true))).toEqual([]);
    expect(messages(input(undefined, true))).toEqual([]);
    expect(messages(input(undefined, false))).toEqual(["state.value"]);
  });
});

describe("a part named by the label around it", () => {
  const box = defineContract({
    id: "test.tick",
    name: "tick",
    version: "1.0.0",
    props: { label: prop.text(), accessibleLabel: prop.text() },
    semantics: {
      role: "generic",
      nativeElement: "label",
      parts: {
        input: {
          role: "checkbox",
          nativeElement: "input",
          nativeType: "checkbox",
          label: "accessibleLabel",
          visibleLabel: "label",
        },
      },
      labelable: "input",
    },
  });
  const registry = specRegistry({ components: [box], icons: [], actions: {} });
  const issues = (props: object) => {
    const result = validateSpec({ component: "test.tick", props }, registry);
    return result.ok ? [] : result.issues.map(({ path, message }) => `${path}: ${message}`);
  };

  it("needs either name in a spec, and not both", () => {
    expect(messages(box)).toEqual([]);
    expect(issues({ label: "Comments" })).toEqual([]);
    expect(issues({ accessibleLabel: "Comments" })).toEqual([]);
    expect(issues({})).toEqual([
      `props.label: Required in a spec: a spec can't point at a label, so "label" or "accessibleLabel" names the component.`,
    ]);
    const schema = toSpecSchema({ components: [box] });
    expect(JSON.stringify(schema)).toContain('"anyOf":[{"required":["props"]');
  });

  it("needs a root that is a label", () => {
    const semantics = { ...box.semantics, nativeElement: "div" as const };
    expect(messages({ ...box, semantics })).toEqual(["semantics.parts.input.visibleLabel"]);
  });
});
