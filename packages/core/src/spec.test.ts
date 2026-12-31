import { describe, expect, it } from "vitest";
import {
  defineContract,
  event,
  prop,
  requireOneOf,
  type SpecRegistry,
  slot,
  specRegistry,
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

const registry = specRegistry({
  components: [chip],
  icons: ["play", "check"],
  actions: { "filter.apply": { allowAgent: true } },
});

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
        follows: {},
        shared: {},
        slots: { icon: { type: "icon", id: "check" } },
        events: { press: { action: "filter.apply" } },
      },
    ]);
  });

  it("takes ids, and short names only as aliases of Engine components", () => {
    const engineChip = { ...chip, id: "uiux.chip" };
    const both: SpecRegistry = { ...registry, components: [chip, engineChip] };
    const result = validateSpec(
      [
        { ...validNode, component: "chip" },
        { ...validNode, component: "uiux.chip" },
      ],
      both,
    );
    expect(result.ok && result.value.map((node) => node.component)).toEqual([
      "uiux.chip",
      "uiux.chip",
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

describe("spec eligibility (ADR 0036)", () => {
  const closed = { ...chip, id: "test.closed", specs: false as const };
  const withClosed = specRegistry({
    components: [chip, closed],
    icons: [],
    actions: { "filter.apply": { allowAgent: true } },
  });

  it("rejects a component whose contract keeps it out of specs, whatever the registry", () => {
    const result = validateSpec({ ...validNode, slots: {}, component: "test.closed" }, withClosed);
    expect(result.issues).toEqual([
      {
        code: "unknown_component",
        path: "component",
        message: '"test.closed" can\'t be used in specs.',
      },
    ]);
    expect(validateSpec({ component: "test.other" }, withClosed).issues[0]?.message).toBe(
      'Unknown component. Available: "test.chip".',
    );
  });

  it("leaves it out of the spec schema", () => {
    const schema = JSON.stringify(toSpecSchema({ components: [chip, closed] }));
    expect(schema).toContain('"test.chip"');
    expect(schema).not.toContain("test.closed");
  });
});

describe("who wrote a spec (ADR 0031)", () => {
  const actions = { "filter.apply": { allowAgent: true }, "account.delete": {} };
  const bound = (action: string) => ({ ...validNode, events: { press: { action } } });
  const check = (action: string, author?: "agent" | "host") =>
    validateSpec(
      bound(action),
      specRegistry({
        components: [chip],
        icons: ["check"],
        actions,
        ...(author ? { author } : {}),
      }),
    ).issues;

  it("lets an agent's spec, the default, bind only actions agents may cause", () => {
    expect(check("filter.apply")).toEqual([]);
    const shape = (issues: { code: string; path: string }[]) =>
      issues.map(({ code, path }) => `${code} ${path}`);
    expect(shape(check("account.delete"))).toEqual(shape(check("account.export")));
    expect(check("account.delete")).toEqual([
      {
        code: "unknown_action",
        path: "events.press.action",
        message: '"account.delete" is not a registered action.',
      },
    ]);
  });

  it("lets a host's spec bind any registered action", () => {
    expect(check("account.delete", "host")).toEqual([]);
    expect(check("account.export", "host")).toMatchObject([{ code: "unknown_action" }]);
  });
});

describe("destinations (ADR 0050)", () => {
  const link = defineContract({
    id: "test.link",
    name: "link",
    version: "1.0.0",
    props: { href: prop.destination({ required: true }), label: prop.text({ required: true }) },
    semantics: { role: "link", nativeElement: "a" },
  });
  const destinations = { "docs.home": { allowAgent: true }, "account.billing": {} };
  const check = (href: unknown, author?: "agent" | "host", given = destinations) =>
    validateSpec(
      { component: "test.link", props: { href, label: "Docs" } },
      specRegistry({
        components: [link],
        icons: [],
        actions: {},
        destinations: given,
        ...(author ? { author } : {}),
      }),
    ).issues;

  it("accepts a destination the author may name, and keeps its name", () => {
    expect(check("docs.home")).toEqual([]);
    expect(check("account.billing", "host")).toEqual([]);
    const result = validateSpec(
      { component: "test.link", props: { href: "docs.home", label: "Docs" } },
      specRegistry({ components: [link], icons: [], actions: {}, destinations }),
    );
    expect(result.ok && result.value[0]?.props.href).toBe("docs.home");
  });

  it("rejects a URL, an unknown name and one an agent may not use, all alike", () => {
    const unknown = (name: string) => [
      {
        code: "unknown_destination",
        path: "props.href",
        message: `"${name}" is not a registered destination.`,
      },
    ];
    expect(check("https://example.com/")).toEqual(unknown("https://example.com/"));
    expect(check("javascript:alert(1)", "host")).toEqual(unknown("javascript:alert(1)"));
    expect(check("docs.missing", "host")).toEqual(unknown("docs.missing"));
    expect(check("account.billing")).toEqual(unknown("account.billing"));
    expect(check("toString", "host")).toEqual(unknown("toString"));
  });

  it("has no destinations unless the host registers them", () => {
    const issues = validateSpec(
      { component: "test.link", props: { href: "docs.home", label: "Docs" } },
      specRegistry({ components: [link], icons: [], actions: {} }),
    ).issues;
    expect(issues).toMatchObject([{ code: "unknown_destination" }]);
    expect(check("")).toMatchObject([{ code: "invalid_type", path: "props.href" }]);
  });

  it("restricts a destination prop to the names in the schema", () => {
    const props = (schema: object) =>
      (schema as { $defs: { node: { oneOf: { properties: { props: object } }[] } } }).$defs.node
        .oneOf[0]?.properties.props;
    expect(props(toSpecSchema({ components: [link], destinations: ["docs.home"] }))).toMatchObject({
      properties: { href: { type: "string", enum: ["docs.home"] } },
      required: ["href", "label"],
    });
    expect(props(toSpecSchema({ components: [link] }))).toMatchObject({
      properties: { href: { type: "string", minLength: 1 } },
    });
  });
});

describe("specRegistry", () => {
  it("defaults to an agent author, knows only the actions it's given, and refuses duplicate ids", () => {
    const built = specRegistry({ components: [chip], icons: ["play"], actions: {} });
    expect(built.author).toBe("agent");
    expect(built.action("toString")).toBeUndefined();
    expect(built.destination("toString")).toBeUndefined();
    expect(built.hasIcon("play") && !built.hasIcon("check")).toBe(true);
    expect(() => specRegistry({ components: [chip, { ...chip }], icons: [], actions: {} })).toThrow(
      "test.chip is registered twice.",
    );
  });
});

describe("toSpecSchema", () => {
  it("restricts components, icons and actions to the registry", () => {
    expect(
      toSpecSchema({ components: [chip], icons: ["check", "play"], actions: ["filter.apply"] }),
    ).toMatchSnapshot();
  });

  it("accepts an Engine component's alias wherever it accepts the id", () => {
    const engineChip = { ...chip, id: "uiux.chip" };
    const schema = JSON.stringify(toSpecSchema({ components: [engineChip] }));
    expect(schema).toContain('"component":{"enum":["uiux.chip","chip"]}');
  });
});
