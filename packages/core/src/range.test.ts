import { describe, expect, it } from "vitest";
import {
  clampValue,
  snapValue,
  splitterDelta,
  splitterKeyAction,
  stepValue,
} from "./behavior/index.ts";
import {
  ariaAttributes,
  defineContract,
  defineDesign,
  event,
  initialStateValue,
  prop,
  state,
  stateSchema,
  validateContract,
  validateDesign,
  validatePayload,
  validateState,
} from "./index.ts";

const messages = (issues: readonly { path: string; message: string }[]) =>
  issues.map(({ path, message }) => `${path}: ${message}`);

const separator = (semantics: Record<string, unknown> = {}, initial?: number) =>
  defineContract({
    id: "test.separator",
    name: "separator",
    version: "1.0.0",
    props: {
      min: prop.number({ default: 0 }),
      max: prop.number({ default: 100 }),
      label: prop.text(),
      valueText: prop.text(),
    },
    state: {
      size: state.number({ event: "sizeChange", ...(initial === undefined ? {} : { initial }) }),
    },
    events: {
      sizeChange: event({ payload: { size: prop.number({ required: true }) } }),
    },
    semantics: {
      role: "separator",
      label: "label",
      range: { value: "size", min: "min", max: "max", text: "valueText" },
      ...semantics,
    },
    specs: false,
  });

describe("a number state", () => {
  it("is a finite number, 0 when empty, and reported by a number payload field", () => {
    expect(validateContract(separator())).toEqual([]);
    expect(initialStateValue({ kind: "number" })).toBe(0);
    expect(initialStateValue({ kind: "number", initial: 2.5 })).toBe(2.5);
    expect(validateState(separator(), { size: 12.5 })).toMatchObject({
      ok: true,
      value: { size: 12.5 },
    });
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY, "12", null]) {
      expect(validateState(separator(), { size: value }).ok).toBe(false);
    }
    const payload = separator().events.sizeChange.payload;
    expect(validatePayload(payload, { size: 3 }).ok).toBe(true);
    expect(validatePayload(payload, { size: Number.NaN }).ok).toBe(false);
  });

  it("rejects an initial value that isn't finite, and an event that can't carry it", () => {
    expect(messages(validateContract(separator({}, Number.NaN)))).toEqual([
      "state.size: initial must be a finite number.",
    ]);
    const textEvent = defineContract({
      ...separator(),
      events: { sizeChange: event({ payload: { size: prop.text({ required: true }) } }) },
    });
    expect(messages(validateContract(textEvent))).toEqual([
      'state.size: "sizeChange" needs a payload field "size" that holds a number.',
    ]);
  });

  it("is a number in a spec's JSON Schema", () => {
    expect(stateSchema(separator())).toMatchObject({
      type: "object",
      properties: { size: { anyOf: [{ type: "number" }, { required: ["shared"] }] } },
      additionalProperties: false,
    });
  });

  it("is never a design state dimension", () => {
    const design = defineDesign({
      component: "test.separator",
      axes: [],
      states: { size: { kind: "state", state: "size" } },
      root: { id: "root", kind: "frame", layout: { direction: "horizontal" }, children: [] },
      rules: [],
    });
    expect(messages(validateDesign(design, separator(), { component: () => undefined }))).toContain(
      'states.size: "size" must be a boolean state.',
    );
  });
});

describe("range semantics", () => {
  it("report the value clamped to its bounds, the bounds and the value in words", () => {
    const contract = separator();
    expect(
      ariaAttributes(contract, { min: 10, max: 90, valueText: "40 pixels" }, { size: 40 }),
    ).toEqual({
      role: "separator",
      "aria-valuemin": "10",
      "aria-valuemax": "90",
      "aria-valuenow": "40",
      "aria-valuetext": "40 pixels",
    });
    expect(ariaAttributes(contract, { min: 10, max: 90 }, { size: 400 })).toMatchObject({
      "aria-valuenow": "90",
    });
    expect(ariaAttributes(contract, { min: 10, max: 90 }, { size: -4 })).toMatchObject({
      "aria-valuenow": "10",
    });
    // A max below the min leaves only the min.
    expect(ariaAttributes(contract, { min: 50, max: 20 }, { size: 30 })).toMatchObject({
      "aria-valuemin": "50",
      "aria-valuemax": "50",
      "aria-valuenow": "50",
    });
  });

  it("need a number value, number bounds, a text prop and a role with a value", () => {
    expect(
      messages(
        validateContract(
          separator({
            role: "button",
            range: { value: "label", min: "label", max: "max", text: "min" },
          }),
        ),
      ),
    ).toEqual([
      'semantics.range.value: "label" must be a number prop or state.',
      'semantics.range.min: "label" must be a number prop.',
      'semantics.range.text: "min" must be a text prop.',
      'semantics.range: "aria-valuenow" isn\'t allowed on role "button".',
    ]);
  });
});

