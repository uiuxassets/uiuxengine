import { collections } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { emitCSS } from "./css.ts";
import {
  ariaAttributes,
  type ComponentContract,
  createManifest,
  type DesignDefinition,
  type DesignNode,
  defineContract,
  defineDesign,
  event,
  icon,
  instanceProps,
  type JsonSchema,
  partAriaAttributes,
  previewCases,
  prop,
  requireOneOf,
  requires,
  type SpecRegistry,
  slot,
  slotAriaAttributes,
  specRegistry,
  state,
  toSpecSchema,
  validateContract,
  validateDesign,
  validateProps,
  validateSpec,
} from "./index.ts";

const button = defineContract({
  id: "test.button",
  name: "button",
  version: "1.0.0",
  props: {
    label: prop.text({ required: true }),
    tone: prop.enum(["plain", "brand", "danger"], { default: "plain" }),
  },
  semantics: { role: "button", nativeElement: "button" },
});

const item = defineContract({
  id: "test.item",
  name: "item",
  version: "1.0.0",
  props: { label: prop.text({ required: true }) },
  semantics: { role: "option" },
});

const card = defineContract({
  id: "test.card",
  name: "card",
  version: "1.0.0",
  props: {
    title: prop.text({ required: true }),
    action: prop.text(),
    tone: prop.enum(["plain", "brand"], { default: "plain" }),
    loud: prop.enum(["plain", "shout"], { default: "plain" }),
  },
  slots: {
    icon: slot.icon(),
    items: slot.content({ accepts: ["test.item"], multiple: true, required: true }),
    extra: slot.content({ accepts: ["test.button"] }),
  },
  semantics: { role: "listbox", label: "title" },
});

const box = defineContract({
  id: "test.box",
  name: "box",
  version: "1.0.0",
  props: {},
  slots: { inner: slot.content({ accepts: ["test.box"] }) },
  semantics: { role: "generic" },
});

function frame(id: string, children: DesignNode[]): DesignDefinition {
  return defineDesign({
    component: id,
    axes: [],
    states: {},
    root: {
      id: "root",
      kind: "frame",
      layout: { direction: "vertical" },
      style: { foreground: { token: "color.fg.default" } },
      children,
    },
    rules: [],
  });
}

const leaf = (id: string, prop = "label") =>
  frame(id, [{ id: "label", kind: "text", content: { prop }, placeholder: "Text", style: {} }]);

const contracts = new Map<string, ComponentContract>(
  [button, item, card, box].map((contract) => [contract.id, contract]),
);

function messages(children: DesignNode[]): string[] {
  return validateDesign(frame("test.card", children), card, {
    component: (id) => contracts.get(id),
  }).map(({ path, message }) => `${path}: ${message}`);
}

const items: DesignNode = {
  id: "items",
  kind: "slot",
  source: { slot: "items" },
  layout: { direction: "vertical" },
  placeholder: [{ component: "test.item", props: { label: "One" } }],
};

function action(props: Record<string, unknown>, layout?: Record<string, unknown>): DesignNode {
  return {
    id: "action",
    kind: "instance",
    component: "test.button",
    props,
    ...(layout ? { layout } : {}),
  } as DesignNode;
}

