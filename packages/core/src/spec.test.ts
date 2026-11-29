import { describe, expect, it } from "vitest";
import {
  defineContract,
  event,
  prop,
  requireOneOf,
  type SpecRegistry,
  slot,
  toSpecSchema,
  validateSpec,
} from "./index.ts";

const chip = defineContract({
  id: "test.chip",
  name: "chip",
  version: "1.0.0",
  props: {
    tone: prop.enum(["neutral", "accent"], { default: "neutral" }),
    label: prop.text({ maxLength: 20 }),
    selected: prop.boolean(),
  },
  slots: { icon: slot.icon() },
  events: { press: event() },
  semantics: { role: "button" },
  constraints: [requireOneOf(["label", "icon"])],
});

const registry: SpecRegistry = {
  components: [chip],
  hasIcon: (id) => ["play", "check"].includes(id),
  hasAction: (name) => name === "filter.apply",
};

const validNode = {
  component: "test.chip",
  props: { tone: "accent", label: "Open" },
  slots: { icon: { type: "icon", id: "check" } },
  events: { press: { action: "filter.apply" } },
};

function codes(input: unknown) {
  return validateSpec(input, registry).issues.map(({ code, path }) => `${code} ${path}`);
}

describe("validateSpec", () => {
  it("accepts a valid node and returns only checked values", () => {
    const result = validateSpec(validNode, registry);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toEqual([
      {
        component: "test.chip",
        contract: chip,
        props: { tone: "accent", label: "Open" },
        state: {},
        slots: { icon: { type: "icon", id: "check" } },
        events: { press: { action: "filter.apply" } },
      },
    ]);
  });

  it("takes ids, and short names only as aliases of Engine components", () => {
    const engineChip = { ...chip, id: "engine.chip" };
    const both: SpecRegistry = { ...registry, components: [chip, engineChip] };
    const result = validateSpec(
      [
        { ...validNode, component: "chip" },
        { ...validNode, component: "engine.chip" },
      ],
      both,
    );
    expect(result.ok && result.value.map((node) => node.component)).toEqual([
      "engine.chip",
      "engine.chip",
    ]);
    expect(codes({ ...validNode, component: "chip" })).toEqual(["unknown_component component"]);
  });

  it("rejects unknown components, keys, props, slots and events", () => {
    expect(codes({ component: "dialog" })).toEqual(["unknown_component component"]);
    expect(codes({ ...validNode, children: [] })).toEqual(["unknown_prop children"]);
    expect(codes({ ...validNode, props: { label: "Open", onClick: "x" } })).toEqual([
      "unknown_prop props.onClick",
    ]);
    expect(codes({ ...validNode, slots: { badge: { type: "icon", id: "play" } } })).toEqual([
      "unknown_slot slots.badge",
    ]);
    expect(codes({ ...validNode, events: { hover: { action: "filter.apply" } } })).toEqual([
      "unknown_event events.hover",
    ]);
  });

  it("rejects slots passed as props", () => {
    expect(
      codes({ component: "test.chip", props: { label: "x", icon: { type: "icon", id: "play" } } }),
    ).toEqual(["unknown_prop props.icon"]);
  });

  it("rejects icons and actions the host didn't approve", () => {
    expect(codes({ ...validNode, slots: { icon: { type: "icon", id: "skull" } } })).toEqual([
      "unknown_icon slots.icon.id",
    ]);
    expect(codes({ ...validNode, events: { press: { action: "account.delete" } } })).toEqual([
      "unknown_action events.press.action",
    ]);
    expect(
      codes({ ...validNode, events: { press: { action: "filter.apply", run: "x" } } }),
    ).toEqual(["invalid_type events.press"]);
  });

  it("rejects invalid values and violated constraints with spec paths", () => {
    expect(codes({ component: "test.chip", props: { tone: "loud", label: 3 } })).toEqual([
      "invalid_enum props.tone",
      "invalid_type props.label",
      "constraint ",
    ]);
    expect(
      codes([validNode, { component: "test.chip", slots: { icon: { type: "svg" } } }]),
    ).toEqual(["invalid_icon 1.slots.icon", "constraint 1"]);
  });

  it("rejects non-objects, prototype keys and oversized specs without throwing", () => {
    expect(codes("<button>")).toEqual(["not_object "]);
    expect(codes(null)).toEqual(["not_object "]);
    expect(
      codes(JSON.parse('{"component":"test.chip","props":{"label":"x","__proto__":{"a":1}}}')),
    ).toEqual(["unknown_prop props.__proto__"]);
    expect(codes(Array.from({ length: 501 }, () => validNode))).toEqual(["out_of_range "]);
  });
});

describe("toSpecSchema", () => {
  it("restricts components, icons and actions to the registry", () => {
    expect(
      toSpecSchema({ components: [chip], icons: ["check", "play"], actions: ["filter.apply"] }),
    ).toMatchSnapshot();
  });
});
