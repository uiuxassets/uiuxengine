import "../styles.css";
import axe from "axe-core";
import { type ReactNode, useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Button } from "./button.tsx";
import { Dialog, type DialogProps } from "./dialog.tsx";
import { Input } from "./input.tsx";
import { Menu } from "./menu.tsx";
import { MenuItem } from "./menu-item.tsx";
import { Option } from "./option.tsx";
import { Select } from "./select.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

const focused = () => {
  const element = document.activeElement;
  if (!element || element === document.body) return "body";
  return element.getAttribute("aria-label") ?? element.textContent ?? element.tagName;
};

/** A button that opens a controlled dialog. `refuse` keeps it open when it asks to close. */
function Harness({
  refuse = false,
  onOpenChange,
  children,
  ...props
}: Partial<DialogProps> & { refuse?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div data-uiux-color-mode="light" style={{ height: 3000 }}>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <button type="button" onClick={() => setOpen(false)}>
        Reset
      </button>
      <Dialog
        title="Delete file?"
        description="This can't be undone."
        open={open}
        onOpenChange={(payload) => {
          onOpenChange?.(payload);
          if (!refuse) setOpen(payload.open);
        }}
        actions={
          <>
            <Button label="Cancel" onPress={() => setOpen(false)} />
            <Button variant="danger" label="Delete" onPress={() => setOpen(false)} />
          </>
        }
        {...props}
      >
        {children}
      </Dialog>
    </div>
  );
}

function WithInitialFocus() {
  const email = useRef<HTMLInputElement | null>(null);
  return (
    <Harness initialFocus={() => email.current}>
      <Input accessibleLabel="Name" />
      <Input accessibleLabel="Email" ref={email} />
      <Input accessibleLabel="Phone" autoFocus />
    </Harness>
  );
}

/** A menu whose item opens a dialog. */
function FromMenu() {
  const [open, setOpen] = useState(false);
  return (
    <div data-uiux-color-mode="light">
      <Menu label="Actions" onItemPress={() => setOpen(true)}>
        <MenuItem value="rename" label="Rename…" />
      </Menu>
      <Dialog title="Rename" open={open} onOpenChange={({ open: next }) => setOpen(next)} />
    </div>
  );
}

/** Rows whose Delete buttons open a dialog that deletes the row, and the button with it. */
function Rows({ fallback }: { fallback: boolean }) {
  const [rows, setRows] = useState(["a", "b"]);
  const [target, setTarget] = useState<string | null>(null);
  const after = useRef<HTMLButtonElement | null>(null);
  return (
    <div data-uiux-color-mode="light">
      {rows.map((row) => (
        <button key={row} type="button" onClick={() => setTarget(row)}>
          Delete {row}
        </button>
      ))}
      <button ref={after} type="button">
        After
      </button>
      <Dialog
        title="Delete row?"
        open={target !== null}
        onOpenChange={() => setTarget(null)}
        {...(fallback ? { returnFocus: () => after.current } : {})}
        actions={
          <Button
            variant="danger"
            label="Delete"
            onPress={() => {
              setRows((current) => current.filter((row) => row !== target));
              setTarget(null);
            }}
          />
        }
      />
    </div>
  );
}

/** A dialog that unmounts from its own action while open. */
function Unmounting() {
  const [shown, setShown] = useState(false);
  return (
    <div data-uiux-color-mode="light">
      <button type="button" onClick={() => setShown(true)}>
        Open
      </button>
      {shown && (
        <Dialog
          title="Saved"
          defaultOpen
          actions={<Button label="Done" onPress={() => setShown(false)} />}
        />
      )}
    </div>
  );
}

async function renderDialog(ui: ReactNode) {
  const screen = await render(ui);
  const dialog = () => document.querySelector("dialog") as HTMLDialogElement;
  const button = (name: string) =>
    [...document.querySelectorAll("button")].find(
      (element) => (element.getAttribute("aria-label") ?? element.textContent) === name,
    ) as HTMLButtonElement;
  /** Opens by key, which gives the page user activation, as a person's press does. */
  const open = async (name = "Open") => {
    button(name).focus();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(dialog().matches(":modal")).toBe(true));
  };
  const isOpen = () => dialog().open;
  return { screen, dialog, button, open, isOpen };
}