describe("owned instances", () => {
  it("accept literals and bindings the child's contract allows", () => {
    expect(messages([items, action({ label: { prop: "title" }, tone: { prop: "tone" } })])).toEqual(
      [],
    );
  });

  it("resolve their props from the parent's", () => {
    const node = action({ label: { prop: "action", placeholder: "Open" }, tone: "brand" });
    if (node.kind !== "instance") throw new Error("Expected an instance");
    expect(instanceProps(node, { action: "Save" })).toEqual({ label: "Save", tone: "brand" });
    expect(instanceProps(node, {})).toEqual({ tone: "brand" });
    expect(instanceProps(node, {}, { placeholders: true })).toEqual({
      label: "Open",
      tone: "brand",
    });
  });

  it("report what the child's contract rejects", () => {
    expect(
      messages([
        items,
        action({ label: { prop: "tone" } }),
        { ...action({ label: { prop: "missing" } }), id: "b" } as DesignNode,
        { ...action({ label: "Go", tone: { prop: "loud" } }), id: "c" } as DesignNode,
        { ...action({ tone: "brand" }), id: "d" } as DesignNode,
        { ...action({ label: "Go", tone: "shout" }), id: "e" } as DesignNode,
        { ...action({ label: "Go" }, { gap: 4 }), id: "f" } as DesignNode,
      ]),
    ).toMatchSnapshot();
  });

  it("report a required child prop bound to an optional parent prop", () => {
    expect(messages([items, action({ label: { prop: "action" } })])).toHaveLength(1);
    expect(
      messages([items, action({ label: { prop: "action" } }), { ...items, id: "more" }]),
    ).toHaveLength(1);
  });

  it("bind an icon slot only to the owner's icon slot", () => {
    const iconButton = defineContract({
      id: "test.icon-button",
      name: "icon-button",
      version: "1.0.0",
      props: { label: prop.text({ required: true }) },
      slots: { icon: slot.icon() },
      semantics: { role: "button", nativeElement: "button" },
    });
    const lookup = new Map([...contracts, [iconButton.id, iconButton]]);
    const check = (bound: string) =>
      validateDesign(
        frame("test.card", [
          items,
          {
            id: "action",
            kind: "instance",
            component: "test.icon-button",
            props: { label: "Open", icon: { prop: bound } },
          },
        ]),
        card,
        { component: (id) => lookup.get(id) },
      ).map(({ message }) => message);
    expect(check("icon")).toEqual([]);
    expect(check("title")).toEqual([
      'The instance binds icon slot "icon" to "title", not an icon slot.',
    ]);
    const node = {
      id: "action",
      kind: "instance",
      component: "test.icon-button",
      props: { label: "Open", icon: { prop: "icon" } },
    } as const;
    expect(instanceProps(node, { icon: "plus" })).toEqual({ label: "Open", icon: "plus" });
  });

  it("report a prop whose required one the instance doesn't set or bind", () => {
    const iconButton = defineContract({
      id: "test.icon-button",
      name: "iconButton",
      version: "1.0.0",
      props: { label: prop.text(), name: prop.text() },
      slots: { icon: slot.icon(), iconEnd: slot.icon() },
      semantics: { role: "button", nativeElement: "button" },
      constraints: [requireOneOf(["label", "icon"]), requires("iconEnd", "label")],
    });
    const lookup = new Map([...contracts, [iconButton.id, iconButton]]);
    const check = (props: Record<string, unknown>) =>
      validateDesign(
        frame("test.card", [
          items,
          { id: "action", kind: "instance", component: "test.icon-button", props } as DesignNode,
        ]),
        card,
        { component: (id) => lookup.get(id) },
      ).map(({ message }) => message);
    const missing = ['iconEnd: "iconEnd" needs "label" as well.'];
    const end = icon("play");
    expect(check({ label: "Open", iconEnd: end })).toEqual([]);
    expect(check({ label: { prop: "title" }, iconEnd: end })).toEqual([]);
    expect(check({ label: "Open", iconEnd: { prop: "icon" } })).toEqual([]);
    expect(check({ icon: end, iconEnd: end })).toEqual(missing);
    expect(check({ icon: { prop: "icon" }, iconEnd: end })).toEqual(missing);
    expect(check({ icon: end, iconEnd: { prop: "icon" } })).toEqual(missing);
  });

  it("keep their own role and name when their owner adds semantics", () => {
    const opener = (trigger: { role: string; nativeElement?: string; label?: string }) =>
      defineContract({
        id: "test.opener",
        name: "opener",
        version: "1.0.0",
        props: { label: prop.text({ required: true }) },
        state: { open: state.boolean({ event: "openChange" }) },
        events: { openChange: event({ payload: { open: prop.boolean() } }) },
        semantics: {
          role: "generic",
          parts: {
            trigger: { controls: "list", states: { open: "aria-expanded" }, ...trigger },
            list: { role: "menu", label: "label" },
          },
        },
      });
    const design = (contract: ComponentContract) =>
      validateDesign(
        defineDesign({
          component: "test.opener",
          axes: [],
          states: {},
          root: {
            id: "root",
            kind: "frame",
            layout: { direction: "vertical" },
            style: {},
            children: [
              {
                id: "trigger",
                kind: "instance",
                component: "test.button",
                props: { label: { prop: "label" } },
              },
              {
                id: "list",
                kind: "frame",
                layout: { direction: "vertical" },
                style: {},
                children: [],
              },
            ],
          },
          rules: [],
        }),
        contract,
        { component: (id) => contracts.get(id) },
      ).map(({ path, message }) => `${path}: ${message}`);
    const owned = opener({ role: "button", nativeElement: "button" });
    expect(validateContract(owned)).toEqual([]);
    expect(design(owned)).toEqual([]);
    expect(
      partAriaAttributes(owned, "trigger", {
        props: { label: "Actions" },
        state: { open: false },
        id: (part) => `p-${part}`,
      }),
    ).toEqual({ "aria-expanded": "false", "aria-controls": "p-list", "aria-haspopup": "menu" });
    expect(design(opener({ role: "menuitem", nativeElement: "button", label: "label" }))).toEqual([
      'semantics.parts.trigger: "trigger" is a button, so its role is "button" on a <button>.',
      'semantics.parts.trigger: "trigger" is a button, which names itself.',
    ]);
    expect(design(opener({ role: "button" }))).toEqual([
      'semantics.parts.trigger: "trigger" is a button, so its role is "button" on a <button>.',
    ]);
  });

  it("report unknown components and a component that contains itself", () => {
    expect(
      messages([
        items,
        { id: "x", kind: "instance", component: "test.nope", props: {} },
        { id: "y", kind: "instance", component: "test.card", props: {} },
      ]),
    ).toMatchSnapshot();
  });
});

