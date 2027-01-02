import "../../styles.css";
import { buttonContract } from "@uiuxengine/components";
import { defineContract, event, type Issue, prop, slot, state } from "@uiuxengine/core";
import { IconPlay } from "@uiuxicons/react/icons/play";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { IconCatalogProvider } from "../icons.tsx";
import { componentsById, defineReactComponent } from "../registry.ts";
import {
  createActionRegistry,
  createDestinationRegistry,
  type DestinationRegistry,
  describeRuntime,
  SpecRenderer,
  specComponents,
} from "./index.ts";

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
  slots: { icon: { type: "icon", id: "play" } },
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

  it("refuses a dispatch from an agent's spec of an action agents may not cause", async () => {
    const { actions, remove } = setup();
    expect(
      await actions.dispatch("account.delete", { source: "human", author: "agent" }),
    ).toMatchObject({ ok: false, code: "not_allowed" });
    expect(remove).not.toHaveBeenCalled();
    expect(await actions.dispatch("account.delete", { source: "human", author: "host" })).toEqual({
      ok: true,
    });
    expect(remove).toHaveBeenCalledWith({ source: "human", author: "host", payload: undefined });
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
        message: 'Agents may not cause "account.delete".',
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
      "order.setSize": {
        payload: { value: prop.text({ nullable: true }) },
        allowAgent: true,
        handler: setSize,
      },
      "order.count": { payload: { count: prop.number() }, allowAgent: true, handler: () => {} },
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
    expect(setSize).toHaveBeenCalledExactlyOnceWith({
      source: "human",
      author: "agent",
      payload: { value: "l" },
    });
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

describe("spec state lifecycle", () => {
  const sizes = ["s", "m", "l"].map((value) => ({
    component: "option",
    props: { value, label: value.toUpperCase() },
  }));
  const select = (extra: Record<string, unknown> = {}) => ({
    component: "select",
    props: { accessibleLabel: "Size" },
    slots: { options: sizes },
    events: { valueChange: { action: "order.setSize" } },
    ...extra,
  });

  function sizeActions(handler: (payload: unknown) => void = () => {}) {
    return createActionRegistry({
      "order.setSize": {
        payload: { value: prop.text({ nullable: true }) },
        allowAgent: true,
        handler: ({ payload }) => handler(payload),
      },
    });
  }

  /** Renders a Select from a spec that gives "m", and has a person choose "L". */
  async function chooseLarge(actions = sizeActions()) {
    const spec = select({ state: { value: "m" } });
    const screen = await render(<SpecRenderer spec={spec} actions={actions} />);
    const trigger = screen.getByRole("combobox", { name: "Size" });
    await trigger.click();
    await screen.getByRole("option", { name: "L" }).click();
    await expect.element(trigger).toHaveTextContent("L");
    return { screen, trigger, spec, actions };
  }

  it("keeps a person's choice through a valid replacement", async () => {
    const { screen, trigger, spec, actions } = await chooseLarge();
    await screen.rerender(<SpecRenderer spec={{ ...spec }} actions={actions} />);
    await expect.element(trigger).toHaveTextContent("L");
  });

  /** Replaces the spec with one that doesn't validate, then with the first spec again. */
  async function rejectThenRestore() {
    const { screen, spec, actions } = await chooseLarge();
    await screen.rerender(<SpecRenderer spec={select({ props: {} })} actions={actions} />);
    expect(screen.container.querySelector('[role="combobox"]')).toBeNull();
    await screen.rerender(<SpecRenderer spec={{ ...spec }} actions={actions} />);
    const trigger = screen.getByRole("combobox", { name: "Size" });
    await expect.element(trigger).toBeVisible();
    return trigger.element().textContent?.trim();
  }

  it("renders nothing for a rejected replacement, and the spec again after it", async () => {
    expect(await rejectThenRestore()).toMatch(/^[SML]$/);
  });

  // ADR 0030: a rejected spec changes no held state.
  it("keeps a person's choice through a rejected replacement", async () => {
    expect(await rejectThenRestore()).toBe("L");
  });

  const filterContract = defineContract({
    id: "acme.filter",
    name: "filter",
    version: "1.0.0",
    props: {},
    state: { query: state.text({ event: "queryChange", initial: "all" }) },
    events: { queryChange: event({ payload: { query: prop.text({ nullable: true }) } }) },
    semantics: { role: "status" },
  });
  const filter = defineReactComponent({
    contract: filterContract,
    component: ({ query }) => <output>{query === null ? "(empty)" : query}</output>,
  });

  async function renderFilter(spec: Record<string, unknown>) {
    const screen = await render(
      <SpecRenderer
        spec={{ component: "acme.filter", ...spec }}
        actions={sizeActions()}
        components={[filter]}
      />,
    );
    return screen.container.querySelector("output");
  }

  it("starts a state the spec doesn't give at the contract's initial value", async () => {
    expect((await renderFilter({}))?.textContent).toBe("all");
  });

  it("starts a state the spec gives as null at null", async () => {
    expect((await renderFilter({ state: { query: null } }))?.textContent).toBe("(empty)");
  });

  const container = (id: string) =>
    defineReactComponent({
      contract: defineContract({
        id,
        name: id.split(".")[1] ?? id,
        version: "1.0.0",
        props: {},
        slots: { body: slot.content({ accepts: ["uiux.select"] }) },
        semantics: { role: "group" },
      }),
      component: ({ body }) => <section>{body}</section>,
    });
  const containers = [container("acme.panel"), container("acme.drawer")];

  // Invariant (ADR 0028): identity is the parent's identity, the slot and the key or position.
  it("keeps a descendant's state when its ancestor becomes another component", async () => {
    const actions = sizeActions();
    const within = (component: string) => ({ component, slots: { body: select() } });
    const screen = await render(
      <SpecRenderer spec={within("acme.panel")} actions={actions} components={containers} />,
    );
    const trigger = screen.getByRole("combobox", { name: "Size" });
    await trigger.click();
    await screen.getByRole("option", { name: "L" }).click();
    await screen.rerender(
      <SpecRenderer spec={within("acme.drawer")} actions={actions} components={containers} />,
    );
    await expect.element(screen.getByRole("combobox", { name: "Size" })).toHaveTextContent("L");
  });

  // ADR 0030: a reset requests the value the node was rendered with when it appeared.
  it("resets in a form to the value the spec gave when the node appeared", async () => {
    const setSize = vi.fn();
    const actions = sizeActions(setSize);
    const inForm = (value: string) => (
      <form>
        <SpecRenderer spec={select({ state: { value } })} actions={actions} />
        <button type="reset">Reset</button>
      </form>
    );
    const screen = await render(inForm("m"));
    await screen.rerender(inForm("s"));
    const trigger = screen.getByRole("combobox", { name: "Size" });
    await expect.element(trigger).toHaveTextContent("S");
    await screen.getByRole("button", { name: "Reset" }).click();
    await expect.element(trigger).toHaveTextContent("M");
    expect(setSize).toHaveBeenCalledExactlyOnceWith({ value: "m" });
  });

  // ADR 0030: a new registry isn't a new session. A host remounts the renderer for that.
  it("keeps held state when the host passes a new action registry", async () => {
    const { screen, spec } = await chooseLarge();
    await screen.rerender(<SpecRenderer spec={spec} actions={sizeActions()} />);
    await expect.element(screen.getByRole("combobox", { name: "Size" })).toHaveTextContent("L");
  });

  // ADR 0030: runtime state is local, so a failed action doesn't undo the choice.
  it("commits a person's choice locally even when its action fails", async () => {
    const failing = vi.fn(() => {
      throw new Error("offline");
    });
    const { trigger } = await chooseLarge(sizeActions(failing));
    expect(failing).toHaveBeenCalledOnce();
    await expect.element(trigger).toHaveTextContent("L");
  });
});

describe("what a spec's events send", () => {
  /** A Button bound to an action that takes only optional fields named like DOM event fields. */
  async function pressWithOptionalFields() {
    const handler = vi.fn();
    const actions = createActionRegistry({
      "report.open": {
        payload: { type: prop.text({ required: false }), detail: prop.number({ required: false }) },
        allowAgent: true,
        handler,
      },
    });
    const screen = await render(
      <SpecRenderer
        spec={{
          component: "button",
          props: { label: "Open" },
          events: { press: { action: "report.open" } },
        }}
        actions={actions}
      />,
    );
    await screen.getByRole("button", { name: "Open" }).click();
    await vi.waitFor(() => expect(handler).toHaveBeenCalledOnce());
    return handler;
  }

  it("dispatches a press to an action whose fields are all optional", async () => {
    const handler = await pressWithOptionalFields();
    expect(handler.mock.calls[0]?.[0]).toMatchObject({ source: "human" });
  });

  it("sends only the fields the event declares, never the platform event's", async () => {
    const handler = await pressWithOptionalFields();
    expect(handler).toHaveBeenCalledWith({ source: "human", author: "agent", payload: {} });
  });
});

describe("who wrote a spec (ADR 0031)", () => {
  const deleteButton = (action = "account.delete") => ({
    component: "button",
    props: { label: "Delete" },
    events: { press: { action } },
  });

  it("lets an agent's spec bind only actions agents may cause, as if the others didn't exist", async () => {
    const { actions } = setup();
    const onIssues = vi.fn();
    await render(
      <SpecRenderer
        spec={[deleteButton(), deleteButton("account.export")]}
        actions={actions}
        onIssues={onIssues}
      />,
    );
    const [forbidden, missing] = onIssues.mock.calls[0]?.[0] ?? [];
    expect(forbidden).toMatchObject({ code: "unknown_action", path: "0.events.press.action" });
    expect(missing).toMatchObject({ code: "unknown_action", path: "1.events.press.action" });
    expect(forbidden.message).toBe('"account.delete" is not a registered action.');
  });

  it("lets a host's spec bind any action, and tells the handler who wrote it", async () => {
    const { actions, remove } = setup();
    const screen = await render(
      <SpecRenderer spec={deleteButton()} actions={actions} author="host" />,
    );
    await screen.getByRole("button", { name: "Delete" }).click();
    await vi.waitFor(() =>
      expect(remove).toHaveBeenCalledWith({ source: "human", author: "host", payload: undefined }),
    );
  });

  it("checks the author again at dispatch, when the registry changed after validation", async () => {
    const remove = vi.fn();
    const outcomes = vi.fn();
    const changing = createActionRegistry({
      "account.delete": { allowAgent: true, handler: remove },
    });
    const strict = createActionRegistry({ "account.delete": { handler: remove } });
    const actions = {
      ...changing,
      dispatch: (name: string, options: Parameters<typeof strict.dispatch>[1]) =>
        strict.dispatch(name, options),
    };
    const screen = await render(
      <SpecRenderer spec={deleteButton()} actions={actions} onActionOutcome={outcomes} />,
    );
    await screen.getByRole("button", { name: "Delete" }).click();
    await vi.waitFor(() => expect(outcomes).toHaveBeenCalledOnce());
    expect(outcomes.mock.calls[0]?.[0].result).toMatchObject({ ok: false, code: "not_allowed" });
    expect(remove).not.toHaveBeenCalled();
  });
});

describe("links in specs (ADR 0050)", () => {
  const destinations = createDestinationRegistry({
    "docs.installation": {
      href: "/docs/installation/",
      description: "How to install the Engine.",
      allowAgent: true,
    },
    "account.billing": { href: "/account/billing/" },
  });
  const noActions = createActionRegistry({});
  describe.each(["link", "link-button"])("%s", (component) => {
    const linkTo = (href: string) => ({ component, props: { href, label: "Go" } });

    it("turns a destination's name into its URL", async () => {
      const screen = await render(
        <SpecRenderer
          spec={linkTo("docs.installation")}
          actions={noActions}
          destinations={destinations}
        />,
      );
      await expect
        .element(screen.getByRole("link", { name: "Go" }))
        .toHaveAttribute("href", "/docs/installation/");
      await screen.unmount();
    });

    it("renders nothing for a URL, or a destination the agent may not use", async () => {
      const issues = vi.fn();
      for (const href of ["https://example.com/", "javascript:alert(1)", "account.billing"]) {
        const screen = await render(
          <SpecRenderer
            spec={linkTo(href)}
            actions={noActions}
            destinations={destinations}
            onIssues={issues}
          />,
        );
        expect(screen.container.querySelector("a")).toBeNull();
        await screen.unmount();
      }
      expect(issues.mock.calls.map(([found]) => found[0].code)).toEqual([
        "unknown_destination",
        "unknown_destination",
        "unknown_destination",
      ]);
    });

    it("lets a host's spec name any registered destination", async () => {
      const screen = await render(
        <SpecRenderer
          spec={linkTo("account.billing")}
          actions={noActions}
          destinations={destinations}
          author="host"
        />,
      );
      await expect
        .element(screen.getByRole("link", { name: "Go" }))
        .toHaveAttribute("href", "/account/billing/");
      await screen.unmount();
    });

    it("checks the destination again at render, and leaves out an href that no longer resolves", async () => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const changing: DestinationRegistry = {
        ...destinations,
        resolve: () => undefined,
      };
      const screen = await render(
        <SpecRenderer
          spec={linkTo("docs.installation")}
          actions={noActions}
          destinations={changing}
        />,
      );
      const link = screen.container.querySelector("a");
      expect(link?.textContent).toBe("Go");
      expect(link?.hasAttribute("href")).toBe(false);
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining(`names "docs.installation", which isn't a destination`),
      );
      error.mockRestore();
      await screen.unmount();
    });
  });

  it("refuses bad names and script URLs at registration", () => {
    expect(() => createDestinationRegistry({ "Docs Home": { href: "/" } })).toThrow(
      'Invalid destination name "Docs Home".',
    );
    for (const href of ["javascript:alert(1)", " JavaScript:void(0)", "data:text/html,hi"]) {
      expect(() => createDestinationRegistry({ "docs.home": { href } })).toThrow("script URL");
    }
  });

  it("tells an agent the names and descriptions it may use, never the URLs", () => {
    const agent = describeRuntime({ actions: noActions, destinations, icons: [] });
    expect(agent.destinations).toEqual([
      { name: "docs.installation", description: "How to install the Engine.", allowAgent: true },
    ]);
    expect(JSON.stringify(agent)).not.toContain("/docs/installation/");
    expect(JSON.stringify(agent.specSchema)).toContain('"enum":["docs.installation"]');
    const host = describeRuntime({ actions: noActions, destinations, icons: [], author: "host" });
    expect(host.destinations.map(({ name }) => name)).toEqual([
      "docs.installation",
      "account.billing",
    ]);
    expect(describeRuntime({ actions: noActions, icons: [] }).destinations).toEqual([]);
  });
});

