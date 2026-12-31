import { type SpecAction, type SpecNode, specRegistry, validateSpec } from "@uiuxengine/core";
import { settingsActions, settingsScreen } from "@uiuxengine/fixtures";
import { describe, expect, it } from "vitest";
import { components } from "./index.ts";

const registryFor = (
  author: "agent" | "host" = "agent",
  actions: Record<string, SpecAction> = settingsActions,
  maxShared?: number,
) =>
  specRegistry({
    components: components.map(({ contract }) => contract),
    icons: () => true,
    actions,
    author,
    ...(maxShared === undefined ? {} : { maxShared }),
  });

/** The issues of a spec as `code path`, so that a test names both. */
function issuesOf(spec: unknown, registry = registryFor()) {
  const result = validateSpec(spec, registry);
  return result.ok ? [] : result.issues.map(({ code, path }) => `${code} ${path}`);
}

const stack = (shared: Record<string, unknown>, ...items: unknown[]) => ({
  component: "stack",
  shared,
  slots: { items },
});
const input = (name: string) => ({
  component: "input",
  props: { accessibleLabel: "Email" },
  state: { value: { shared: name } },
});
const checkbox = (name: string) => ({
  component: "checkbox",
  props: { accessibleLabel: "Agree" },
  state: { checked: { shared: name } },
});
const button = (press: unknown, label = "Go") => ({
  component: "button",
  props: { label },
  events: { press },
});
const dialog = (name: string, props: object = {}) => ({
  component: "dialog",
  props: { title: "Sure?", ...props },
  state: { open: { shared: name } },
});
const select = (name: string) => ({
  component: "select",
  props: { accessibleLabel: "Plan" },
  state: { value: { shared: name } },
  slots: { options: [{ component: "option", props: { value: "solo", label: "Solo" } }] },
});

describe("the settings screen", () => {
  it("validates for an agent, with each node's names apart from its own state", () => {
    const result = validateSpec(settingsScreen, registryFor());
    expect(result.issues).toEqual([]);
    if (!result.ok) return;
    const [screen] = result.value;
    expect(screen?.shared).toEqual({ email: "ada@example.com", plan: "team", confirming: false });
    const items = screen?.slots.items as { follows: object; state: object }[];
    expect(items.at(-1)).toMatchObject({ follows: { open: "confirming" }, state: {} });
  });
});

describe("shared names", () => {
  it("reach the node that declares them and everything below it, and nothing else", () => {
    expect(issuesOf({ ...input("email"), shared: { email: "" } })).toEqual([]);
    expect(issuesOf(stack({ email: "" }, stack({}, input("email"))))).toEqual([]);
    expect(issuesOf([stack({ email: "" }, input("email")), input("email")])).toEqual([
      "unknown_shared 1.state.value",
    ]);
  });

  it("are declared once on a path, and can repeat side by side", () => {
    expect(issuesOf(stack({ email: "" }, stack({ email: "" }, input("email"))))).toEqual([
      "duplicate_key slots.items.0.shared.email",
    ]);
    const part = stack({ email: "" }, input("email"));
    expect(issuesOf([part, part])).toEqual([]);
  });

  it("are camelCase, with a value a state can have", () => {
    const text = { component: "text", props: { text: "Hello" } };
    expect(issuesOf(stack({ "e-mail": "" }, text))).toEqual(["unknown_shared shared.e-mail"]);
    for (const value of [{ a: 1 }, [1], Number.NaN, undefined]) {
      expect(issuesOf(stack({ email: value }, text))).toEqual(["invalid_type shared.email"]);
    }
    expect(issuesOf(stack({ a: null, b: ["x"], c: 1, d: true }, text))).toEqual([]);
    const own = JSON.parse('{"__proto__": 1}');
    expect(issuesOf(stack(own, text))).toEqual(["unknown_shared shared.__proto__"]);
  });

  it("have a limit for the whole spec, which a host can lower", () => {
    const text = { component: "text", props: { text: "Hello" } };
    const names = (count: number) =>
      Object.fromEntries(Array.from({ length: count }, (_, index) => [`n${index}`, 0]));
    expect(issuesOf(stack(names(100), text))).toEqual([]);
    expect(issuesOf(stack(names(102), text))).toEqual(["out_of_range shared.n100"]);
    const two = [stack({ a: 1 }, text), stack({ b: 1, c: 1 }, text)];
    expect(issuesOf(two, registryFor("agent", {}, 2))).toEqual(["out_of_range 1.shared.c"]);
  });
});

