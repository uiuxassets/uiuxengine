import "../styles.css";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Button } from "./button.tsx";
import { Field } from "./field.tsx";
import { Menu } from "./menu.tsx";
import { MenuItem } from "./menu-item.tsx";
import { Option } from "./option.tsx";
import { Select } from "./select.tsx";
import { Toolbar } from "./toolbar.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

function Stage({
  buttons = ["Run", "Reset"],
  disabled = [],
  dir,
}: {
  buttons?: string[];
  disabled?: string[];
  dir?: "ltr" | "rtl";
}) {
  return (
    <div dir={dir} style={{ padding: 40 }}>
      <Toolbar accessibleLabel="Stage">
        <Field label="Color mode">
          <Select defaultValue="light">
            <Option value="light" label="Light" />
            <Option value="dark" label="Dark" />
          </Select>
        </Field>
        <Menu label="More">
          <MenuItem value="copy" label="Copy" />
          <MenuItem value="share" label="Share" />
        </Menu>
        {buttons.map((label) => (
          <Button key={label} label={label} disabled={disabled.includes(label)} />
        ))}
      </Toolbar>
    </div>
  );
}

async function renderStage(props: Parameters<typeof Stage>[0] = {}) {
  const screen = await render(<Stage {...props} />);
  const select = screen.getByRole("combobox", { name: "Color mode" }).element() as HTMLElement;
  const menu = screen.getByRole("button", { name: "More" }).element() as HTMLElement;
  const button = (name: string) =>
    screen.getByRole("button", { name }).element() as HTMLButtonElement;
  const stops = () =>
    [...screen.container.querySelectorAll<HTMLElement>('[tabindex="0"]')].filter(
      (element) => element.closest(".uiux-toolbar") !== null,
    );
  return { screen, select, menu, button, stops };
}