describe("Menu and Input in specs", () => {
  it("runs the action a menu's itemPress is bound to with the pressed item's value", async () => {
    const run = vi.fn();
    const actions = createActionRegistry({
      "file.run": { payload: { value: prop.text() }, allowAgent: true, handler: run },
    });
    const items = ["duplicate", "archive"].map((value) => ({
      component: "menu-item",
      props: { value, label: value.charAt(0).toUpperCase() + value.slice(1) },
    }));
    const screen = await render(
      <SpecRenderer
        spec={{
          component: "menu",
          props: { label: "Actions" },
          slots: { items },
          events: { itemPress: { action: "file.run" } },
        }}
        actions={actions}
      />,
    );
    await screen.getByRole("button", { name: "Actions" }).click();
    await screen.getByRole("menuitem", { name: "Archive" }).click();
    await vi.waitFor(() =>
      expect(run).toHaveBeenCalledExactlyOnceWith({
        source: "human",
        author: "agent",
        payload: { value: "archive" },
      }),
    );
    await expect.element(screen.getByRole("button", { name: "Actions" })).toHaveFocus();
  });

  it("holds an input's text, and sends it when a person commits it", async () => {
    const rename = vi.fn();
    const actions = createActionRegistry({
      "profile.rename": { payload: { value: prop.text() }, allowAgent: true, handler: rename },
    });
    const spec = {
      component: "input",
      props: { accessibleLabel: "Name" },
      state: { value: "Ada" },
      events: { valueCommit: { action: "profile.rename" } },
    };
    const screen = await render(<SpecRenderer spec={spec} actions={actions} />);
    const textbox = screen.getByRole("textbox", { name: "Name" });
    await expect.element(textbox).toHaveValue("Ada");
    await userEvent.type(textbox, " L{Enter}");
    await vi.waitFor(() =>
      expect(rename).toHaveBeenCalledExactlyOnceWith({
        source: "human",
        author: "agent",
        payload: { value: "Ada L" },
      }),
    );
    await screen.rerender(<SpecRenderer spec={{ ...spec }} actions={actions} />);
    await expect.element(textbox).toHaveValue("Ada L");
  });
});

