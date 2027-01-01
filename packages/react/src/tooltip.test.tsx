import "../styles.css";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Button } from "./button.tsx";
import { IconCatalogProvider } from "./icons.tsx";
import { Menu } from "./menu.tsx";
import { MenuItem } from "./menu-item.tsx";
import { Toolbar } from "./toolbar.tsx";
import { Tooltip, type TooltipProps } from "./tooltip.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

function Example({ children, ...props }: Partial<TooltipProps>) {
  return (
    <IconCatalogProvider resolve={() => <svg viewBox="0 0 16 16" aria-hidden="true" />}>
      <button type="button">Before</button>
      <div style={{ padding: 80 }}>
        <Tooltip label="Toggle sidebar" {...props}>
          {children ?? <Button icon="sidebar" />}
        </Tooltip>
      </div>
    </IconCatalogProvider>
  );
}

const popupOf = (container: Element) =>
  container.querySelector('[data-uiux-part="popup"]') as HTMLElement;
const shown = (container: Element) => popupOf(container).matches(":popover-open");

describe("Tooltip", () => {
  it("names a control that has only an icon, once", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const screen = await render(<Example />);
    const button = screen.getByRole("button", { name: "Toggle sidebar" });
    await expect.element(button).toBeVisible();
    expect(button.element().hasAttribute("aria-describedby")).toBe(false);
    expect(error).not.toHaveBeenCalled();
    expect((await axe.run(screen.container)).violations.map(({ id }) => id)).toEqual([]);
  });

  it("describes a control that has another name", async () => {
    const screen = await render(
      <Example label="Opens in a new window">
        <Button label="Preview" />
      </Example>,
    );
    const button = screen.getByRole("button", { name: "Preview" }).element();
    expect(button.getAttribute("aria-describedby")).toBe(popupOf(screen.container).id);
  });

  it("shows at once on keyboard focus, and hides on blur", async () => {
    const onOpenChange = vi.fn();
    const screen = await render(<Example onOpenChange={onOpenChange} />);
    (screen.getByText("Before").element() as HTMLElement).focus();
    await userEvent.keyboard("{Tab}");
    // WebKit's Tab may skip buttons, so the focus is placed after a key was used.
    (screen.getByRole("button", { name: "Toggle sidebar" }).element() as HTMLElement).focus();
    await expect.poll(() => shown(screen.container)).toBe(true);
    (screen.getByText("Before").element() as HTMLElement).focus();
    await expect.poll(() => shown(screen.container)).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[{ open: true }], [{ open: false }]]);
  });

  it("shows as the pointer enters, one at a time", async () => {
    const screen = await render(
      <IconCatalogProvider resolve={() => <svg viewBox="0 0 16 16" aria-hidden="true" />}>
        <Tooltip label="Add">
          <Button icon="plus" />
        </Tooltip>
        <Tooltip label="Search">
          <Button icon="search" />
        </Tooltip>
      </IconCatalogProvider>,
    );
    const [add, search] = [...screen.container.querySelectorAll(".uiux-tooltip")];
    if (!add || !search) throw new Error("Two tooltips were expected.");
    const enter = (element: Element) =>
      element.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
    enter(add);
    await expect.poll(() => shown(add), { timeout: 100 }).toBe(true);
    enter(search);
    await expect.poll(() => [shown(add), shown(search)], { timeout: 100 }).toEqual([false, true]);
  });

  it("stays while it's on the name, and hides after", async () => {
    const screen = await render(<Example />);
    await userEvent.hover(screen.getByRole("button", { name: "Toggle sidebar" }));
    await expect.poll(() => shown(screen.container)).toBe(true);
    const popup = popupOf(screen.container);
    const button = screen.getByRole("button", { name: "Toggle sidebar" }).element();
    const gap = popup.getBoundingClientRect().top - button.getBoundingClientRect().bottom;
    expect(gap).toBeCloseTo(4, 0);
    await userEvent.hover(popup);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(shown(screen.container)).toBe(true);
    await userEvent.hover(screen.getByText("Before"));
    await expect.poll(() => shown(screen.container)).toBe(false);
  });

  it("hides on Escape without the key reaching what is around it", async () => {
    const onKeyDown = vi.fn();
    const screen = await render(
      // biome-ignore lint/a11y/noStaticElementInteractions: a parent that listens, as a dialog does
      <div onKeyDown={onKeyDown}>
        <Example defaultOpen />
      </div>,
    );
    expect(shown(screen.container)).toBe(true);
    (screen.getByText("Before").element() as HTMLElement).focus();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => shown(screen.container)).toBe(false);
    expect(onKeyDown).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });

  it("hides on a press, which still reaches the control", async () => {
    const onPress = vi.fn();
    const screen = await render(
      <Example defaultOpen>
        <Button icon="sidebar" onPress={onPress} />
      </Example>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Toggle sidebar" }));
    expect(onPress).toHaveBeenCalledTimes(1);
    await expect.poll(() => shown(screen.container)).toBe(false);
  });

  it("leaves an open menu open", async () => {
    const screen = await render(
      <IconCatalogProvider resolve={() => <svg viewBox="0 0 16 16" aria-hidden="true" />}>
        <Menu label="Actions" defaultOpen>
          <MenuItem value="a" label="Duplicate" />
        </Menu>
        <Tooltip label="Add" defaultOpen>
          <Button icon="plus" />
        </Tooltip>
      </IconCatalogProvider>,
    );
    expect(shown(screen.container)).toBe(true);
    await expect.element(screen.getByRole("menuitem", { name: "Duplicate" })).toBeVisible();
  });

  it("is an item of a toolbar", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const screen = await render(
      <IconCatalogProvider resolve={() => <svg viewBox="0 0 16 16" aria-hidden="true" />}>
        <Toolbar accessibleLabel="Tools">
          <Tooltip label="Add">
            <Button icon="plus" />
          </Tooltip>
          <Tooltip label="Search">
            <Button icon="search" />
          </Tooltip>
        </Toolbar>
      </IconCatalogProvider>,
    );
    const add = screen.getByRole("button", { name: "Add" }).element() as HTMLElement;
    const search = screen.getByRole("button", { name: "Search" }).element() as HTMLElement;
    expect([add.tabIndex, search.tabIndex]).toEqual([0, -1]);
    add.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(search);
    expect(error).not.toHaveBeenCalled();
  });
});