describe("Toolbar", () => {
  it("is a named toolbar with one tab stop, and no axe violations", async () => {
    const { screen, select, menu, button, stops } = await renderStage();
    expect(screen.getByRole("toolbar", { name: "Stage" }).element()).toBeTruthy();
    expect(stops()).toEqual([select]);
    expect([menu.tabIndex, button("Run").tabIndex, button("Reset").tabIndex]).toEqual([-1, -1, -1]);
    const results = await axe.run(screen.container);
    expect(results.violations.map(({ id }) => id)).toEqual([]);
  });

  it("keeps a Select at its own width, on its own or in a Field, beside the other items", async () => {
    const screen = await render(
      <div style={{ width: 600 }}>
        <Toolbar accessibleLabel="Stage">
          <Select accessibleLabel="Width">
            <Option value="full" label="Full width" />
          </Select>
          <Field label="Density">
            <Select>
              <Option value="compact" label="Compact" />
            </Select>
          </Field>
          <Button label="Reset" />
        </Toolbar>
      </div>,
    );
    const at = (role: "combobox" | "button", name: string) =>
      screen.getByRole(role, { name }).element().getBoundingClientRect();
    expect([at("combobox", "Width").width, at("combobox", "Density").width]).toEqual([160, 160]);
    expect(at("button", "Reset").bottom).toBe(at("combobox", "Width").bottom);
    // The Field's row doesn't size the Select inside it.
    expect(at("combobox", "Density").height).toBe(at("combobox", "Width").height);
  });

  it("moves between items with ArrowLeft and ArrowRight, wrapping, and to the ends with Home and End", async () => {
    const { select, menu, button, stops } = await renderStage();
    select.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(menu);
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(document.activeElement).toBe(button("Reset"));
    expect(stops()).toEqual([button("Reset")]);
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(select);
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(button("Reset"));
    await userEvent.keyboard("{Home}");
    expect(document.activeElement).toBe(select);
    menu.focus();
    await userEvent.keyboard("{End}");
    expect(document.activeElement).toBe(button("Reset"));
    await userEvent.keyboard("{Home}");
    expect(document.activeElement).toBe(select);
  });

  it("skips a disabled button", async () => {
    const { menu, button } = await renderStage({ disabled: ["Run"] });
    menu.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(button("Reset"));
  });

  it("follows the reading direction in right-to-left text", async () => {
    const { select, menu } = await renderStage({ dir: "rtl" });
    select.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(menu);
  });

  it("keeps the tab stop on the item focused last", async () => {
    const { button, stops } = await renderStage();
    button("Run").focus();
    expect(stops()).toEqual([button("Run")]);
    button("Run").blur();
    expect(stops()).toEqual([button("Run")]);
  });

  // WebKit on macOS moves Tab to buttons only when the system's "Press Tab to highlight each item" is on.
  it.skipIf(server.browser === "webkit")(
    "is one Tab stop, returning to the item focused last",
    async () => {
      const screen = await render(
        <div>
          <Stage />
          <button type="button">After</button>
        </div>,
      );
      const run = screen.getByRole("button", { name: "Run" }).element() as HTMLElement;
      run.focus();
      await userEvent.tab();
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "After" }).element());
      await userEvent.tab({ shift: true });
      expect(document.activeElement).toBe(run);
    },
  );

  it("leaves ArrowUp, ArrowDown and Enter to a closed select, which open it", async () => {
    const { screen, select } = await renderStage();
    select.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(() => select.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(select);
    expect(screen.getByRole("listbox").element()).toBeTruthy();
  });

  it("leaves every key to an open select", async () => {
    const { select } = await renderStage();
    select.focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.poll(() => select.getAttribute("aria-expanded")).toBe("true");
    await userEvent.keyboard("{ArrowRight}{End}");
    expect(document.activeElement).toBe(select);
    expect(select.getAttribute("aria-expanded")).toBe("true");
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => select.getAttribute("aria-expanded")).toBe("false");
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).not.toBe(select);
  });

  it("leaves ArrowDown to a menu's trigger, and every key to an open menu", async () => {
    const { screen, menu } = await renderStage();
    menu.focus();
    await userEvent.keyboard("{ArrowDown}");
    const copy = screen.getByRole("menuitem", { name: "Copy" }).element();
    await expect.poll(() => document.activeElement).toBe(copy);
    await userEvent.keyboard("{ArrowRight}{ArrowLeft}{Home}");
    expect(document.activeElement).toBe(copy);
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => document.activeElement).toBe(menu);
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(
      screen.getByRole("combobox", { name: "Color mode" }).element(),
    );
  });

  it("leaves Enter and Space to a button", async () => {
    const onPress = vi.fn();
    const screen = await render(
      <Toolbar accessibleLabel="Stage">
        <Button label="Run" onPress={onPress} />
        <Button label="Reset" />
      </Toolbar>,
    );
    const run = screen.getByRole("button", { name: "Run" }).element() as HTMLElement;
    run.focus();
    await userEvent.keyboard("{Enter} ");
    expect(onPress).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(run);
  });

  it("moves focus to the item at its place when the focused one is removed, else the one before", async () => {
    const { screen, button, stops } = await renderStage({ buttons: ["Run", "Copy", "Reset"] });
    button("Copy").focus();
    await screen.rerender(<Stage buttons={["Run", "Reset"]} />);
    await expect.poll(() => document.activeElement).toBe(button("Reset"));
    expect(stops()).toEqual([button("Reset")]);
    await screen.rerender(<Stage buttons={["Run"]} />);
    await expect.poll(() => document.activeElement).toBe(button("Run"));
  });

  it("keeps the tab stop where it was when items are added and reordered", async () => {
    const { screen, button, stops } = await renderStage();
    button("Reset").focus();
    await screen.rerender(<Stage buttons={["Reset", "Run", "Save"]} />);
    expect(stops()).toEqual([button("Reset")]);
    expect(document.activeElement).toBe(button("Reset"));
  });

  it("puts the tab stop on the first enabled item when the item focused last is disabled", async () => {
    const { screen, select, button, stops } = await renderStage();
    button("Run").focus();
    button("Run").blur();
    await screen.rerender(<Stage disabled={["Run"]} />);
    await expect.poll(() => stops()).toEqual([select]);
  });

  it("asks for a name, and reports children it can't take", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await render(
      <Toolbar>
        <Button label="Run" />
        <input aria-label="Search" />
      </Toolbar>,
    );
    const messages = error.mock.calls.map(([message]) => String(message));
    expect(messages).toContain(
      "[uiuxengine] <Toolbar> has no accessible name. Set accessibleLabel or aria-labelledby.",
    );
    expect(messages).toContain(
      "[uiuxengine] <Toolbar> 1 children aren't a <Button>, a <Select>, a <Menu>, a <Tooltip> around a <Button> or a <Field> around a <Select>.",
    );
  });
});