describe("what uses a shared name", () => {
  it("has its kind", () => {
    expect(issuesOf(stack({ agreed: false }, input("agreed")))).toEqual([
      "invalid_type slots.items.0.state.value",
    ]);
    expect(issuesOf(stack({ email: "" }, button({ set: { email: false } })))).toEqual([
      "invalid_type slots.items.0.events.press.set.email",
    ]);
    const send = { "form.send": { allowAgent: true, payload: { email: { kind: "boolean" } } } };
    const press = { action: "form.send", payload: { email: { shared: "email" } } };
    expect(
      issuesOf(
        stack({ email: "" }, button(press)),
        registryFor("agent", send as unknown as Record<string, SpecAction>),
      ),
    ).toEqual(["invalid_payload slots.items.0.events.press.payload.email"]);
  });

  it("is a well-formed reference to a name in reach", () => {
    const wrong = { ...input("email"), state: { value: { shared: "email", or: "" } } };
    expect(issuesOf(stack({ email: "" }, wrong))).toEqual([
      "invalid_type slots.items.0.state.value",
    ]);
    expect(issuesOf(stack({}, button({ set: { open: true } })))).toEqual([
      "unknown_shared slots.items.0.events.press.set.open",
    ]);
  });

  it("is an action, a set or both, and a payload only with an action", () => {
    const shared = { email: "" };
    const at = "slots.items.0.events.press";
    for (const binding of [{}, { payload: {} }, { set: {}, payload: {} }, { set: {}, when: 1 }]) {
      expect(issuesOf(stack(shared, button(binding)))).toEqual([`invalid_type ${at}`]);
    }
    const unknown = { action: "account.requestClose", payload: { email: { shared: "email" } } };
    expect(issuesOf(stack(shared, button(unknown)))).toEqual([
      `invalid_payload ${at}.payload.email`,
    ]);
    expect(issuesOf(stack(shared, button({ action: "settings.save" })))).toEqual([
      `invalid_payload ${at}.action`,
    ]);
  });

  it("can't send a text that may be null where the action takes none", () => {
    const save: Record<string, SpecAction> = {
      "form.send": { allowAgent: true, payload: { value: { kind: "text" } } },
    };
    const send = button({ action: "form.send", payload: { value: { shared: "value" } } });
    const at = "invalid_payload slots.items.0.events.press.payload.value";
    const check = (first: unknown, ...items: unknown[]) =>
      issuesOf(stack({ value: first }, send, ...items), registryFor("agent", save));
    expect(check("", input("value"))).toEqual([]);
    expect(check(null)).toEqual([at]);
    expect(check("", button({ set: { value: null } }))).toEqual([at]);
    expect(check("solo", select("value"))).toEqual([at]);
  });

  it("names an item, where the state it reaches has to", () => {
    expect(issuesOf(stack({ plan: "solo" }, select("plan")))).toEqual([]);
    expect(issuesOf(stack({ plan: null }, select("plan")))).toEqual([]);
    expect(issuesOf(stack({ plan: "team" }, select("plan")))).toEqual(["constraint shared.plan"]);
    const set = button({ set: { plan: "team" } });
    expect(issuesOf(stack({ plan: "solo" }, set, select("plan")))).toEqual([
      "constraint slots.items.0.events.press.set.plan",
    ]);
  });
});

describe("a modal component in an agent's spec", () => {
  const opens = button({ set: { open: true } });

  it("follows a shared boolean that starts as false", () => {
    expect(issuesOf(stack({ open: false }, opens, dialog("open")))).toEqual([]);
    expect(issuesOf(stack({ open: true }, dialog("open")))).toEqual(["constraint shared.open"]);
    const bare = { component: "dialog", props: { title: "Sure?" } };
    expect(issuesOf(bare)).toEqual(["constraint state.open"]);
    expect(issuesOf({ ...bare, state: { open: true } })).toEqual(["constraint state.open"]);
  });

  it("opens only through an activation, and shares its name only with others like it", () => {
    const changes = {
      component: "checkbox",
      props: { accessibleLabel: "Agree" },
      events: { checkedChange: { set: { open: true } } },
    };
    expect(issuesOf(stack({ open: false }, changes, dialog("open")))).toEqual([
      "constraint slots.items.0.events.checkedChange.set.open",
    ]);
    const closes = { ...changes, events: { checkedChange: { set: { open: false } } } };
    expect(issuesOf(stack({ open: false }, closes, dialog("open")))).toEqual([]);
    expect(issuesOf(stack({ open: false }, checkbox("open"), dialog("open")))).toEqual([
      "constraint slots.items.0.state.checked",
    ]);
    const menu = {
      component: "menu",
      props: { label: "More" },
      slots: { items: [{ component: "menu-item", props: { value: "a", label: "A" } }] },
      events: { itemPress: { set: { open: true } } },
    };
    expect(issuesOf(stack({ open: false }, menu, dialog("open")))).toEqual([]);
  });

  it("can always be left", () => {
    expect(issuesOf(stack({ open: false }, opens, dialog("open", { dismissible: false })))).toEqual(
      ["constraint slots.items.1.props.dismissible"],
    );
  });

  it("has none of these limits in a host's spec", () => {
    const spec: SpecNode[] = [
      stack({ open: true }, checkbox("open"), dialog("open", { dismissible: false })),
      { component: "dialog", props: { title: "Sure?" }, state: { open: true } },
    ] as SpecNode[];
    expect(issuesOf(spec, registryFor("host"))).toEqual([]);
  });
});
