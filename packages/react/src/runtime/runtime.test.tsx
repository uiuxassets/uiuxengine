import "../../styles.css";
import { buttonContract } from "@uiuxengine/components";
import { defineContract, type Issue, prop } from "@uiuxengine/core";
import { IconPlay } from "@uiuxicons/react/icons/play";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { IconCatalogProvider } from "../icons.tsx";
import { componentsById, defineReactComponent } from "../registry.ts";
import { createActionRegistry, describeRuntime, SpecRenderer } from "./index.ts";

const noticeContract = defineContract({
  id: "acme.notice",
  name: "notice",
  version: "1.0.0",
  props: { message: prop.text({ required: true }) },
  semantics: { role: "status" },
});

/** A host's own component, registered the way a block or another package registers one. */
const notice = defineReactComponent({
  contract: noticeContract,
  component: ({ message }) => <p role="status">{message}</p>,
});

const briefSpec = {
  component: "button",
  props: { variant: "primary", label: "Run analysis" },
  slots: { leadingIcon: { type: "icon", id: "play" } },
  events: { press: { action: "analysis.run" } },
};

function setup() {
  const run = vi.fn();
  const remove = vi.fn();
  const actions = createActionRegistry({
    "analysis.run": { description: "Runs the analysis.", allowAgent: true, handler: run },
    "account.delete": { description: "Deletes the account.", handler: remove },
  });
  return { actions, run, remove };
}

describe("createActionRegistry", () => {
  it("lets humans dispatch every action and agents only allowed ones", async () => {
    const { actions, run, remove } = setup();
    expect(await actions.dispatch("analysis.run", { source: "agent" })).toEqual({ ok: true });
    expect(run).toHaveBeenCalledWith({ source: "agent", payload: undefined });
    expect(await actions.dispatch("account.delete", { source: "agent" })).toMatchObject({
      ok: false,
      code: "not_allowed",
    });
    expect(remove).not.toHaveBeenCalled();
    expect(await actions.dispatch("account.delete", { source: "human" })).toEqual({ ok: true });
    expect(await actions.dispatch("account.export", { source: "human" })).toMatchObject({
      ok: false,
      code: "unknown_action",
    });
  });

  it("returns handler failures instead of throwing", async () => {
    const actions = createActionRegistry({
      "report.send": {
        handler: () => {
          throw new Error("offline");
        },
      },
    });
    expect(await actions.dispatch("report.send", { source: "human" })).toMatchObject({
      ok: false,
      code: "failed",
      message: "offline",
    });
  });

  it("rejects invalid action names", () => {
    expect(() => createActionRegistry({ "Run Analysis": { handler: () => {} } })).toThrow();
  });

  it("checks every payload against the action's schema before the handler runs", async () => {
    const setSize = vi.fn();
    const run = vi.fn();
    const actions = createActionRegistry({
      "order.setSize": {
        payload: { value: prop.text({ nullable: true }) },
        allowAgent: true,
        handler: ({ payload }) => {
          expectTypeOf(payload).toEqualTypeOf<{ value: string | null }>();
          setSize(payload.value);
        },
      },
      "analysis.run": { handler: run },
    });
    expect(
      await actions.dispatch("order.setSize", { source: "agent", payload: { value: "m" } }),
    ).toEqual({ ok: true });
    expect(setSize).toHaveBeenCalledWith("m");
    for (const payload of [undefined, { value: 3 }, { value: "m", note: "smuggled" }, "m"]) {
      expect(await actions.dispatch("order.setSize", { source: "human", payload })).toMatchObject({
        ok: false,
        code: "invalid_payload",
      });
    }
    expect(await actions.dispatch("analysis.run", { source: "human", payload: 1 })).toMatchObject({
      ok: false,
      code: "invalid_payload",
      issues: [{ code: "invalid_payload", message: "Takes no payload." }],
    });
    expect(setSize).toHaveBeenCalledTimes(1);
    expect(run).not.toHaveBeenCalled();
  });

  it("checks authorization before the payload, so a valid payload grants nothing", async () => {
    const remove = vi.fn();
    const actions = createActionRegistry({
      "account.delete": { payload: { id: prop.text() }, handler: remove },
    });
    for (const payload of [{ id: "a1" }, { nonsense: true }]) {
      expect(await actions.dispatch("account.delete", { source: "agent", payload })).toEqual({
        ok: false,
        code: "not_allowed",
        message: 'Agents may not dispatch "account.delete".',
      });
    }
    expect(remove).not.toHaveBeenCalled();
  });

  it("describes payloads as JSON Schema", () => {
    const actions = createActionRegistry({
      "order.setSize": { payload: { value: prop.text({ nullable: true }) }, handler: () => {} },
      "analysis.run": { handler: () => {} },
    });
    expect(actions.describe()).toEqual([
      {
        name: "order.setSize",
        allowAgent: false,
        payload: {
          type: "object",
          properties: { value: { type: ["string", "null"] } },
          required: ["value"],
          additionalProperties: false,
        },
      },
      { name: "analysis.run", allowAgent: false },
    ]);
  });
});