describe("action outcomes (ADR 0030)", () => {
  function setupOutcomes() {
    let release = () => {};
    const actions = createActionRegistry({
      "order.setSize": {
        payload: { value: prop.text({ nullable: true }) },
        allowAgent: true,
        handler: ({ payload }) => {
          if (payload.value === "s") return new Promise<void>((resolve) => (release = resolve));
          if (payload.value === "l") throw new Error("offline");
        },
      },
    });
    const spec = {
      component: "select",
      key: "size",
      props: { accessibleLabel: "Size" },
      slots: {
        options: ["s", "m", "l"].map((value) => ({
          component: "option",
          props: { value, label: value.toUpperCase() },
        })),
      },
      events: { valueChange: { action: "order.setSize" } },
    };
    return { actions, spec, release: () => release() };
  }

  async function choose(screen: Awaited<ReturnType<typeof render>>, option: string) {
    await screen.getByRole("combobox", { name: "Size" }).click();
    await screen.getByRole("option", { name: option }).click();
  }

  it("reports each dispatch once when it settles, numbered in dispatch order and without payload values", async () => {
    const { actions, spec, release } = setupOutcomes();
    const outcomes = vi.fn();
    const screen = await render(
      <SpecRenderer spec={spec} actions={actions} onActionOutcome={outcomes} />,
    );
    await choose(screen, "S");
    await choose(screen, "M");
    await vi.waitFor(() => expect(outcomes).toHaveBeenCalledOnce());
    release();
    await vi.waitFor(() => expect(outcomes).toHaveBeenCalledTimes(2));
    const [first, second] = outcomes.mock.calls.map(([outcome]) => outcome);
    expect(first).toEqual({
      dispatch: 2,
      action: "order.setSize",
      event: "valueChange",
      node: { id: expect.any(String), component: "uiux.select", key: "size" },
      result: { ok: true },
    });
    expect(second).toMatchObject({ dispatch: 1, node: first.node, result: { ok: true } });
    expect(JSON.stringify([first, second])).not.toMatch(/"[sm]"/);
  });

  it("reports to the observer current when the dispatch settles, even after the renderer unmounts", async () => {
    const { actions, spec, release } = setupOutcomes();
    const before = vi.fn();
    const after = vi.fn();
    const screen = await render(
      <SpecRenderer spec={spec} actions={actions} onActionOutcome={before} />,
    );
    await choose(screen, "S");
    await screen.rerender(<SpecRenderer spec={spec} actions={actions} onActionOutcome={after} />);
    screen.unmount();
    release();
    await vi.waitFor(() => expect(after).toHaveBeenCalledOnce());
    expect(before).not.toHaveBeenCalled();
  });

  it("makes a failure nobody observes a development error", async () => {
    const { actions, spec } = setupOutcomes();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const screen = await render(<SpecRenderer spec={spec} actions={actions} />);
    await choose(screen, "L");
    await vi.waitFor(() =>
      expect(error).toHaveBeenCalledWith(expect.stringContaining('"order.setSize"')),
    );
    expect(error.mock.calls.at(-1)?.[0]).toContain("offline");
    error.mockRestore();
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
    await expect.element(button).toHaveClass("uiux-button");
    await expect.element(button).toHaveAttribute("data-uiux-variant", "primary");
    expect(button.element().querySelector('[data-uiux-part="icon"] svg')).not.toBeNull();
    await userEvent.click(button);
    expect(run).toHaveBeenCalledWith({ source: "human", author: "agent", payload: undefined });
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
      expect.objectContaining({ code: "unknown_icon", path: "slots.icon.id" }),
    ]);
  });
});

