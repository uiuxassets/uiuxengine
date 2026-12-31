import "../../styles.css";
import type { SpecAuthor } from "@uiuxengine/core";
import { settingsActions, settingsScreen } from "@uiuxengine/fixtures";
import { StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { createActionRegistry, SpecRenderer } from "./index.ts";

function setup() {
  const save = vi.fn();
  const close = vi.fn();
  const actions = createActionRegistry({
    "settings.save": { ...settingsActions["settings.save"], handler: save },
    "account.requestClose": { allowAgent: true, handler: close },
  });
  const view = (spec: unknown, author: SpecAuthor = "agent") => (
    <StrictMode>
      <SpecRenderer
        spec={spec}
        actions={actions}
        author={author}
        fallback={(issues) => <p>{JSON.stringify(issues)}</p>}
      />
    </StrictMode>
  );
  return { save, close, view };
}

const stack = (shared: object, ...items: unknown[]) => ({
  component: "stack",
  shared,
  slots: { items },
});
const input = (label: string, name: string, extra: object = {}) => ({
  component: "input",
  props: { accessibleLabel: label },
  state: { value: { shared: name } },
  ...extra,
});
const button = (label: string, press: object) => ({
  component: "button",
  props: { label },
  events: { press },
});
const dialog = {
  component: "dialog",
  props: { title: "Sure?" },
  state: { open: { shared: "open" } },
};

describe("the settings screen", () => {
  it("sends what its fields hold, and opens and closes its dialog", async () => {
    const { save, close, view } = setup();
    const screen = await render(view(settingsScreen));
    await expect.element(screen.getByRole("heading", { name: "Account", level: 2 })).toBeVisible();

    await userEvent.fill(screen.getByRole("textbox", { name: "Email" }), "grace@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(save).toHaveBeenCalledExactlyOnceWith({
      source: "human",
      author: "agent",
      payload: { email: "grace@example.com", plan: "team" },
    });

    const element = screen.container.querySelector("dialog");
    expect(element?.open).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Close account" }));
    await expect.element(screen.getByRole("dialog", { name: "Close your account?" })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(element?.open).toBe(false));

    await userEvent.click(screen.getByRole("button", { name: "Close account" }));
    await userEvent.click(screen.getByRole("button", { name: "Request closure" }));
    await vi.waitFor(() => expect(element?.open).toBe(false));
    expect(close).toHaveBeenCalledExactlyOnceWith({
      source: "human",
      author: "agent",
      payload: undefined,
    });
  });
});

describe("shared state", () => {
  it("changes every node that follows it", async () => {
    const { view } = setup();
    const spec = stack({ email: "a" }, input("One", "email"), input("Two", "email"));
    const screen = await render(view(spec));
    await userEvent.fill(screen.getByRole("textbox", { name: "One" }), "b");
    await expect.element(screen.getByRole("textbox", { name: "Two" })).toHaveValue("b");
  });

  it("is read before the same event sets it", async () => {
    const { save, view } = setup();
    const press = {
      action: "settings.save",
      payload: { email: { shared: "email" }, plan: { shared: "plan" } },
      set: { email: "" },
    };
    const spec = stack({ email: "a", plan: null }, input("Email", "email"), button("Send", press));
    const screen = await render(view(spec));
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(save.mock.calls[0]?.[0].payload).toEqual({ email: "a", plan: null });
    await expect.element(screen.getByRole("textbox", { name: "Email" })).toHaveValue("");
  });

  it("gives an event's own change to the payload the same event sends", async () => {
    const { save, view } = setup();
    const valueChange = {
      action: "settings.save",
      payload: { email: { shared: "email" }, plan: { shared: "email" } },
    };
    const spec = stack({ email: "" }, input("Email", "email", { events: { valueChange } }));
    const screen = await render(view(spec));
    await userEvent.type(screen.getByRole("textbox", { name: "Email" }), "x");
    expect(save.mock.calls[0]?.[0].payload).toEqual({ email: "x", plan: "x" });
  });

  it("stays apart in two copies of the same part", async () => {
    const { view } = setup();
    const part = (label: string) => stack({ email: "" }, input(label, "email"));
    const screen = await render(view([part("One"), part("Two")]));
    await userEvent.fill(screen.getByRole("textbox", { name: "One" }), "b");
    await expect.element(screen.getByRole("textbox", { name: "Two" })).toHaveValue("");
  });

  it("is kept by a new spec until its first value changes, and by a rejected one", async () => {
    const { view } = setup();
    const spec = (email: string, ...more: unknown[]) =>
      stack({ email }, input("Email", "email"), ...more);
    const screen = await render(view(spec("a")));
    const field = screen.getByRole("textbox", { name: "Email" });
    await userEvent.fill(field, "typed");
    await screen.rerender(view(spec("a", { component: "text", props: { text: "New" } })));
    await expect.element(field).toHaveValue("typed");
    await screen.rerender(view({ component: "nothing" }));
    await screen.rerender(view(spec("a")));
    await expect.element(field).toHaveValue("typed");
    await screen.rerender(view(spec("b")));
    await expect.element(field).toHaveValue("b");
  });

  it("isn't also held by the node that follows it", async () => {
    const { view } = setup();
    const screen = await render(view(stack({ email: "a" }, input("Email", "email"))));
    const field = screen.getByRole("textbox", { name: "Email" });
    await userEvent.fill(field, "typed");
    const own = { component: "input", props: { accessibleLabel: "Email" } };
    await screen.rerender(view(stack({ email: "a" }, own)));
    await expect.element(field).toHaveValue("");
  });
});

describe("a dialog a later spec attaches", () => {
  const press = button("Continue", { set: { open: true } });
  const opened = (container: Element) => container.querySelector("dialog")?.open;

  it("starts closed in an agent's spec, though the name is already true", async () => {
    const { view } = setup();
    const screen = await render(view(stack({ open: false }, press)));
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await screen.rerender(view(stack({ open: false }, press, dialog)));
    expect(opened(screen.container)).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await vi.waitFor(() => expect(opened(screen.container)).toBe(true));
  });

  it("stays open when a new spec changes what it holds", async () => {
    const { view } = setup();
    const screen = await render(view(stack({ open: false }, press, dialog)));
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await vi.waitFor(() => expect(opened(screen.container)).toBe(true));
    const content = [{ component: "text", props: { text: "More" } }];
    await screen.rerender(view(stack({ open: false }, press, { ...dialog, slots: { content } })));
    await expect.element(screen.getByText("More")).toBeVisible();
    expect(opened(screen.container)).toBe(true);
  });

  it("opens at once in a host's spec", async () => {
    const { view } = setup();
    const screen = await render(view(stack({ open: true }, dialog), "host"));
    await vi.waitFor(() => expect(opened(screen.container)).toBe(true));
  });
});