describe("spec state", () => {
  const sizes = (...values: string[]) =>
    values.map((value) => ({ component: "option", props: { value, label: value.toUpperCase() } }));
  const select = (extra: Record<string, unknown> = {}) => ({
    component: "select",
    props: { accessibleLabel: "Size" },
    slots: { options: sizes("s", "m", "l") },
    events: { valueChange: { action: "order.setSize" } },
    ...extra,
  });

  function setupSizes() {
    const setSize = vi.fn();
    const actions = createActionRegistry({
      "order.setSize": { payload: { value: prop.text({ nullable: true }) }, handler: setSize },
      "order.count": { payload: { count: prop.number() }, handler: () => {} },
    });
    return { actions, setSize };
  }

  async function choose(screen: Awaited<ReturnType<typeof render>>, name: string, option: string) {
    await screen.getByRole("combobox", { name }).click();
    await screen.getByRole("option", { name: option }).click();
  }

  it("renders a Select from a spec, holds its value, and dispatches the bound action with it", async () => {
    const { actions, setSize } = setupSizes();
    const screen = await render(
      <SpecRenderer spec={select({ state: { value: "m" } })} actions={actions} />,
    );
    const trigger = screen.getByRole("combobox", { name: "Size" });
    await expect.element(trigger).toHaveTextContent("M");
    await choose(screen, "Size", "L");
    await expect.element(trigger).toHaveTextContent("L");
    await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
    expect(setSize).toHaveBeenCalledExactlyOnceWith({ source: "human", payload: { value: "l" } });
  });

  it("keeps held state across a new spec, and replaces it only when the spec changes the value", async () => {
    const { actions } = setupSizes();
    const screen = await render(
      <SpecRenderer spec={select({ state: { value: "m" } })} actions={actions} />,
    );
    const trigger = screen.getByRole("combobox", { name: "Size" });
    await choose(screen, "Size", "L");
    await screen.rerender(
      <SpecRenderer spec={select({ state: { value: "m" } })} actions={actions} />,
    );
    await expect.element(trigger).toHaveTextContent("L");
    await screen.rerender(
      <SpecRenderer spec={select({ state: { value: "s" } })} actions={actions} />,
    );
    await expect.element(trigger).toHaveTextContent("S");
  });

  it("keeps state with a keyed node that moves, and disposes it when the node leaves", async () => {
    const { actions } = setupSizes();
    const shirt = select({
      key: "shirt",
      props: { accessibleLabel: "Shirt", placeholder: "Pick" },
    });
    const shoe = select({ key: "shoe", props: { accessibleLabel: "Shoe", placeholder: "Pick" } });
    const screen = await render(<SpecRenderer spec={[shirt, shoe]} actions={actions} />);
    await choose(screen, "Shirt", "L");
    await screen.rerender(<SpecRenderer spec={[shoe, shirt]} actions={actions} />);
    await expect.element(screen.getByRole("combobox", { name: "Shirt" })).toHaveTextContent("L");
    await screen.rerender(<SpecRenderer spec={[shoe]} actions={actions} />);
    await screen.rerender(<SpecRenderer spec={[shoe, shirt]} actions={actions} />);
    await expect.element(screen.getByRole("combobox", { name: "Shirt" })).toHaveTextContent("Pick");
  });

  it("treats an unkeyed node that changes position as a new node", async () => {
    const { actions } = setupSizes();
    const shirt = select({ props: { accessibleLabel: "Shirt", placeholder: "Pick" } });
    const shoe = select({ props: { accessibleLabel: "Shoe", placeholder: "Pick" } });
    const screen = await render(<SpecRenderer spec={[shirt, shoe]} actions={actions} />);
    await choose(screen, "Shirt", "L");
    await screen.rerender(<SpecRenderer spec={[shoe, shirt]} actions={actions} />);
    await expect.element(screen.getByRole("combobox", { name: "Shirt" })).toHaveTextContent("Pick");
  });

  it("rejects a Select spec without a label, with a value that isn't an option, or bound to an action it doesn't fit", async () => {
    const { actions } = setupSizes();
    const onIssues = vi.fn();
    await render(
      <SpecRenderer
        spec={[
          select({ props: {} }),
          select({ state: { value: "xl" } }),
          select({ events: { valueChange: { action: "order.count" } } }),
          select({ slots: { options: [...sizes("s"), ...sizes("s")] } }),
        ]}
        actions={actions}
        onIssues={onIssues}
      />,
    );
    expect(onIssues.mock.calls[0]?.[0].map(({ code, path }: Issue) => `${code} ${path}`)).toEqual([
      "missing_required 0.props.accessibleLabel",
      "constraint 1.state.value",
      "invalid_payload 2.events.valueChange.action",
      "duplicate_key 3.slots.options.1.props.value",
    ]);
  });
});

