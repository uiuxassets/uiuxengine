import "../../styles.css";
import { IconPlay } from "@uiuxicons/react/icons/play";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { IconCatalogProvider } from "../icons.tsx";
import { createActionRegistry, describeRuntime, SpecRenderer } from "./index.ts";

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
    expect(await actions.dispatch("analysis.run", { source: "agent", payload: 1 })).toEqual({
      ok: true,
    });
    expect(run).toHaveBeenCalledWith({ source: "agent", payload: 1 });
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

describe("describeRuntime", () => {
  it("describes components, actions and icons as JSON an agent can use", () => {
    const { actions } = setup();
    const description = describeRuntime({ actions, icons: ["play", "check"] });
    expect(JSON.parse(JSON.stringify(description))).toEqual(description);
    expect(description.components.map((c) => c.name)).toEqual(["button"]);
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