describe("slot items an owner labels", () => {
  const textbox = (labelable?: string) =>
    defineContract({
      id: "test.textbox",
      name: "textbox",
      version: "1.0.0",
      props: { accessibleLabel: prop.text() },
      semantics: {
        role: "generic",
        parts: { input: { role: "textbox", nativeElement: "input", label: "accessibleLabel" } },
        ...(labelable === undefined ? {} : { labelable }),
      },
    });
  const field = (semantics: Record<string, unknown> = {}, multiple = false) =>
    defineContract({
      id: "test.field",
      name: "field",
      version: "1.0.0",
      props: { label: prop.text({ required: true }), invalid: prop.boolean() },
      slots: { control: slot.content({ accepts: ["test.textbox"], required: true, multiple }) },
      semantics: {
        role: "generic",
        parts: { label: { role: "generic", nativeElement: "label" } },
        slots: {
          control: {
            labelledBy: "label",
            describedBy: ["help", "error"],
            states: { invalid: "aria-invalid" },
            ...semantics,
          },
        },
      },
    });
  const fieldDesign = (children: string[]) =>
    defineDesign({
      component: "test.field",
      axes: [],
      states: {},
      root: {
        id: "root",
        kind: "frame",
        layout: { direction: "vertical" },
        style: { foreground: { token: "color.fg.default" } },
        children: [
          ...children.map((id) => ({
            id,
            kind: "text" as const,
            content: { prop: "label" },
            placeholder: id,
            style: {},
          })),
          {
            id: "control",
            kind: "slot",
            source: { slot: "control" },
            layout: { direction: "vertical" },
          },
        ],
      },
      rules: [],
    });
  const check = (contract: ComponentContract, item: ComponentContract, children: string[]) =>
    validateDesign(fieldDesign(children), contract, {
      component: (id) => (id === item.id ? item : undefined),
    }).map(({ path, message }) => `${path}: ${message}`);

  it("relate the owner's parts to the slot's item", () => {
    expect(validateContract(field())).toEqual([]);
    expect(validateContract(textbox("input"))).toEqual([]);
    expect(check(field(), textbox("input"), ["label", "help", "error"])).toEqual([]);
  });

  it("are allowed only on a slot of one item whose components say what a label names", () => {
    expect(
      validateContract(field({ states: { label: "aria-invalid" } }, true)).map(
        ({ path, message }) => `${path}: ${message}`,
      ),
    ).toEqual([
      'semantics.slots.control: "control" must be a content slot that takes one item.',
      'semantics.slots.control.states.label: "label" must be a boolean prop.',
    ]);
    expect(validateContract(textbox("nope")).map(({ message }) => message)).toEqual([
      '"nope" must be a semantic part or "root".',
    ]);
    expect(check(field(), textbox(), ["label"])).toEqual([
      'semantics.slots.control: "help" isn\'t a part.',
      'semantics.slots.control: "error" isn\'t a part.',
      'semantics.slots.control: "control" takes test.textbox, which declares no labelable element.',
    ]);
  });

  it("are named by a native label, described by what's shown and marked by the owner", () => {
    const context = (props: Record<string, unknown>, shown: string[]) => ({
      props,
      id: (part: string) => `f-${part}`,
      shown: (part: string) => shown.includes(part),
    });
    expect(
      slotAriaAttributes(field(), "control", textbox("input"), context({}, ["label"])),
    ).toEqual({ item: {}, labelFor: true });
    expect(
      slotAriaAttributes(
        field(),
        "control",
        textbox("input"),
        context({ invalid: true }, ["label", "help", "error"]),
      ),
    ).toEqual({
      item: { "aria-describedby": "f-help f-error", "aria-invalid": "true" },
      labelFor: true,
    });
    expect(
      slotAriaAttributes(field(), "control", textbox("root"), context({}, ["label", "help"])),
    ).toEqual({
      item: { "aria-labelledby": "f-label", "aria-describedby": "f-help" },
      labelFor: false,
    });
  });

  it("don't need their own label in a spec", () => {
    const registry = specRegistry({
      components: [field(), textbox("input")],
      icons: () => true,
      actions: {},
    });
    const control = { component: "test.textbox" };
    expect(
      validateSpec(
        { component: "test.field", props: { label: "Email" }, slots: { control } },
        registry,
      ).ok,
    ).toBe(true);
    expect(validateSpec(control, registry).issues.map(({ message }) => message)).toEqual([
      'Required in a spec: a spec can\'t point at a label, so "accessibleLabel" names the component.',
    ]);
    const schema = toSpecSchema({ components: registry.components });
    const fieldSchema = (schema.$defs as { node: { oneOf: JsonSchema[] } }).node.oneOf[0];
    const item = (fieldSchema as { properties: { slots: { properties: { control: JsonSchema } } } })
      .properties.slots.properties.control as { oneOf: { properties: { props: JsonSchema } }[] };
    expect(item.oneOf[0]?.properties.props).not.toHaveProperty("required");
  });
});

