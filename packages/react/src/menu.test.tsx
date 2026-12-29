import "../styles.css";
import { IconEllipsisHorizontal } from "@uiuxicons/react/icons/ellipsis-horizontal";
import axe from "axe-core";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Menu, type MenuProps } from "./menu.tsx";
import { MenuItem } from "./menu-item.tsx";
import { Option } from "./option.tsx";
import { Select } from "./select.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

const commands = [
  { value: "duplicate", label: "Duplicate" },
  { value: "rename", label: "Rename…" },
  { value: "archive", label: "Archive", disabled: true },
  { value: "delete", label: "Delete" },
];

function Actions(props: Partial<MenuProps>) {
  return (
    <Menu label="Actions" {...props}>
      {commands.map((command) => (
        <MenuItem key={command.value} {...command} />
      ))}
    </Menu>
  );
}

async function renderMenu(props: Partial<MenuProps> = {}) {
  const screen = await render(
    <div data-uiux-color-mode="light" style={{ padding: 40 }}>
      <p>Outside</p>
      <Actions {...props} />
      <input aria-label="After" />
    </div>,
  );
  const trigger = screen.getByRole("button", { name: "Actions" });
  const element = trigger.element() as HTMLButtonElement;
  const list = () => document.getElementById(element.getAttribute("aria-controls") ?? "");
  const isOpen = () => list()?.matches(":popover-open") ?? false;
  const focused = () => document.activeElement?.textContent ?? null;
  return { screen, trigger, element, list, isOpen, focused };
}

/** A menu whose Rename item opens a modal dialog. */
function WithDialog() {
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);
  return (
    <div data-uiux-color-mode="light">
      <Actions onItemPress={() => dialog?.showModal()} />
      <dialog ref={setDialog} aria-label="Rename">
        <button type="button" onClick={() => dialog?.close()}>
          Done
        </button>
      </dialog>
    </div>
  );
}

/** Actions inside a parent whose hidden button renders it again. */
function RenderingParent() {
  const [count, setCount] = useState(0);
  return (
    <div data-uiux-color-mode="light">
      <Actions />
      <output>{count}</output>
      <button type="button" hidden onClick={() => setCount((n) => n + 1)}>
        Render
      </button>
    </div>
  );
}

