import "../styles.css";
import { describe, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Dialog } from "./dialog.tsx";
import { Menu } from "./menu.tsx";
import { MenuItem } from "./menu-item.tsx";
import { Option } from "./option.tsx";
import { Select } from "./select.tsx";

/**
 * A page in light with a dark, compact region, as a documentation stage or an app's
 * dark panel has. Each probe paints one token, so the test compares what the region resolves.
 */
function Page({ children }: { children: React.ReactNode }) {
  return (
    <div data-uiux-color-mode="light" data-uiux-density="standard">
      <div data-testid="light-probe" style={{ background: "var(--uiux-color-backdrop)" }} />
      <div data-uiux-color-mode="dark" data-uiux-density="compact">
        <div data-testid="dark-probe" style={{ background: "var(--uiux-color-backdrop)" }} />
        {children}
      </div>
    </div>
  );
}

const value = (element: Element, property: string, pseudo?: string) =>
  getComputedStyle(element, pseudo).getPropertyValue(property).trim();
const probe = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement;

describe("overlays in a region with its own modes", () => {
  it("draw a Select's list in the top layer with the region's color mode and density", async () => {
    const screen = await render(
      <Page>
        <Select accessibleLabel="Fruit">
          <Option value="apple" label="Apple" />
        </Select>
      </Page>,
    );
    const trigger = screen.getByRole("combobox", { name: "Fruit" });
    await userEvent.click(trigger);
    const list = document.getElementById(
      trigger.element().getAttribute("aria-controls") ?? "",
    ) as HTMLElement;
    await expect.poll(() => list.matches(":popover-open")).toBe(true);
    const region = probe("dark-probe");
    expect(value(list, "--uiux-color-bg-surface")).toBe(value(region, "--uiux-color-bg-surface"));
    expect(value(list, "--uiux-color-bg-surface")).not.toBe(
      value(probe("light-probe"), "--uiux-color-bg-surface"),
    );
    expect(value(list, "--uiux-control-height-md")).toBe(value(region, "--uiux-control-height-md"));
  });

  it("draw a Menu in the top layer with the region's color mode", async () => {
    const screen = await render(
      <Page>
        <Menu label="Actions">
          <MenuItem value="rename" label="Rename" />
        </Menu>
      </Page>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Actions" }));
    const menu = screen.getByRole("menu").element() as HTMLElement;
    await expect.poll(() => menu.matches(":popover-open")).toBe(true);
    expect(value(menu, "--uiux-color-bg-surface")).toBe(
      value(probe("dark-probe"), "--uiux-color-bg-surface"),
    );
  });

  it("draw a modal Dialog's backdrop in the region's color mode", async () => {
    await render(
      <Page>
        <Dialog title="Rename" open onOpenChange={() => {}} />
      </Page>,
    );
    const dialog = document.querySelector("dialog") as HTMLDialogElement;
    await expect.poll(() => dialog.matches(":modal")).toBe(true);
    const backdrop = getComputedStyle(dialog, "::backdrop").backgroundColor;
    expect(backdrop).toBe(getComputedStyle(probe("dark-probe")).backgroundColor);
    expect(backdrop).not.toBe(getComputedStyle(probe("light-probe")).backgroundColor);
  });
});
