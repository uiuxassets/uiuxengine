import "../styles.css";
import axe from "axe-core";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands, server, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Splitter, type SplitterProps } from "./splitter.tsx";

type Offset = { x: number; y: number };

declare module "vitest/browser" {
  interface BrowserCommands {
    mouseDrag: (selector: string, path: Offset[], release?: boolean) => Promise<void>;
    mouseUp: () => Promise<void>;
    touchDrag: (selector: string, path: Offset[]) => Promise<void>;
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

/** Two panes side by side, or one above the other, with the primary one sized by the value. */
function Panes({
  dir,
  initial = 200,
  accept = (next: number) => next,
  ...props
}: Partial<SplitterProps> & {
  dir?: "ltr" | "rtl";
  initial?: number;
  accept?: (next: number) => number;
}) {
  const [size, setSize] = useState(initial);
  const horizontal = props.orientation === "horizontal";
  const panes = { display: "flex", flexDirection: horizontal ? "column" : "row" } as const;
  const pane = horizontal ? { height: size } : { width: size };
  const primary = (
    <div id="primary" data-testid="primary" style={{ ...pane, flex: "none" }}>
      Text a drag could select
    </div>
  );
  const other = <div style={{ flex: 1 }}>More text a drag could select</div>;
  return (
    <div dir={dir} style={{ ...panes, width: 600, height: 400 }}>
      {props.primary === "end" ? other : primary}
      <Splitter
        accessibleLabel="Resize"
        aria-controls="primary"
        min={100}
        max={400}
        {...props}
        value={size}
        onValueChange={({ value }) => setSize(accept(value))}
      />
      {props.primary === "end" ? primary : other}
    </div>
  );
}

async function renderPanes(props: Parameters<typeof Panes>[0] = {}) {
  const screen = await render(<Panes {...props} />);
  const splitter = screen.getByRole("separator", { name: "Resize" }).element() as HTMLElement;
  return { screen, splitter, now: () => splitter.getAttribute("aria-valuenow") };
}

describe("Splitter", () => {
  it("is a focusable, named separator with its values, and no axe violations", async () => {
    const { screen, splitter } = await renderPanes({ valueText: "200 pixels" });
    expect(splitter.tabIndex).toBe(0);
    expect(splitter.getAttribute("aria-orientation")).toBe("vertical");
    expect(splitter.getAttribute("aria-controls")).toBe("primary");
    expect(splitter.getAttribute("aria-valuenow")).toBe("200");
    expect(splitter.getAttribute("aria-valuemin")).toBe("100");
    expect(splitter.getAttribute("aria-valuemax")).toBe("400");
    expect(splitter.getAttribute("aria-valuetext")).toBe("200 pixels");
    expect(splitter.querySelector('[data-uiux-part="line"]')).not.toBeNull();
    const results = await axe.run(screen.container);
    expect(results.violations.map(({ id }) => id)).toEqual([]);
  });

  it("moves by steps with the arrow keys of its axis, and to the bounds with Home and End", async () => {
    const { splitter, now } = await renderPanes({ step: 10 });
    splitter.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(now()).toBe("210");
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(now()).toBe("190");
    await userEvent.keyboard("{ArrowUp}{ArrowDown}{Enter}");
    expect(now()).toBe("190");
    await userEvent.keyboard("{End}");
    expect(now()).toBe("400");
    await userEvent.keyboard("{ArrowRight}");
    expect(now()).toBe("400");
    await userEvent.keyboard("{Home}");
    expect(now()).toBe("100");
  });

  it("grows the primary pane when it moves away from it, whichever side and direction", async () => {
    const end = await renderPanes({ primary: "end" });
    end.splitter.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(end.now()).toBe("201");
    await end.screen.unmount();

    const rtl = await renderPanes({ dir: "rtl" });
    rtl.splitter.focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(rtl.now()).toBe("201");
    await rtl.screen.unmount();

    const horizontal = await renderPanes({ orientation: "horizontal" });
    expect(horizontal.splitter.getAttribute("aria-orientation")).toBe("horizontal");
    horizontal.splitter.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(horizontal.now()).toBe("201");
    await userEvent.keyboard("{ArrowLeft}{ArrowRight}");
    expect(horizontal.now()).toBe("201");
  });

  it("ignores keys with modifiers", async () => {
    const { splitter, now } = await renderPanes();
    splitter.focus();
    await userEvent.keyboard("{Control>}{ArrowRight}{/Control}{Alt>}{End}{/Alt}");
    expect(now()).toBe("200");
  });

  it("follows a mouse drag in pixels, snapped to the step, and ends on release", async () => {
    const changes: number[] = [];
    const { splitter, now } = await renderPanes({
      step: 10,
      accept: (next) => {
        changes.push(next);
        return next;
      },
    });
    await commands.mouseDrag("[role=separator]", [
      { x: 33, y: 0 },
      { x: 64, y: 40 },
    ]);
    await expect.poll(now).toBe("260");
    expect(changes.at(-1)).toBe(260);
    expect(new Set(changes).size).toBe(changes.length);
    await expect.poll(() => splitter.hasAttribute("data-uiux-pointer")).toBe(false);
    await commands.mouseDrag("[role=separator]", [{ x: -200, y: 0 }]);
    await expect.poll(now).toBe("100");
  });

  it("restores the value a drag started from on Escape", async () => {
    const { splitter, now } = await renderPanes();
    splitter.focus();
    await commands.mouseDrag("[role=separator]", [{ x: -50, y: 0 }], false);
    await expect.poll(now).toBe("150");
    expect(splitter.getAttribute("data-uiux-pointer")).toBe("pressed");
    await userEvent.keyboard("{Escape}");
    await expect.poll(now).toBe("200");
    expect(splitter.hasAttribute("data-uiux-pointer")).toBe(false);
    await commands.mouseUp();
    expect(now()).toBe("200");
  });

  it("selects no text while dragging, and gives the page its own selection back", async () => {
    const root = document.documentElement;
    const own = () => root.style.getPropertyValue("-webkit-user-select");
    root.style.setProperty("-webkit-user-select", "text");
    try {
      const { screen } = await renderPanes();
      const across = [
        { x: -150, y: 20 },
        { x: 150, y: -20 },
      ];
      await commands.mouseDrag("[role=separator]", across, false);
      await expect.poll(own).toBe("none");
      expect(getSelection()?.toString()).toBe("");
      await commands.mouseUp();
      await expect.poll(own).toBe("text");
      expect(getSelection()?.toString()).toBe("");

      await commands.mouseDrag("[role=separator]", across, false);
      await expect.poll(own).toBe("none");
      await screen.unmount();
      expect(own()).toBe("text");
      await commands.mouseUp();
    } finally {
      root.style.removeProperty("-webkit-user-select");
      root.style.removeProperty("user-select");
    }
  });

  it.runIf(server.browser === "chromium")("follows a touch drag without scrolling", async () => {
    const { splitter, now } = await renderPanes();
    expect(getComputedStyle(splitter).touchAction).toBe("none");
    await commands.touchDrag("[role=separator]", [
      { x: 20, y: 0 },
      { x: 40, y: 0 },
    ]);
    await expect.poll(now).toBe("240");
  });

  it("asks a controlled host, which may refuse or clamp the change", async () => {
    const refused = await renderPanes({ accept: () => 200 });
    refused.splitter.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(refused.now()).toBe("200");
    await refused.screen.unmount();

    const clamped = await renderPanes({ accept: (next) => Math.min(next, 202) });
    clamped.splitter.focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}");
    expect(clamped.now()).toBe("202");
  });

  it("shows a value outside its bounds clamped, without rewriting it", async () => {
    const change = vi.fn();
    const screen = await render(
      <Splitter accessibleLabel="Resize" min={100} max={300} value={500} onValueChange={change} />,
    );
    const splitter = screen.getByRole("separator").element() as HTMLElement;
    expect(splitter.getAttribute("aria-valuenow")).toBe("300");
    expect(change).not.toHaveBeenCalled();
    await screen.rerender(
      <Splitter accessibleLabel="Resize" min={100} max={600} value={500} onValueChange={change} />,
    );
    expect(splitter.getAttribute("aria-valuenow")).toBe("500");
    splitter.focus();
    await screen.rerender(
      <Splitter accessibleLabel="Resize" min={100} max={300} value={500} onValueChange={change} />,
    );
    await userEvent.keyboard("{ArrowLeft}");
    expect(change).toHaveBeenLastCalledWith({ value: 299 });
  });

  it("holds its own value when uncontrolled", async () => {
    const screen = await render(<Splitter accessibleLabel="Resize" defaultValue={40} />);
    const splitter = screen.getByRole("separator").element() as HTMLElement;
    splitter.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(splitter.getAttribute("aria-valuenow")).toBe("41");
  });

  it("warns in development when nothing names it", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await render(<Splitter />);
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("<Splitter> has no accessible name"),
    );
  });
});
