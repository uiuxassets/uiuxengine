import { describe, expect, it } from "vitest";
import {
  type ComponentContract,
  type DesignDefinition,
  defineContract,
  defineDesign,
  itemProps,
  ownerProps,
  prop,
  type Rule,
  slot,
  specRegistry,
  state,
  toJSONSchema,
  validateContract,
  validateDesign,
  validateSpec,
} from "./index.ts";

const sizes = ["sm", "md"] as const;

const item = (size: ReturnType<typeof prop.enum> = ownerSize()): ComponentContract =>
  defineContract({
    id: "test.item",
    name: "item",
    version: "1.0.0",
    props: { label: prop.text({ required: true }), size },
    state: { chosen: state.boolean({ description: "Set by the group." }) },
    semantics: { role: "generic" },
  });

const ownerSize = (values: readonly [string, ...string[]] = sizes) =>
  prop.enum(values, { default: "md", setBy: "owner" });

const itemDesign = (rules: readonly Rule[] = []): DesignDefinition =>
  defineDesign({
    component: "test.item",
    axes: ["size"],
    states: { chosen: { kind: "state", state: "chosen" } },
    root: {
      id: "root",
      kind: "frame",
      layout: { direction: "horizontal", padding: { x: 8 } },
      children: [],
    },
    rules: [
      {
        id: "small",
        when: { props: { size: "sm" } },
        set: { root: { layout: { padding: { x: 4 } } } },
      },
      ...rules,
    ],
  });

const group = (accepts: readonly string[] | "any" = ["test.item"]): ComponentContract =>
  defineContract({
    id: "test.group",
    name: "group",
    version: "1.0.0",
    props: { size: prop.enum(sizes, { default: "md" }), name: prop.text() },
    slots: { items: slot.content({ accepts, multiple: true }) },
    semantics: { role: "group" },
  });

const groupDesign = (
  props: Readonly<Record<string, string>> | undefined,
  placeholderProps: Record<string, unknown> = { label: "One" },
  indicator = false,
): DesignDefinition =>
  defineDesign({
    component: "test.group",
    axes: ["size"],
    states: {},
    root: {
      id: "root",
      kind: "frame",
      layout: { direction: "horizontal" },
      children: [
        {
          id: "items",
          kind: "slot",
          source: { slot: "items" },
          layout: { direction: "horizontal" },
          ...(props ? { itemProps: props } : {}),
          ...(indicator ? { indicator: { state: "chosen", part: "root" } } : {}),
          placeholder: [{ component: "test.item", props: placeholderProps }],
        },
      ],
    },
    rules: [],
  });

const problems = (
  design: DesignDefinition,
  { contract = group(), child = item(), childDesign = itemDesign() } = {},
) =>
  validateDesign(design, contract, {
    component: (id) => (id === "test.item" ? child : undefined),
    design: (id) => (id === "test.item" ? childDesign : undefined),
    tokenType: () => "color",
  }).map(({ path, message }) => `${path}: ${message}`);