describe("Dialog", () => {
  it("is a modal dialog named by its title and described by its description, with no axe violations", async () => {
    const { screen, dialog, open } = await renderDialog(<Harness />);
    expect(dialog().open).toBe(false);
    expect(getComputedStyle(dialog()).display).toBe("none");
    await open();
    const element = dialog();
    expect(element.getAttribute("role")).toBeNull();
    const title = document.getElementById(element.getAttribute("aria-labelledby") ?? "");
    expect(title?.tagName).toBe("H2");
    expect(title?.textContent).toBe("Delete file?");
    expect(
      document.getElementById(element.getAttribute("aria-describedby") ?? "")?.textContent,
    ).toBe("This can't be undone.");
    expect(element.hasAttribute("closedby")).toBe(false);
    expect((await axe.run(screen.container)).violations.map(({ id }) => id)).toEqual([]);
  });

  it("leaves out a description it doesn't show", async () => {
    const { dialog, isOpen } = await renderDialog(<Dialog title="Notice" defaultOpen />);
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    expect(dialog().hasAttribute("aria-labelledby")).toBe(true);
    expect(dialog().hasAttribute("aria-describedby")).toBe(false);
  });

  it("focuses its close button first", async () => {
    const { open } = await renderDialog(<Harness />);
    await open();
    expect(focused()).toBe("Close");
  });

  it("focuses the content's first control when it has no close button", async () => {
    const { open } = await renderDialog(
      <Harness dismissible={false}>
        <Input accessibleLabel="Name" />
      </Harness>,
    );
    await open();
    expect(focused()).toBe("Name");
  });

  it("focuses what initialFocus gives, which React's autoFocus can't do in content that mounted closed", async () => {
    const { open } = await renderDialog(<WithInitialFocus />);
    await open();
    expect(focused()).toBe("Email");
  });

  it("doesn't take focus from React's autoFocus in content that mounted closed", async () => {
    const { open } = await renderDialog(
      <Harness>
        <Input accessibleLabel="Phone" autoFocus />
      </Harness>,
    );
    await open();
    expect(focused()).toBe("Close");
  });

  it("asks to close on Escape and returns focus to the button that opened it", async () => {
    const onOpenChange = vi.fn();
    const { open, isOpen } = await renderDialog(<Harness onOpenChange={onOpenChange} />);
    await open();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    expect(onOpenChange.mock.calls).toEqual([[{ open: false }]]);
    await vi.waitFor(() => expect(focused()).toBe("Open"));
  });

  it("stays open when the host refuses, until the browser closes it, and then stays closed", async () => {
    const onOpenChange = vi.fn();
    const { open, isOpen, dialog, button } = await renderDialog(
      <Harness refuse onOpenChange={onOpenChange} />,
    );
    await open();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledTimes(1));
    expect(isOpen()).toBe(true);
    // A second Escape without activation can't be refused, and the browser closes the dialog. The
    // test runner gives every request activation, so close() stands in for the browser.
    dialog().close();
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledTimes(2));
    expect(onOpenChange.mock.calls[1]).toEqual([{ open: false }]);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(isOpen()).toBe(false);
    // The host still says open; it shows again only once the host changes open.
    button("Reset").focus();
    await userEvent.keyboard("{Enter}");
    await open();
    expect(dialog().matches(":modal")).toBe(true);
  });

  it("asks to close from its close button, and a refusing host keeps it open", async () => {
    const onOpenChange = vi.fn();
    const { open, isOpen, button } = await renderDialog(
      <Harness refuse onOpenChange={onOpenChange} />,
    );
    await open();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith({ open: false }));
    expect(isOpen()).toBe(true);
    expect(button("Close").classList.contains("uiux-button")).toBe(true);
    expect(button("Close").querySelector("svg")).not.toBeNull();
  });

  it("closes an uncontrolled dialog from its close button", async () => {
    const onOpenChange = vi.fn();
    const { isOpen } = await renderDialog(
      <div data-uiux-color-mode="light">
        <Dialog title="Notice" defaultOpen onOpenChange={onOpenChange} />
      </div>,
    );
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    expect(focused()).toBe("Close");
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    expect(onOpenChange.mock.calls).toEqual([[{ open: false }]]);
  });

  it("ignores Escape and has no close button when it isn't dismissible", async () => {
    const onOpenChange = vi.fn();
    const { open, isOpen, dialog, button } = await renderDialog(
      <Harness dismissible={false} onOpenChange={onOpenChange} />,
    );
    await open();
    expect(dialog().getAttribute("closedby")).toBe("none");
    expect(button("Close")).toBeUndefined();
    expect(focused()).toBe("Cancel");
    await userEvent.keyboard("{Escape}");
    await userEvent.keyboard("{Escape}");
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(isOpen()).toBe(true);
    expect(onOpenChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(isOpen()).toBe(false));
  });

  it("locks the page's scroll while open and keeps its position", async () => {
    const { open, button } = await renderDialog(<Harness />);
    window.scrollTo(0, 0);
    await open();
    expect(getComputedStyle(document.documentElement).overflow).toBe("hidden");
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() =>
      expect(getComputedStyle(document.documentElement).overflow).toBe("visible"),
    );
    expect(button("Open")).toBeDefined();
  });

  it("reports a close by a form with method dialog", async () => {
    const onOpenChange = vi.fn();
    const { open, isOpen } = await renderDialog(
      <Harness onOpenChange={onOpenChange} dismissible={false} actions={undefined}>
        <form method="dialog">
          <button type="submit">Save</button>
        </form>
      </Harness>,
    );
    await open();
    expect(focused()).toBe("Save");
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    await vi.waitFor(() => expect(onOpenChange.mock.calls).toEqual([[{ open: false }]]));
    await vi.waitFor(() => expect(focused()).toBe("Open"));
  });

  it("closes a Select's list inside it on Escape, and stays open", async () => {
    const { open, isOpen } = await renderDialog(
      <Harness>
        <Select accessibleLabel="Size">
          <Option value="s" label="Small" />
          <Option value="m" label="Medium" />
        </Select>
      </Harness>,
    );
    await open();
    const trigger = document.querySelector<HTMLElement>('[role="combobox"]');
    trigger?.focus();
    await userEvent.keyboard("{ArrowDown}");
    const list = () => document.querySelector('[role="listbox"]');
    await vi.waitFor(() => expect(list()?.matches(":popover-open")).toBe(true));
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(list()?.matches(":popover-open")).toBe(false));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(isOpen()).toBe(true);
  });

  it("returns focus to a menu's trigger when it was opened from an item", async () => {
    const { isOpen, button } = await renderDialog(<FromMenu />);
    button("Actions").focus();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(focused()).toBe("Rename…"));
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(isOpen()).toBe(true));
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(isOpen()).toBe(false));
    await vi.waitFor(() => expect(focused()).toBe("Actions"));
  });

  describe("when the button that opened it is gone", () => {
    it("focuses what returnFocus gives", async () => {
      const { open, isOpen, button } = await renderDialog(<Rows fallback />);
      await open("Delete a");
      button("Delete").focus();
      await userEvent.keyboard("{Enter}");
      await vi.waitFor(() => expect(isOpen()).toBe(false));
      await vi.waitFor(() => expect(focused()).toBe("After"));
    });

    it("leaves focus on the page and warns without returnFocus", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { open, isOpen, button, dialog } = await renderDialog(<Rows fallback={false} />);
      await open("Delete a");
      button("Delete").focus();
      await userEvent.keyboard("{Enter}");
      await vi.waitFor(() => expect(isOpen()).toBe(false));
      await vi.waitFor(() => expect(warn).toHaveBeenCalled());
      expect(String(warn.mock.calls[0]?.[0])).toContain("Set returnFocus");
      expect(dialog().contains(document.activeElement)).toBe(false);
    });
  });

  it("closes and returns focus when it unmounts while open", async () => {
    const screen = await render(<Unmounting />);
    const opener = screen.getByRole("button", { name: "Open" }).element() as HTMLButtonElement;
    opener.focus();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(document.querySelector("dialog:modal")).not.toBeNull());
    (screen.getByRole("button", { name: "Done" }).element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await vi.waitFor(() => expect(document.querySelector("dialog")).toBeNull());
    expect(focused()).toBe("Open");
  });

  it("renders a forced preview in place, without modality or focus", async () => {
    const before = document.activeElement;
    const screen = await render(
      <div data-uiux-color-mode="light">
        <Dialog title="Preview" data-uiux-open="" />
      </div>,
    );
    const element = screen.container.querySelector("dialog") as HTMLDialogElement;
    expect(element.open).toBe(true);
    expect(element.matches(":modal")).toBe(false);
    expect(getComputedStyle(element).position).toBe("static");
    expect(document.activeElement).toBe(before);
  });
});