describe("slot nodes", () => {
  it("name a content slot and take accepted placeholders with valid props", () => {
    expect(
      messages([
        { ...items, source: { slot: "icon" } },
        { id: "icon", kind: "icon", source: { slot: "items" }, style: {} },
        {
          ...items,
          id: "extra",
          source: { slot: "extra" },
          placeholder: [
            { component: "test.button", props: { label: "A" } },
            { component: "test.button", props: { label: "B" } },
          ],
        },
        {
          ...items,
          id: "wrong",
          placeholder: [
            { component: "test.button", props: { label: "A" } },
            { component: "test.item" },
          ],
        },
      ]),
    ).toMatchSnapshot();
  });
});

describe("content slot values", () => {
  it("take at most one item in a single slot and at least one in a required slot", () => {
    const issues = (value: Record<string, unknown>) =>
      validateProps(card, { title: "T", items: [{ component: "test.item" }], ...value }).issues.map(
        ({ code, path }) => `${code} ${path}`,
      );
    expect(issues({})).toEqual([]);
    expect(issues({ extra: [{ component: "test.button" }, { component: "test.button" }] })).toEqual(
      ["out_of_range extra"],
    );
    expect(issues({ extra: [{ component: "test.button" }] })).toEqual([]);
    expect(issues({ items: [] })).toEqual(["missing_required items"]);
  });
});

