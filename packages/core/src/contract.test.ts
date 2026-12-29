import { describe, expect, expectTypeOf, it } from "vitest";
import { isIconRef } from "./icon.ts";
import {
  applyDefaults,
  defineContract,
  event,
  type IconRef,
  type InferProps,
  icon,
  prop,
  requireOneOf,
  requires,
  resolveIconRef,
  slot,
  toJSONSchema,
  validateContract,
  validateProps,
} from "./index.ts";

const contract = defineContract({
  id: "test.chip",
  name: "chip",
  version: "1.0.0",
  props: {
    tone: prop.enum(["neutral", "accent"], { default: "neutral" }),
    label: prop.text({ maxLength: 10 }),
    accessibleLabel: prop.text(),
    count: prop.number({ min: 0, integer: true }),
    selected: prop.boolean({ default: false }),
    kind: prop.enum(["a", "b"], { required: true }),
  },
  slots: { icon: slot.icon() },
  events: { press: event({ description: "Activated." }) },
  semantics: { role: "button", nativeElement: "button" },
  constraints: [requireOneOf(["label", "accessibleLabel"])],
});

describe("InferProps", () => {
  it("derives prop and slot types from the contract", () => {
    type Props = InferProps<typeof contract>;
    expectTypeOf<Props["tone"]>().toEqualTypeOf<"neutral" | "accent" | undefined>();
    expectTypeOf<Props["kind"]>().toEqualTypeOf<"a" | "b">();
    expectTypeOf<Props["count"]>().toEqualTypeOf<number | undefined>();
    expectTypeOf<Props["icon"]>().toEqualTypeOf<IconRef | undefined>();
  });
});

describe("validateContract", () => {
  it("accepts a well-formed contract", () => {
    expect(validateContract(contract)).toEqual([]);
  });

  it("reports malformed definitions", () => {
    const issues = validateContract({
      id: "Chip",
      name: "Chip",
      version: "1",
      props: { tone: prop.enum(["a"], { default: "a" }), Bad: prop.boolean() },
      slots: { tone: slot.icon() },
      semantics: { role: "button" },
      constraints: [requireOneOf(["missing"]), requires("tone", "missing")],
    });
    expect(issues.map((issue) => issue.path)).toEqual([
      "id",
      "name",
      "version",
      "props.Bad",
      "slots.tone",
      "constraints.0",
      "constraints.1",
    ]);
  });

  it("requires the name to be the id in camelCase", () => {
    const named = (id: string, name: string) =>
      validateContract({ ...contract, id, name }).map(({ path, message }) => `${path}: ${message}`);
    expect(named("test.data-grid", "dataGrid")).toEqual([]);
    expect(named("test.data-grid", "grid")).toEqual([
      'name: "grid" must be "dataGrid", the id "test.data-grid" in camelCase.',
    ]);
  });
});

describe("validateProps", () => {
  const valid = { kind: "a", label: "Hi", icon: icon("play") };

  it("accepts valid props and copies only declared keys", () => {
    const result = validateProps(contract, valid);
    expect(result).toEqual({ ok: true, value: valid, issues: [] });
    if (result.ok) expect(result.value).not.toBe(valid);
  });

  it.each([
    [{ ...valid, tone: "loud" }, "invalid_enum", "tone"],
    [{ ...valid, selected: "yes" }, "invalid_type", "selected"],
    [{ ...valid, label: "much too long label" }, "too_long", "label"],
    [{ ...valid, count: -1 }, "out_of_range", "count"],
    [{ ...valid, count: 1.5 }, "invalid_type", "count"],
    [{ ...valid, count: Number.NaN }, "invalid_type", "count"],
    [{ ...valid, onClick: "alert(1)" }, "unknown_prop", "onClick"],
    [{ ...valid, icon: "play" }, "invalid_icon", "icon"],
    [{ ...valid, icon: { type: "icon", id: "Play" } }, "invalid_icon", "icon"],
    [{ ...valid, icon: { type: "icon", id: "play", svg: "<svg/>" } }, "invalid_icon", "icon"],
    [{ label: "Hi" }, "missing_required", "kind"],
    [{ kind: "a", label: "  " }, "constraint", ""],
  ])("rejects %j with %s", (input, code, path) => {
    const result = validateProps(contract, input);
    expect(result.ok).toBe(false);
    expect(result.issues).toContainEqual(expect.objectContaining({ code, path }));
  });

  it("rejects non-objects and prototype keys without throwing", () => {
    for (const input of [null, "button", 42, [valid]]) {
      expect(validateProps(contract, input).issues[0]?.code).toBe("not_object");
    }
    const polluted = JSON.parse('{"kind":"a","label":"Hi","__proto__":{"admin":true}}');
    expect(validateProps(contract, polluted).issues[0]?.code).toBe("unknown_prop");
  });

  it("prefixes issue paths", () => {
    const result = validateProps(contract, { kind: "z", label: "Hi" }, { path: "props" });
    expect(result.issues[0]?.path).toBe("props.kind");
  });
});

describe("applyDefaults", () => {
  it("fills unset props with their defaults", () => {
    expect(applyDefaults(contract, { kind: "a" as const })).toEqual({
      kind: "a",
      tone: "neutral",
      selected: false,
    });
  });
});

describe("icon references", () => {
  it("resolves missing style and weight to the defaults", () => {
    expect(resolveIconRef(icon("play"), { variant: "line", weight: "regular" })).toEqual({
      type: "icon",
      id: "play",
      variant: "line",
      weight: "regular",
    });
    expect(
      resolveIconRef(icon("play", { weight: "bold" }), { variant: "line", weight: "regular" })
        .weight,
    ).toBe("bold");
  });

  it("recognizes valid references only", () => {
    expect(isIconRef(icon("chevron-down"))).toBe(true);
    expect(isIconRef({ type: "icon", id: "chevron--down" })).toBe(false);
    expect(isIconRef({ id: "play" })).toBe(false);
  });
});

describe("requires", () => {
  const tag = defineContract({
    id: "test.tag",
    name: "tag",
    version: "1.0.0",
    props: { label: prop.text(), detail: prop.text() },
    slots: { iconEnd: slot.icon() },
    semantics: { role: "generic" },
    constraints: [requires("iconEnd", "label"), requires("detail", "label", "Label the detail.")],
  });
  const problems = (input: object) =>
    validateProps(tag, input).issues.map(({ code, path, message }) => ({ code, path, message }));

  it("reports a present prop or slot whose required one is missing or blank", () => {
    expect(problems({})).toEqual([]);
    expect(problems({ label: "New", detail: "Today", iconEnd: icon("play") })).toEqual([]);
    expect(problems({ label: " ", iconEnd: icon("play") })).toEqual([
      { code: "constraint", path: "iconEnd", message: '"iconEnd" needs "label" as well.' },
    ]);
    expect(problems({ detail: "Today" })).toEqual([
      { code: "constraint", path: "detail", message: "Label the detail." },
    ]);
    expect(problems({ detail: " " })).toEqual([]);
  });

  it("is dependentRequired in the JSON Schema", () => {
    expect(toJSONSchema(tag).dependentRequired).toEqual({ iconEnd: ["label"], detail: ["label"] });
  });
});

describe("toJSONSchema", () => {
  it("describes props, slots and constraints", () => {
    expect(toJSONSchema(contract)).toMatchSnapshot();
  });
});
