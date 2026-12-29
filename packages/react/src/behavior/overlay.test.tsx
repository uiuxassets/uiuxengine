import "../../styles.css";
import { partAriaAttributes } from "@uiuxengine/core";
import { emitCSS } from "@uiuxengine/core/css";
import { disclosureContract, disclosureDesign } from "@uiuxengine/fixtures";
import { collections } from "@uiuxengine/tokens";
import { useId, useRef } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { IconCatalogProvider, useIconRenderer } from "../icons.tsx";
import { renderParts } from "../parts.tsx";
import { useComponent } from "../use-component.ts";
import { useControllableState } from "./controllable.ts";
import { usePopover } from "./overlay.ts";

interface DisclosureProps {
  label: string;
  detail: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (payload: { open: boolean }) => void;
  "data-uiux-open"?: string;
}

/** The disclosure fixture with the overlay binding, used only by tests. */
function Disclosure({ open, defaultOpen, onOpenChange, ...input }: DisclosureProps) {
  const renderIcon = useIconRenderer();
  const id = useId();
  const forced = input["data-uiux-open"] !== undefined;
  const state = useControllableState({
    name: "Disclosure open",
    controlled: open,
    defaultValue: defaultOpen,
    fallback: false,
    onChange: (next) => onOpenChange?.({ open: next }),
  });
  const trigger = useRef<HTMLButtonElement | null>(null);
  const popover = usePopover({
    id: `${id}panel`,
    open: state.value,
    forced,
    request: state.request,
    trigger,
  });
  const { props, rootProps } = useComponent(
    disclosureContract,
    disclosureDesign,
    input,
    undefined,
    {
      open: state.value,
    },
  );
  const partId = (part: string) => (part === "panel" ? `${id}panel` : `${id}${part}`);
  const aria = (part: string) =>
    partAriaAttributes(disclosureContract, part, {
      props,
      state: { open: state.value },
      id: partId,
    });
  const values = props as Record<string, unknown>;
  return (
    <div {...rootProps} {...(forced ? { "data-uiux-open": "" } : {})}>
      {renderParts(
        disclosureDesign,
        { props: values },
        {
          text: (prop) => String(values[prop] ?? ""),
          icon: (node) => renderIcon("icon" in node.source ? node.source.icon : undefined),
        },
        {
          trigger: {
            element: "button",
            props: {
              ...aria("trigger"),
              ...popover.triggerProps,
              id: partId("trigger"),
              type: "button",
              ref: trigger,
            },
          },
          panel: { props: { ...aria("panel"), ...popover.listProps } },
        },
      )}
    </div>
  );
}

const style = document.createElement("style");
beforeAll(() => {
  style.textContent = emitCSS(disclosureContract, disclosureDesign, collections);
  document.head.append(style);
});
afterAll(() => style.remove());

async function renderDisclosure(props: Partial<DisclosureProps> = {}) {
  const screen = await render(
    <IconCatalogProvider resolve={(ref) => <svg data-icon={ref.id} aria-hidden="true" />}>
      <div data-uiux-color-mode="light" style={{ padding: 40 }}>
        <Disclosure label="Details" detail="More about this." {...props} />
      </div>
    </IconCatalogProvider>,
  );
  const trigger = screen.getByRole("button", { name: "Details" });
  const panel = () => document.querySelector<HTMLElement>('[data-uiux-part="panel"]');
  return { screen, trigger, panel };
}

const isOpen = (element: HTMLElement | null) => element?.matches(":popover-open") ?? false;

describe("the overlay binding", () => {
  it("opens from its trigger in the top layer, below the trigger, and closes on Escape", async () => {
    const onOpenChange = vi.fn();
    const { trigger, panel } = await renderDisclosure({ onOpenChange });
    expect(isOpen(panel())).toBe(false);
    expect(getComputedStyle(panel() as HTMLElement).display).toBe("none");
    await trigger.click();
    await vi.waitFor(() => expect(isOpen(panel())).toBe(true));
    expect(onOpenChange).toHaveBeenLastCalledWith({ open: true });
    await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
    const triggerBox = trigger.element().getBoundingClientRect();
    const panelBox = (panel() as HTMLElement).getBoundingClientRect();
    expect(panelBox.top).toBeGreaterThanOrEqual(triggerBox.bottom);
    expect(Math.round(panelBox.left)).toBe(Math.round(triggerBox.left));
    expect(panelBox.width).toBeGreaterThanOrEqual(triggerBox.width);
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(isOpen(panel())).toBe(false));
    expect(onOpenChange).toHaveBeenLastCalledWith({ open: false });
    expect(onOpenChange).toHaveBeenCalledTimes(2);
  });

  it("follows the host when controlled, and reports nothing for the host's own changes", async () => {
    const onOpenChange = vi.fn();
    const { screen, panel, trigger } = await renderDisclosure({ open: true, onOpenChange });
    await vi.waitFor(() => expect(isOpen(panel())).toBe(true));
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenCalledWith({ open: false });
    // The host keeps it open, so the overlay shows again.
    await vi.waitFor(() => expect(isOpen(panel())).toBe(true));
    await screen.rerender(
      <IconCatalogProvider resolve={(ref) => <svg data-icon={ref.id} aria-hidden="true" />}>
        <Disclosure
          label="Details"
          detail="More about this."
          open={false}
          onOpenChange={onOpenChange}
        />
      </IconCatalogProvider>,
    );
    await vi.waitFor(() => expect(isOpen(panel())).toBe(false));
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("stays closed when it closes again before the frame after it opened", async () => {
    const onOpenChange = vi.fn();
    const { trigger, panel } = await renderDisclosure({ onOpenChange });
    const closeNextFrame = (event: Event) => {
      if ((event as ToggleEvent).newState === "open") {
        requestAnimationFrame(() => panel()?.hidePopover());
      }
    };
    // In capture, the frame is requested before the binding's own.
    document.addEventListener("toggle", closeNextFrame, { capture: true, once: true });
    await trigger.click();
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenLastCalledWith({ open: false }));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(isOpen(panel())).toBe(false);
    await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("renders a forced preview in place, without a popover", async () => {
    const { panel } = await renderDisclosure({ "data-uiux-open": "" });
    const element = panel();
    expect(element?.hasAttribute("popover")).toBe(false);
    expect(element && getComputedStyle(element).display).toBe("flex");
  });

  it("closes when it leaves the document, with nothing left open", async () => {
    const { screen, trigger, panel } = await renderDisclosure();
    await trigger.click();
    await vi.waitFor(() => expect(isOpen(panel())).toBe(true));
    await screen.unmount();
    expect(document.querySelector(":popover-open")).toBeNull();
  });
});