describe("Menu", () => {
  it("is a menu button that names its menu, and has no axe violations closed or open", async () => {
    const { screen, trigger, element, list, isOpen } = await renderMenu();
    await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
    await expect.element(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(element.tagName).toBe("BUTTON");
    expect(element.classList.contains("uiux-button")).toBe(true);
    expect(list()?.getAttribute("role")).toBe("menu");
    expect(list()?.getAttribute("aria-labelledby")).toBe(element.id);
    expect((await axe.run(screen.container)).violations.map(({ id }) => id)).toEqual([]);
    element.focus();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
    const items = [...(list()?.querySelectorAll('[role="menuitem"]') ?? [])];
    expect(items.map((item) => [item.tagName, item.getAttribute("tabindex")])).toEqual(
      commands.map(() => ["BUTTON", "-1"]),
    );
    expect(items[2]?.getAttribute("aria-disabled")).toBe("true");
    expect((await axe.run(screen.container)).violations.map(({ id }) => id)).toEqual([]);
  });

  it("opens by key at the first or last item, and moves with wrapping through disabled items", async () => {
    const { element, isOpen, focused } = await renderMenu();
    element.focus();
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(focused()).toBe("Duplicate"));
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(focused()).toBe("Archive");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(focused()).toBe("Duplicate");
    await userEvent.keyboard("{ArrowUp}");
    expect(focused()).toBe("Delete");
    await userEvent.keyboard("{Home}");
    expect(focused()).toBe("Duplicate");
    await userEvent.keyboard("{End}");
    expect(focused()).toBe("Delete");
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    await userEvent.keyboard("{ArrowUp}");
    await vi.waitFor(() => expect(focused()).toBe("Delete"));
  });

  it("opens on Space and stays open when the key comes up", async () => {
    const { element, isOpen, focused } = await renderMenu();
    element.focus();
    await userEvent.keyboard(" ");
    await vi.waitFor(() => expect(focused()).toBe("Duplicate"));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(isOpen()).toBe(true);
  });

  it("types ahead to the next item that starts with the typed text, disabled ones too", async () => {
    const { element, focused } = await renderMenu();
    element.focus();
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(focused()).toBe("Duplicate"));
    await userEvent.keyboard("a");
    expect(focused()).toBe("Archive");
    await new Promise((resolve) => setTimeout(resolve, 600));
    await userEvent.keyboard("d");
    expect(focused()).toBe("Delete");
  });

  it("focuses the trigger, reports the item and then asks to close when an item is pressed", async () => {
    const order: string[] = [];
    const { element, isOpen } = await renderMenu({
      onItemPress: ({ value }) =>
        order.push(`press ${value} ${document.activeElement === element ? "on trigger" : ""}`),
      onOpenChange: ({ open }) => order.push(`open ${open}`),
    });
    element.focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    expect(order).toEqual(["open true", "press rename on trigger", "open false"]);
    expect(document.activeElement).toBe(element);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(isOpen()).toBe(false);
  });

  it("presses an item with Space without opening the menu again", async () => {
    const onItemPress = vi.fn();
    const { element, isOpen } = await renderMenu({ onItemPress });
    element.focus();
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    await userEvent.keyboard(" ");
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(isOpen()).toBe(false);
    expect(onItemPress).toHaveBeenCalledExactlyOnceWith({ value: "duplicate" });
  });

  it("does nothing when a disabled item is pressed, by key or pointer", async () => {
    const onItemPress = vi.fn();
    const { screen, element, isOpen, focused } = await renderMenu({ onItemPress });
    element.focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(focused()).toBe("Archive");
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    await screen.getByRole("menuitem", { name: "Archive" }).click({ force: true });
    expect(onItemPress).not.toHaveBeenCalled();
    expect(isOpen()).toBe(true);
  });

  it("closes on Escape with focus on the trigger, and Escape doesn't reach the page", async () => {
    const onKeyDown = vi.fn();
    window.addEventListener("keydown", onKeyDown);
    const { element, isOpen, focused } = await renderMenu();
    element.focus();
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(focused()).toBe("Duplicate"));
    onKeyDown.mockClear();
    await userEvent.keyboard("{Escape}");
    window.removeEventListener("keydown", onKeyDown);
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    expect(document.activeElement).toBe(element);
    expect(onKeyDown).not.toHaveBeenCalled();
  });

  it("closes on Tab and lets focus move on past the trigger", async () => {
    const { screen, element, isOpen, focused } = await renderMenu();
    element.focus();
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(focused()).toBe("Duplicate"));
    await userEvent.keyboard("{Tab}");
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "After" }).element());
  });

  it("opens on a click at the first item, follows the pointer, and presses an item on click", async () => {
    const onItemPress = vi.fn();
    const { screen, trigger, element, isOpen, focused } = await renderMenu({ onItemPress });
    await trigger.click();
    await vi.waitFor(() => expect(focused()).toBe("Duplicate"));
    await screen.getByRole("menuitem", { name: "Delete" }).hover();
    await vi.waitFor(() => expect(focused()).toBe("Delete"));
    await screen.getByRole("menuitem", { name: "Delete" }).click();
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    expect(onItemPress).toHaveBeenCalledExactlyOnceWith({ value: "delete" });
    expect(document.activeElement).toBe(element);
  });

  it("closes on a second click on the trigger, with focus on the trigger", async () => {
    const { trigger, element, isOpen, focused } = await renderMenu();
    await trigger.click();
    await vi.waitFor(() => expect(focused()).toBe("Duplicate"));
    await trigger.click();
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    expect(document.activeElement).toBe(element);
  });

  it("closes without pressing anything on a click outside it", async () => {
    const onItemPress = vi.fn();
    const onOpenChange = vi.fn();
    const { screen, trigger, isOpen, focused } = await renderMenu({ onItemPress, onOpenChange });
    await trigger.click();
    await vi.waitFor(() => expect(focused()).toBe("Duplicate"));
    await screen.getByText("Outside").click();
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    expect(onItemPress).not.toHaveBeenCalled();
    expect(onOpenChange.mock.calls).toEqual([[{ open: true }], [{ open: false }]]);
  });

  it("stays shown with focus on the trigger when the host refuses to close, and opens again by key", async () => {
    const onItemPress = vi.fn();
    const onOpenChange = vi.fn();
    const { element, isOpen, focused } = await renderMenu({
      open: true,
      onItemPress,
      onOpenChange,
    });
    await vi.waitFor(() => expect(focused()).toBe("Duplicate"));
    await userEvent.keyboard("{Enter}");
    expect(onItemPress).toHaveBeenCalledExactlyOnceWith({ value: "duplicate" });
    expect(onOpenChange.mock.calls).toEqual([[{ open: false }]]);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(isOpen()).toBe(true);
    expect(document.activeElement).toBe(element);
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(focused()).toBe("Duplicate"));
  });

  it("returns focus to its trigger when a dialog opened from an item closes", async () => {
    const screen = await render(<WithDialog />);
    const trigger = screen.getByRole("button", { name: "Actions" });
    await trigger.click();
    await screen.getByRole("menuitem", { name: "Rename…" }).click();
    const done = screen.getByRole("button", { name: "Done" });
    await vi.waitFor(() => expect(document.activeElement).toBe(done.element()));
    await done.click();
    await vi.waitFor(() => expect(document.activeElement).toBe(trigger.element()));
  });

  it("can't be opened while disabled, and asks to close when it becomes disabled while open", async () => {
    const onOpenChange = vi.fn();
    const { screen, element } = await renderMenu({ disabled: true });
    const isOpen = () => document.querySelector(".uiux-menu > :popover-open") !== null;
    expect(element.disabled).toBe(true);
    await screen.rerender(
      <div data-uiux-color-mode="light">
        <Actions key="open" defaultOpen onOpenChange={onOpenChange} />
      </div>,
    );
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    await screen.rerender(
      <div data-uiux-color-mode="light">
        <Actions key="open" defaultOpen disabled onOpenChange={onOpenChange} />
      </div>,
    );
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    expect(onOpenChange).toHaveBeenCalledWith({ open: false });
  });

  /** Renders a Menu in a disabled fieldset next to a disabled one, for comparison. */
  async function renderInDisabledFieldset(props: Partial<MenuProps> = {}) {
    const screen = await render(
      <form data-uiux-color-mode="light">
        <fieldset disabled>
          <Actions {...props} />
        </fieldset>
        <Menu label="Reference" disabled>
          <MenuItem value="a" label="A" />
        </Menu>
      </form>,
    );
    const trigger = screen.getByRole("button", { name: "Actions" }).element() as HTMLElement;
    const reference = screen.getByRole("button", { name: "Reference" }).element() as HTMLElement;
    const isOpen = () =>
      document
        .getElementById(trigger.getAttribute("aria-controls") ?? "")
        ?.matches(":popover-open");
    return { screen, trigger, reference, isOpen };
  }

  it("is natively disabled by a disabled fieldset, and looks it", async () => {
    const { trigger, reference } = await renderInDisabledFieldset();
    expect(trigger.matches(":disabled")).toBe(true);
    await vi.waitFor(() => expect(trigger).toHaveAttribute("data-uiux-disabled"));
    expect(getComputedStyle(trigger).backgroundColor).toBe(
      getComputedStyle(reference).backgroundColor,
    );
  });

  it("doesn't open in a disabled fieldset, and asks to close", async () => {
    const onOpenChange = vi.fn();
    const { isOpen } = await renderInDisabledFieldset({ defaultOpen: true, onOpenChange });
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith({ open: false }));
    expect(isOpen()).toBe(false);
  });

  it("can be opened again once its fieldset is enabled", async () => {
    const { screen, trigger, isOpen } = await renderInDisabledFieldset();
    screen.container.querySelector("fieldset")?.removeAttribute("disabled");
    await vi.waitFor(() => expect(trigger).not.toHaveAttribute("data-uiux-disabled"));
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    await vi.waitFor(() => expect(isOpen()).toBe(true));
  });

  it("moves no focus when its parent renders again while it's open", async () => {
    const screen = await render(<RenderingParent />);
    const trigger = screen.getByRole("button", { name: "Actions" }).element() as HTMLElement;
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(document.activeElement?.textContent).toBe("Duplicate"));
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    const render_ = screen.container.querySelector("button[hidden]") as HTMLButtonElement;
    for (let n = 0; n < 3; n += 1) render_.click();
    await expect.element(screen.getByText("3")).toBeInTheDocument();
    expect(focus).not.toHaveBeenCalled();
    expect(document.activeElement?.textContent).toBe("Duplicate");
  });

  it("shows a forced open list in place, 4px below its trigger and lined up with it", async () => {
    const { element, list } = await renderMenu({ "data-uiux-open": "" } as Partial<MenuProps>);
    const panel = list();
    expect(panel?.hasAttribute("popover")).toBe(false);
    const trigger = element.getBoundingClientRect();
    const box = panel?.getBoundingClientRect();
    expect(box?.top).toBeCloseTo(trigger.bottom + 4, 0);
    expect(box?.left).toBeCloseTo(trigger.left, 0);
  });

  it("has an icon-only trigger named by its accessibleLabel", async () => {
    const screen = await render(
      <div data-uiux-color-mode="light">
        <Menu
          icon={IconEllipsisHorizontal}
          accessibleLabel="More actions"
          variant="ghost"
          size="sm"
        >
          <MenuItem value="a" label="A" />
        </Menu>
      </div>,
    );
    const trigger = screen.getByRole("button", { name: "More actions" });
    await expect.element(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger.element().querySelector('[data-uiux-part="icon"] svg')).not.toBeNull();
    expect(trigger.element().hasAttribute("data-uiux-label")).toBe(false);
  });

  it("and a select displace each other", async () => {
    const screen = await render(
      <div data-uiux-color-mode="light">
        <Select accessibleLabel="Fruit">
          <Option value="apple" label="Apple" />
        </Select>
        <Actions />
      </div>,
    );
    const menu = screen.getByRole("button", { name: "Actions" });
    const select = screen.getByRole("combobox", { name: "Fruit" });
    await menu.click();
    await expect.element(menu).toHaveAttribute("aria-expanded", "true");
    await select.click();
    await expect.element(select).toHaveAttribute("aria-expanded", "true");
    await expect.element(menu).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelectorAll(":popover-open")).toHaveLength(1);
  });

  it("leaves nothing open when it's removed while open", async () => {
    const { screen, isOpen } = await renderMenu({ defaultOpen: true });
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    await screen.rerender(<div data-uiux-color-mode="light" />);
    expect(document.querySelector(":popover-open")).toBeNull();
  });

  it("reports children that aren't menu items in development", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await render(
      <Menu label="Actions">
        <MenuItem value="a" label="A" />
        <span>Not an item</span>
      </Menu>,
    );
    await vi.waitFor(() =>
      expect(error).toHaveBeenCalledWith(
        "[uiuxengine] <Menu> 1 children aren't <MenuItem> elements.",
      ),
    );
  });
});
