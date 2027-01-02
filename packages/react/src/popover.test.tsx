import { type CSSProperties, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "@uiuxengine/react/styles.css";
import { Popover, type PopoverProps } from "./popover.tsx";
import { Segment } from "./segment.tsx";
import { SegmentedControl } from "./segmented-control.tsx";

const shown = () => document.querySelector<HTMLElement>(":popover-open");

async function renderPopover(props: Partial<PopoverProps> = {}) {
  const onOpenChange = vi.fn();
  const screen = await render(
    <div data-uiux-color-mode="light" data-uiux-density="standard">
      <p>Outside</p>
      <Popover label="Filter" onOpenChange={onOpenChange} {...props}>
        {props.children ?? (
          <>
            <p>Shows some rows only.</p>
            <input aria-label="Name" />
            <button type="button">Apply</button>
          </>
        )}
      </Popover>
      <button type="button">After</button>
    </div>,
  );
  return { screen, onOpenChange, trigger: screen.getByRole("button", { name: "Filter" }) };
}

function Done() {
  const [open, setOpen] = useState(false);
  return (
    <Popover label="Rename" open={open} onOpenChange={(payload) => setOpen(payload.open)}>
      <button type="button" onClick={() => setOpen(false)}>
        Save
      </button>
    </Popover>
  );
}

describe("Popover", () => {
  it("opens a named surface and focuses its first control", async () => {
    const { screen, trigger, onOpenChange } = await renderPopover();
    await expect.element(trigger).toHaveAttribute("aria-haspopup", "dialog");
    await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
    await trigger.click();
    await expect.element(screen.getByRole("dialog", { name: "Filter" })).toBeVisible();
    await expect.element(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
    await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
    expect(onOpenChange.mock.calls).toEqual([[{ open: true }]]);
  });

  it("opens with the keyboard, and Escape returns focus to the trigger", async () => {
    const { screen, trigger, onOpenChange } = await renderPopover();
    (trigger.element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await expect.poll(shown).toBeNull();
    await expect.element(trigger).toHaveFocus();
    expect(onOpenChange.mock.calls).toEqual([[{ open: true }], [{ open: false }]]);
  });

  it("focuses the surface when it has no control", async () => {
    const { screen, trigger } = await renderPopover({ children: <p>Only text.</p> });
    await trigger.click();
    await expect.element(screen.getByRole("dialog", { name: "Filter" })).toHaveFocus();
  });

  it("closes on a click outside, and when focus moves elsewhere", async () => {
    const { screen, trigger } = await renderPopover();
    await trigger.click();
    await expect.poll(shown).not.toBeNull();
    await screen.getByText("Outside").click();
    await expect.poll(shown).toBeNull();
    await trigger.click();
    await expect.element(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
    const after = screen.getByRole("button", { name: "After" }).element() as HTMLElement;
    after.focus();
    await expect.poll(shown).toBeNull();
    expect(document.activeElement).toBe(after);
  });

  it("stays as its host says, and doesn't open when disabled", async () => {
    const { trigger, onOpenChange } = await renderPopover({ open: false });
    await trigger.click();
    await expect.poll(() => onOpenChange.mock.calls).toEqual([[{ open: true }]]);
    await expect.poll(shown).toBeNull();
    const off = await renderPopover({ disabled: true, defaultOpen: true, label: "Off" });
    await expect.element(off.screen.getByRole("button", { name: "Off" })).toBeDisabled();
    expect(shown()).toBeNull();
  });

  it("closes when its host is done, with focus back on the trigger", async () => {
    const screen = await render(<Done />);
    const trigger = screen.getByRole("button", { name: "Rename" });
    await trigger.click();
    await screen.getByRole("button", { name: "Save" }).click();
    await expect.poll(shown).toBeNull();
    await expect.element(trigger).toHaveFocus();
  });

  it("lines up with the trigger's start or end, and stays in the window", async () => {
    const at = async (align: "start" | "end", style: CSSProperties) => {
      const screen = await render(
        <div style={{ position: "fixed", insetBlockStart: 0, ...style }}>
          <Popover label="View" align={align}>
            <input aria-label="Name" />
          </Popover>
        </div>,
      );
      const button = screen.getByRole("button", { name: "View" });
      await button.click();
      await expect.poll(shown).not.toBeNull();
      const surface = (shown() as HTMLElement).getBoundingClientRect();
      const trigger = button.element().getBoundingClientRect();
      await screen.unmount();
      return { surface, trigger };
    };
    const start = await at("start", { insetInlineStart: 20 });
    expect(start.surface.left).toBeCloseTo(start.trigger.left, 0);
    const end = await at("end", { insetInlineEnd: 20 });
    expect(end.surface.right).toBeCloseTo(end.trigger.right, 0);
    for (const [align, style] of [
      ["start", { insetInlineEnd: 20 }],
      ["end", { insetInlineStart: 20 }],
    ] as const) {
      const { surface } = await at(align, style);
      expect(surface.left, align).toBeGreaterThanOrEqual(0);
      expect(surface.right, align).toBeLessThanOrEqual(innerWidth);
    }
  });

  it("focuses the chosen option when it starts with a radio group, as Tab does", async () => {
    const screen = await render(
      <Popover label="View">
        <SegmentedControl accessibleLabel="Color mode" defaultValue="dark">
          <Segment value="light" label="Light" />
          <Segment value="dark" label="Dark" />
        </SegmentedControl>
      </Popover>,
    );
    await screen.getByRole("button", { name: "View" }).click();
    await expect.element(screen.getByRole("radio", { name: "Dark" })).toHaveFocus();
  });

  it("keeps a plain key from what it is in, and lets a shortcut through", async () => {
    const keys: string[] = [];
    const screen = await render(
      // biome-ignore lint/a11y/noStaticElementInteractions: stands in for a composite
      <div onKeyDown={(event) => keys.push(event.key)}>
        <Popover label="Find">
          <input aria-label="Name" />
        </Popover>
      </div>,
    );
    await screen.getByRole("button", { name: "Find" }).click();
    await expect.element(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{Control>}k{/Control}");
    expect(keys).not.toContain("ArrowRight");
    expect(keys).toContain("k");
  });
});