describe("bounds", () => {
  it("clamp, and treat a max below the min as the min", () => {
    expect(clampValue(5, { min: 0, max: 10 })).toBe(5);
    expect(clampValue(-1, { min: 0, max: 10 })).toBe(0);
    expect(clampValue(11, { min: 0, max: 10 })).toBe(10);
    expect(clampValue(7, { min: 8, max: 2 })).toBe(8);
  });

  it("round to the nearest step from the minimum, without float error", () => {
    expect(snapValue(233, { min: 220, max: 600, step: 8 })).toBe(236);
    expect(snapValue(231, { min: 220, max: 600, step: 8 })).toBe(228);
    expect(snapValue(0.30000000000000004, { min: 0, max: 1, step: 0.1 })).toBe(0.3);
    expect(snapValue(998, { min: 220, max: 600, step: 8 })).toBe(600);
    expect(snapValue(3.7, { min: 0, max: 10, step: 0 })).toBe(3.7);
  });

  it("step from the clamped value", () => {
    expect(stepValue(300, { min: 220, max: 600, step: 8 }, 1)).toBe(308);
    expect(stepValue(300, { min: 220, max: 600, step: 8 }, -2)).toBe(284);
    // 600 isn't a whole step from 220, so a step down lands on the step below it.
    expect(stepValue(900, { min: 220, max: 600, step: 8 }, -1)).toBe(596);
    expect(stepValue(5, { min: 0, max: 10 }, 1)).toBe(6);
  });
});

describe("the splitter's direction", () => {
  const vertical = { orientation: "vertical", direction: "ltr", primary: "start" } as const;

  it("grows the primary pane when the separator moves away from it", () => {
    expect(splitterDelta(vertical, 10, 3)).toBe(10);
    expect(splitterDelta({ ...vertical, primary: "end" }, 10, 3)).toBe(-10);
    expect(splitterDelta({ ...vertical, direction: "rtl" }, 10, 3)).toBe(-10);
    expect(splitterDelta({ ...vertical, direction: "rtl", primary: "end" }, 10, 3)).toBe(10);
    const horizontal = { ...vertical, orientation: "horizontal" } as const;
    expect(splitterDelta(horizontal, 10, 3)).toBe(3);
    expect(splitterDelta({ ...horizontal, primary: "end" }, 10, 3)).toBe(-3);
  });

  it.each([
    ["vertical", "ltr", "start", "ArrowRight", { type: "step", steps: 1 }],
    ["vertical", "ltr", "start", "ArrowLeft", { type: "step", steps: -1 }],
    ["vertical", "ltr", "end", "ArrowRight", { type: "step", steps: -1 }],
    ["vertical", "rtl", "start", "ArrowRight", { type: "step", steps: -1 }],
    ["vertical", "rtl", "end", "ArrowRight", { type: "step", steps: 1 }],
    ["vertical", "ltr", "start", "ArrowDown", { type: "none" }],
    ["horizontal", "ltr", "end", "ArrowUp", { type: "step", steps: 1 }],
    ["horizontal", "ltr", "end", "ArrowDown", { type: "step", steps: -1 }],
    ["horizontal", "rtl", "start", "ArrowDown", { type: "step", steps: 1 }],
    ["horizontal", "ltr", "start", "ArrowRight", { type: "none" }],
    ["vertical", "ltr", "end", "Home", { type: "bound", bound: "min" }],
    ["horizontal", "ltr", "end", "End", { type: "bound", bound: "max" }],
    ["vertical", "ltr", "start", "Enter", { type: "none" }],
  ] as const)("%s, %s, primary %s: %s", (orientation, direction, primary, key, action) => {
    expect(splitterKeyAction({ orientation, direction, primary }, { key })).toEqual(action);
  });

  it("leaves keys with Alt, Control or Meta alone", () => {
    for (const modifier of ["altKey", "ctrlKey", "metaKey"]) {
      expect(splitterKeyAction(vertical, { key: "ArrowRight", [modifier]: true })).toEqual({
        type: "none",
      });
    }
  });
});