describe("a prop the owner sets", () => {
  it("is set for every item of the slot, over what an item says", () => {
    const slotNode = { itemProps: { size: "size" } };
    const one = { component: "test.item", props: { label: "One", size: "md" } };
    expect(itemProps(slotNode, one, { size: "sm" })).toEqual({ label: "One", size: "sm" });
    expect(itemProps(slotNode, one, {})).toEqual({ label: "One", size: "md" });
    expect(itemProps({}, one, { size: "sm" })).toEqual({ label: "One", size: "md" });
    expect(ownerProps(item())).toEqual(["size"]);
  });

  it("needs a default", () => {
    const messages = validateContract(item(prop.enum(sizes, { setBy: "owner" })));
    expect(messages.map(({ message }) => message)).toContain(
      "A prop its owner sets needs a default.",
    );
    expect(validateContract(item())).toEqual([]);
  });

  it("is checked against the owner's prop and every item the slot accepts", () => {
    expect(problems(groupDesign({ size: "size" }))).toEqual([]);
    expect(problems(groupDesign(undefined))).toEqual([
      `nodes.items.itemProps: test.item's "size" is set by its owner, so the slot sets it.`,
    ]);
    expect(problems(groupDesign({ size: "name" }))).toContain(
      'nodes.items.itemProps.size: "name" must be an enum or a boolean prop.',
    );
    expect(
      problems(groupDesign({ size: "size" }), { child: item(prop.enum(sizes, { default: "md" })) }),
    ).toEqual([`nodes.items.itemProps.size: "size" must be a prop that test.item's owner sets.`]);
    expect(
      problems(groupDesign({ size: "size" }), { child: item(ownerSize(["md", "lg"])) }),
    ).toContain(
      `nodes.items.itemProps.size: test.item's "size" doesn't have every value of "size".`,
    );
    expect(problems(groupDesign({ size: "size" }), { contract: group("any") })).toContain(
      "nodes.items.itemProps: A slot that sets props of its items names the components it accepts.",
    );
  });

  describe("when it is a boolean", () => {
    const flag = (values: Parameters<typeof prop.boolean>[0]): ComponentContract => ({
      ...item(),
      props: {
        label: prop.text({ required: true }),
        size: ownerSize(),
        bare: prop.boolean(values),
      },
    });
    const owner: ComponentContract = {
      ...group(["test.item", "test.other"]),
      props: { size: prop.enum(sizes, { default: "md" }), bare: prop.boolean({ default: false }) },
    };
    const other: ComponentContract = { ...item(), id: "test.other" };
    const check = (props: Record<string, string>, child: ComponentContract) =>
      validateDesign(groupDesign(props), owner, {
        component: (id) => ({ "test.item": child, "test.other": other })[id],
        design: (id) => (id.startsWith("test.") ? { ...itemDesign(), component: id } : undefined),
        tokenType: () => "color",
      }).map(({ path, message }) => `${path}: ${message}`);

    it("may be one of some of the items only, and is off where the slot doesn't set it", () => {
      const child = flag({ default: false, setBy: "owner" });
      expect(ownerProps(child)).toEqual(["size", "bare"]);
      expect(check({ size: "size", bare: "bare" }, child)).toEqual([]);
      expect(check({ size: "size" }, child)).toEqual([]);
    });

    it("is one the owner sets, on at least one of the items", () => {
      expect(check({ size: "size", bare: "bare" }, flag({ default: false }))).toContain(
        `nodes.items.itemProps.bare: "bare" must be a prop that test.item's owner sets.`,
      );
      expect(check({ size: "size", bare: "bare" }, item())).toContain(
        'nodes.items.itemProps.bare: No item of the slot has a "bare" that its owner sets.',
      );
    });

    it("is off by default", () => {
      const messages = (child: ComponentContract) =>
        validateContract(child).map(({ message }) => message);
      expect(messages(flag({ default: false, setBy: "owner" }))).toEqual([]);
      expect(messages(flag({ default: true, setBy: "owner" }))).toHaveLength(1);
      expect(messages(flag({ setBy: "owner" }))).toHaveLength(1);
    });
  });

  it("can't be set on a placeholder item", () => {
    const found = problems(groupDesign({ size: "size" }, { label: "One", size: "sm" }));
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('"size" is set by the component that holds the item.');
  });

  it("leaves an indicator one look for every item", () => {
    const moving = groupDesign({ size: "size" }, { label: "One" }, true);
    expect(problems(moving)).toEqual([]);
    const childDesign = itemDesign([
      {
        id: "small-round",
        when: { props: { size: "sm" } },
        set: { root: { style: { radius: { token: "radius.control" } } } },
      },
    ]);
    expect(problems(moving, { childDesign })).toEqual([
      'nodes.items.indicator: Rule "small-round" of test.item gives radius by a prop.',
    ]);
  });

  it("is in no schema, and a spec that sets it is rejected", () => {
    expect(Object.keys(toJSONSchema(item()).properties as object)).toEqual(["label"]);
    const registry = specRegistry({ components: [group(), item()], icons: [], actions: {} });
    const spec = (props: Record<string, unknown>) => ({
      component: "test.group",
      props: { size: "sm" },
      slots: { items: [{ component: "test.item", props }] },
    });
    expect(validateSpec(spec({ label: "One" }), registry).ok).toBe(true);
    const result = validateSpec(spec({ label: "One", size: "sm" }), registry);
    expect(result.issues).toEqual([
      {
        code: "unknown_prop",
        path: "slots.items.0.props.size",
        message: '"size" is set by the component that holds it. Set it there.',
      },
    ]);
  });
});