describe("SpecRenderer", () => {
  it("renders the brief's spec with the production Button and dispatches presses as human", async () => {
    const { actions, run } = setup();
    const screen = await render(
      <IconCatalogProvider icons={{ play: IconPlay }}>
        <SpecRenderer spec={briefSpec} actions={actions} />
      </IconCatalogProvider>,
    );
    const button = screen.getByRole("button", { name: "Run analysis" });
    await expect.element(button).toHaveClass("ue-button");
    await expect.element(button).toHaveAttribute("data-variant", "primary");
    expect(button.element().querySelector('[data-part="leading-icon"] svg')).not.toBeNull();
    await userEvent.click(button);
    expect(run).toHaveBeenCalledWith({ source: "human", payload: undefined });
  });

  it("renders nothing for an invalid spec and reports why", async () => {
    const { actions } = setup();
    const onIssues = vi.fn();
    const screen = await render(
      <IconCatalogProvider icons={{ play: IconPlay }}>
        <SpecRenderer
          spec={[briefSpec, { ...briefSpec, events: { press: { action: "account.export" } } }]}
          actions={actions}
          onIssues={onIssues}
          fallback={(issues) => <p role="alert">{issues.length} problem</p>}
        />
      </IconCatalogProvider>,
    );
    expect(screen.container.querySelector("button")).toBeNull();
    await expect.element(screen.getByRole("alert")).toHaveTextContent("1 problem");
    expect(onIssues).toHaveBeenCalledWith([
      expect.objectContaining({ code: "unknown_action", path: "1.events.press.action" }),
    ]);
  });

  it("rejects icons outside the approved catalog", async () => {
    const { actions } = setup();
    const onIssues = vi.fn();
    await render(<SpecRenderer spec={briefSpec} actions={actions} onIssues={onIssues} />);
    expect(onIssues).toHaveBeenCalledWith([
      expect.objectContaining({ code: "unknown_icon", path: "slots.leadingIcon.id" }),
    ]);
  });
});

describe("host components", () => {
  const hosted = [notice];

  it("render from specs by id, next to the Engine's", async () => {
    const { actions } = setup();
    const screen = await render(
      <SpecRenderer
        spec={[
          { component: "acme.notice", props: { message: "Saved" } },
          { component: "button", props: { label: "Undo" } },
        ]}
        actions={actions}
        components={hosted}
      />,
    );
    await expect.element(screen.getByRole("status")).toHaveTextContent("Saved");
    await expect.element(screen.getByRole("button", { name: "Undo" })).toBeVisible();
  });

  it("have no short alias, and may not reuse an id", async () => {
    const { actions } = setup();
    const onIssues = vi.fn();
    await render(
      <SpecRenderer
        spec={{ component: "notice", props: { message: "Saved" } }}
        actions={actions}
        components={hosted}
        onIssues={onIssues}
      />,
    );
    expect(onIssues).toHaveBeenCalledWith([
      expect.objectContaining({ code: "unknown_component", path: "component" }),
    ]);
    const copy = defineReactComponent({ contract: buttonContract, component: () => null });
    expect(() => componentsById([copy])).toThrow("engine.button is registered twice.");
  });

  it("are described with their ids, and Engine components with their aliases", () => {
    const { actions } = setup();
    const description = describeRuntime({ actions, icons: [], components: hosted });
    expect(description.components.map(({ id, alias }) => [id, alias])).toEqual([
      ["engine.button", "button"],
      ["engine.option", "option"],
      ["engine.select", "select"],
      ["acme.notice", undefined],
    ]);
  });
});

describe("describeRuntime", () => {
  it("describes components, actions and icons as JSON an agent can use", () => {
    const { actions } = setup();
    const description = describeRuntime({ actions, icons: ["play", "check"] });
    expect(JSON.parse(JSON.stringify(description))).toEqual(description);
    expect(description.components.map((c) => c.name)).toEqual(["button", "option", "select"]);
    const select = description.components.find((c) => c.name === "select");
    expect(select?.events.map((e) => e.name)).toEqual(["valueChange", "openChange"]);
    expect(select?.events[0]?.payload).toEqual({
      type: "object",
      properties: { value: { type: ["string", "null"] } },
      required: ["value"],
      additionalProperties: false,
    });
    expect(select?.state).toMatchObject({
      properties: { value: { type: ["string", "null"] }, open: { type: "boolean" } },
    });
    expect(description.components[0]?.events).toEqual([
      expect.objectContaining({ name: "press", payload: { not: {} } }),
    ]);
    expect(description.actions).toEqual([
      { name: "analysis.run", description: "Runs the analysis.", allowAgent: true },
      { name: "account.delete", description: "Deletes the account.", allowAgent: false },
    ]);
    expect(description.icons).toEqual({
      defaults: { style: "line", weight: "regular" },
      available: ["check", "play"],
    });
    expect(JSON.stringify(description.specSchema)).toContain(
      '"enum":["analysis.run","account.delete"]',
    );
  });
});