describe("manifests with composition", () => {
  const input = (components: { contract: ComponentContract; design: DesignDefinition }[]) => ({
    engineVersion: "1.0.0",
    collections,
    iconDefaults: { variant: "line", weight: "regular" },
    components,
  });
  const cardDesign = frame("test.card", [
    { id: "title", kind: "text", content: { prop: "title" }, placeholder: "Title", style: {} },
    items,
    action({ label: { prop: "title" } }),
  ]);

  it("list components after the components they contain", () => {
    const manifest = createManifest(
      input([
        { contract: card, design: cardDesign },
        { contract: button, design: leaf("test.button") },
        { contract: item, design: leaf("test.item") },
      ]),
    );
    expect(manifest.components.map((component) => component.id)).toEqual([
      "test.item",
      "test.button",
      "test.card",
    ]);
  });

  it("reject components that contain each other", () => {
    const a = defineContract({ ...box, id: "test.a", name: "a" });
    const b = defineContract({ ...box, id: "test.b", name: "b" });
    const holds = (id: string, other: string) =>
      frame(id, [{ id: "inner", kind: "instance", component: other, props: {} }]);
    expect(() =>
      createManifest(
        input([
          { contract: a, design: holds("test.a", "test.b") },
          { contract: b, design: holds("test.b", "test.a") },
        ]),
      ),
    ).toThrow("Components contain each other: test.a > test.b > test.a.");
  });

  it("styles parts with child combinators only, and sizes slot items", () => {
    const css = emitCSS(
      card,
      frame("test.card", [
        {
          id: "body",
          kind: "frame",
          layout: { direction: "vertical" },
          style: {},
          children: [{ ...items, items: { width: "fill" } } as DesignNode],
        },
        action({ label: "Go" }, { width: "fill" }),
      ]),
      collections,
    );
    const selectors = [...css.matchAll(/^([^{}\n@]+)\{/gm)].map((match) => match[1]?.trim() ?? "");
    expect(selectors).toContain(
      '.test-card > [data-uiux-part="body"] > [data-uiux-part="items"] > *',
    );
    expect(selectors).toContain('.test-card > [data-uiux-part="action"]');
    for (const selector of selectors) {
      expect(selector.replace(/\[[^\]]*\]/g, "").replace(/ > /g, ">"), selector).not.toMatch(
        /\S \S/,
      );
    }
  });
});

describe("specs with content", () => {
  const registry = specRegistry({
    components: [button, item, card, box],
    icons: () => true,
    actions: {},
  });
  const codes = (input: unknown, limits: Partial<SpecRegistry> = {}) =>
    validateSpec(input, { ...registry, ...limits }).issues.map(
      ({ code, path, message }) => `${code} ${path}: ${message}`,
    );
  /** Boxes in boxes, built without recursion so that the depth can exceed the stack. */
  const nested = (depth: number): unknown => {
    let node: Record<string, unknown> = { component: "test.box" };
    for (let level = 1; level < depth; level += 1) {
      node = { component: "test.box", slots: { inner: node } };
    }
    return node;
  };

  it("validates nested nodes and keeps them in the result", () => {
    const result = validateSpec(
      {
        component: "test.card",
        props: { title: "Folders" },
        slots: {
          items: [
            { component: "test.item", props: { label: "One" } },
            { component: "test.item", props: { label: "Two" } },
          ],
          extra: { component: "test.button", props: { label: "More" } },
        },
      },
      registry,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const [node] = result.value;
    expect(
      Array.isArray(node?.slots.items) && node.slots.items.map((child) => child.props),
    ).toEqual([{ label: "One" }, { label: "Two" }]);
  });

  it("rejects content a slot doesn't accept, and a list in a single slot", () => {
    expect(
      codes({
        component: "test.card",
        props: { title: "Folders" },
        slots: {
          items: [{ component: "test.button", props: { label: "No" } }],
          extra: [{ component: "test.button", props: { label: "A" } }],
        },
      }),
    ).toMatchSnapshot();
  });

  it("limits depth and node count with issues, never a stack overflow", () => {
    expect(codes(nested(8))).toEqual([]);
    expect(codes(nested(9))).toHaveLength(1);
    expect(codes(nested(3), { maxDepth: 2 })).toHaveLength(1);
    expect(() => validateSpec(nested(20000), registry)).not.toThrow();
    expect(codes(nested(20000))).toHaveLength(1);
    const many = {
      component: "test.card",
      props: { title: "Many" },
      slots: {
        items: Array.from({ length: 50 }, () => ({
          component: "test.item",
          props: { label: "x" },
        })),
      },
    };
    expect(codes(many, { maxNodes: 10 })).toEqual([
      "out_of_range slots.items.9: A spec may have at most 10 nodes.",
    ]);
  });
});

describe("labels and previews", () => {
  it("name a component from its label prop", () => {
    expect(ariaAttributes(card, { title: "Folders" })["aria-label"]).toBe("Folders");
    expect(ariaAttributes(card, { title: "  " })["aria-label"]).toBeUndefined();
  });

  it("fill slots from placeholders and name labelled components", () => {
    const design = frame("test.card", [
      items,
      action({ label: { prop: "action", placeholder: "Open" } }),
    ]);
    const [preview] = previewCases(card, design);
    expect(preview?.props).toMatchObject({
      title: "Card",
      action: "Open",
      items: [{ component: "test.item", props: { label: "One" } }],
    });
  });
});