describe("node markers (ADR 0071)", () => {
  /** A node whose key is its component's name. */
  const node = (component: string, props: object, slots: object = {}) => ({
    component,
    key: component,
    props,
    slots,
  });
  const choice = { value: "a", label: "A" };
  /** Every component a spec may use, each once. */
  const everything = [
    node(
      "panel",
      {},
      {
        bar: node("bar", {}, { start: [node("heading", { text: "Orders" })] }),
        content: [
          {
            ...node("stack", {}),
            shared: { open: false },
            slots: {
              items: [
                {
                  component: "button",
                  props: { label: "Delete" },
                  events: { press: { set: { open: true } } },
                },
                { ...node("dialog", { title: "Sure?" }), state: { open: { shared: "open" } } },
                node("text", { text: "Today" }),
                node("badge", { label: "New" }),
                node("code-block", { code: "a = 1", accessibleLabel: "Code" }),
                node("checkbox", { label: "Paid" }),
                node("textarea", { accessibleLabel: "Note" }),
                node("link", { label: "Docs", href: "docs" }),
                node("link-button", { label: "Open docs", href: "docs" }),
              ],
            },
          },
        ],
      },
    ),
    node(
      "toolbar",
      { accessibleLabel: "Order" },
      {
        items: [
          node("button", { label: "Send" }),
          node("menu", { label: "More" }, { items: [node("menu-item", choice)] }),
          node("select", { accessibleLabel: "Size" }, { options: [node("option", choice)] }),
        ],
      },
    ),
    node("field", { label: "Name" }, { control: node("input", {}) }),
    node("segmented-control", { accessibleLabel: "View" }, { segments: [node("segment", choice)] }),
    node("disclosure", { label: "Details" }),
    node(
      "nav",
      { accessibleLabel: "Places" },
      {
        items: [
          node(
            "nav-group",
            { label: "Guides" },
            { items: [node("nav-item", { label: "Docs", href: "docs" })] },
          ),
        ],
      },
    ),
  ];
  const destinations = createDestinationRegistry({
    docs: { href: "/docs/", description: "The docs.", allowAgent: true },
  });

  it("put each node's key on the root element of its component, for every one a spec may use", async () => {
    const { actions } = setup();
    const onIssues = vi.fn();
    const screen = await render(
      <SpecRenderer
        spec={everything}
        actions={actions}
        destinations={destinations}
        markNodes
        onIssues={onIssues}
      />,
    );
    expect(onIssues).not.toHaveBeenCalled();
    const marked = [...screen.container.querySelectorAll("[data-uiux-node]")];
    const names = marked.map((element) => element.getAttribute("data-uiux-node"));
    expect(names.sort()).toEqual(specComponents.map(({ id }) => id.replace("uiux.", "")).sort());
    for (const element of marked) {
      expect(element).toHaveClass(`uiux-${element.getAttribute("data-uiux-node")}`);
    }
  });

  it("follow a keyed node that moves, and leave out a node without a key", async () => {
    const { actions } = setup();
    const button = (label: string, key?: string) => ({
      component: "button",
      props: { label },
      ...(key === undefined ? {} : { key }),
    });
    const view = (spec: unknown) => <SpecRenderer spec={spec} actions={actions} markNodes />;
    const screen = await render(view([button("Send", "send"), button("Undo")]));
    const marked = () => [...screen.container.querySelectorAll("[data-uiux-node]")];
    const [send] = marked();
    expect(marked()).toHaveLength(1);
    expect(send).toHaveTextContent("Send");
    await screen.rerender(view([button("Undo"), button("Send", "send")]));
    expect(marked()).toEqual([send]);
  });

  it("are off unless the host asks for them", async () => {
    const { actions } = setup();
    const screen = await render(
      <SpecRenderer spec={everything} actions={actions} destinations={destinations} />,
    );
    await expect.element(screen.getByRole("button", { name: "Send" })).toBeVisible();
    expect(screen.container.querySelector("[data-uiux-node]")).toBeNull();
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
    expect(() => componentsById([copy])).toThrow("uiux.button is registered twice.");
  });

  it("are described with their ids, and Engine components with their aliases", () => {
    const { actions } = setup();
    const description = describeRuntime({ actions, icons: [], components: hosted });
    expect(description.components.map(({ id, alias }) => [id, alias])).toEqual([
      ["uiux.button", "button"],
      ["uiux.input", "input"],
      ["uiux.textarea", "textarea"],
      ["uiux.menu-item", "menu-item"],
      ["uiux.menu", "menu"],
      ["uiux.option", "option"],
      ["uiux.select", "select"],
      ["uiux.checkbox", "checkbox"],
      ["uiux.segment", "segment"],
      ["uiux.segmented-control", "segmented-control"],
      ["uiux.field", "field"],
      ["uiux.link-button", "link-button"],
      ["uiux.toolbar", "toolbar"],
      ["uiux.code-block", "code-block"],
      ["uiux.link", "link"],
      ["uiux.badge", "badge"],
      ["uiux.heading", "heading"],
      ["uiux.text", "text"],
      ["uiux.stack", "stack"],
      ["uiux.disclosure", "disclosure"],
      ["uiux.dialog", "dialog"],
      ["uiux.nav-item", "nav-item"],
      ["uiux.nav-group", "nav-group"],
      ["uiux.nav", "nav"],
      ["uiux.bar", "bar"],
      ["uiux.panel", "panel"],
      ["acme.notice", undefined],
    ]);
  });
});

describe("describeRuntime", () => {
  it("describes components, actions and icons as JSON an agent can use", () => {
    const { actions } = setup();
    const description = describeRuntime({ actions, icons: ["play", "check"] });
    expect(JSON.parse(JSON.stringify(description))).toEqual(description);
    expect(description.components.map((c) => c.name)).toEqual([
      "button",
      "input",
      "textarea",
      "menuItem",
      "menu",
      "option",
      "select",
      "checkbox",
      "segment",
      "segmentedControl",
      "field",
      "linkButton",
      "toolbar",
      "codeBlock",
      "link",
      "badge",
      "heading",
      "text",
      "stack",
      "disclosure",
      "dialog",
      "navItem",
      "navGroup",
      "nav",
      "bar",
      "panel",
    ]);
    const select = description.components.find((c) => c.name === "select");
    expect(select?.events.map((e) => e.name)).toEqual(["valueChange", "openChange"]);
    expect(select?.events[0]?.payload).toEqual({
      type: "object",
      properties: {
        value: {
          type: ["string", "null"],
          description: "The chosen option's value, or null when a reset leaves none chosen.",
        },
      },
      required: ["value"],
      additionalProperties: false,
    });
    expect(select?.state).toMatchObject({
      properties: {
        value: { anyOf: [{ type: ["string", "null"] }, { required: ["shared"] }] },
        open: { anyOf: [{ type: "boolean" }, { required: ["shared"] }] },
      },
    });
    expect(description.components[0]?.events).toEqual([
      expect.objectContaining({ name: "press", payload: { not: {} }, activation: true }),
    ]);
    expect(description.actions).toEqual([
      { name: "analysis.run", description: "Runs the analysis.", allowAgent: true },
    ]);
    expect(description.icons).toEqual({
      defaults: { variant: "line", weight: "regular" },
      available: ["check", "play"],
    });
    expect(JSON.stringify(description.specSchema)).toContain('"enum":["analysis.run"]');
  });

  it("lists every action for a host's own tooling", () => {
    const { actions } = setup();
    const description = describeRuntime({ actions, icons: [], author: "host" });
    expect(description.actions.map(({ name }) => name)).toEqual(["analysis.run", "account.delete"]);
    expect(JSON.stringify(description.specSchema)).toContain(
      '"enum":["analysis.run","account.delete"]',
    );
  });
});
