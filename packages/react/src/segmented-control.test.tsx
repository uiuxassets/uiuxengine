import "../styles.css";
import axe from "axe-core";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands, server, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Segment } from "./segment.tsx";
import { SegmentedControl, type SegmentedControlProps } from "./segmented-control.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

function ColorMode(props: Partial<SegmentedControlProps> & { darkDisabled?: boolean }) {
  const { darkDisabled, ...rest } = props;
  return (
    <SegmentedControl accessibleLabel="Color mode" {...rest}>
      <Segment value="system" label="System" />
      <Segment value="light" label="Light" />
      <Segment value="dark" label="Dark" disabled={darkDisabled === true} />
    </SegmentedControl>
  );
}

async function renderTheme(
  props: Partial<SegmentedControlProps> & { darkDisabled?: boolean } = {},
) {
  const screen = await render(
    <div data-uiux-color-mode="light" style={{ padding: 40 }}>
      <ColorMode {...props} />
    </div>,
  );
  const radio = (name: string) => screen.getByRole("radio", { name }).element() as HTMLInputElement;
  return { screen, radio, group: screen.getByRole("radiogroup", { name: "Color mode" }).element() };
}

function Form({
  onSubmit,
  ...props
}: Partial<SegmentedControlProps> & { onSubmit: (data: FormData) => void }) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(new FormData(event.currentTarget));
      }}
    >
      <ColorMode {...props} />
      <button type="submit">Send</button>
      <button type="reset">Reset</button>
    </form>
  );
}

function Accepting() {
  const [value, setValue] = useState<string | null>("system");
  return <ColorMode value={value} onValueChange={(payload) => setValue(payload.value)} />;
}

describe("SegmentedControl", () => {
  it("is a named radio group of native radios, with no axe violations", async () => {
    const { screen, radio, group } = await renderTheme({ defaultValue: "light", required: true });
    expect(group.getAttribute("aria-required")).toBe("true");
    const light = radio("Light");
    expect(light.type).toBe("radio");
    expect(light.checked).toBe(true);
    expect(light.hasAttribute("role")).toBe(false);
    expect(light.hasAttribute("aria-checked")).toBe(false);
    expect(light.parentElement?.classList.contains("uiux-segment")).toBe(true);
    expect(light.parentElement?.tagName).toBe("LABEL");
    expect(light.parentElement?.hasAttribute("data-uiux-checked")).toBe(true);
    expect(new Set([...group.querySelectorAll("input")].map((input) => input.name)).size).toBe(1);
    const results = await axe.run(screen.container);
    expect(results.violations.map(({ id }) => id)).toEqual([]);
  });

  it("covers each segment with its radio, so a press anywhere on it chooses it", async () => {
    const onValueChange = vi.fn();
    const { radio } = await renderTheme({ onValueChange });
    const dark = radio("Dark");
    const segment = dark.parentElement as HTMLElement;
    expect(dark.getBoundingClientRect().toJSON()).toEqual(segment.getBoundingClientRect().toJSON());
    expect(getComputedStyle(dark).opacity).toBe("0");
    await userEvent.click(segment);
    expect(dark.checked).toBe(true);
    expect(segment.hasAttribute("data-uiux-checked")).toBe(true);
    expect(onValueChange.mock.calls).toEqual([[{ value: "dark" }]]);
  });

  it("moves the choice with the arrow keys and skips a disabled segment, as native radios do", async () => {
    const onValueChange = vi.fn();
    const { radio } = await renderTheme({
      defaultValue: "system",
      onValueChange,
      darkDisabled: true,
    });
    radio("System").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(radio("Light"));
    expect(radio("Light").checked).toBe(true);
    await userEvent.keyboard("{ArrowLeft}");
    expect(radio("System").checked).toBe(true);
    expect(onValueChange.mock.calls).toEqual([[{ value: "light" }], [{ value: "system" }]]);
    expect(radio("Dark").disabled).toBe(true);
    expect(radio("Dark").parentElement?.hasAttribute("data-uiux-disabled")).toBe(true);
  });

  // WebKit on macOS moves Tab to radios only when the system's "Press Tab to highlight each item" is on.
  it.skipIf(server.browser === "webkit")("is one Tab stop, on the checked segment", async () => {
    const screen = await render(
      <div>
        <button type="button">Before</button>
        <ColorMode defaultValue="light" />
        <button type="button">After</button>
      </div>,
    );
    screen.getByRole("button", { name: "Before" }).element().focus();
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Light" }).element());
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "After" }).element());
  });

  it("shows the host's value when it refuses a change, and the change when it accepts", async () => {
    const onValueChange = vi.fn();
    const { screen, radio } = await renderTheme({ value: "system", onValueChange });
    await userEvent.click(radio("Dark").parentElement as HTMLElement);
    expect(onValueChange).toHaveBeenCalledWith({ value: "dark" });
    await expect.poll(() => radio("System").checked).toBe(true);
    expect(radio("Dark").checked).toBe(false);

    await screen.rerender(<Accepting />);
    await userEvent.click(radio("Dark").parentElement as HTMLElement);
    expect(radio("Dark").checked).toBe(true);
  });

  it("submits the checked segment's value under its name, and nothing with none checked", async () => {
    const onSubmit = vi.fn();
    const screen = await render(<Form name="colorMode" onSubmit={onSubmit} />);
    await screen.getByRole("button", { name: "Send" }).click();
    expect((onSubmit.mock.lastCall?.[0] as FormData | undefined)?.has("colorMode")).toBe(false);
    await screen.getByRole("radio", { name: "Dark" }).click();
    await screen.getByRole("button", { name: "Send" }).click();
    expect((onSubmit.mock.lastCall?.[0] as FormData | undefined)?.getAll("colorMode")).toEqual([
      "dark",
    ]);
  });

  it("groups its radios without a name, and submits nothing then", async () => {
    const onSubmit = vi.fn();
    const screen = await render(<Form defaultValue="light" onSubmit={onSubmit} />);
    await screen.getByRole("button", { name: "Send" }).click();
    expect([...((onSubmit.mock.lastCall?.[0] as FormData | undefined)?.keys() ?? [])]).toEqual([]);
  });

  it("blocks a submit while required and none is checked", async () => {
    const onSubmit = vi.fn();
    const screen = await render(<Form name="colorMode" required onSubmit={onSubmit} />);
    await screen.getByRole("button", { name: "Send" }).click();
    expect(onSubmit).not.toHaveBeenCalled();
    const system = screen.getByRole("radio", { name: "System" }).element() as HTMLInputElement;
    expect(system.validity.valueMissing).toBe(true);
    await screen.getByRole("radio", { name: "Light" }).click();
    await screen.getByRole("button", { name: "Send" }).click();
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it("returns to its first value when its form resets, and reports it", async () => {
    const onValueChange = vi.fn();
    const screen = await render(
      <Form defaultValue="light" onValueChange={onValueChange} onSubmit={() => {}} />,
    );
    const radio = (name: string) =>
      screen.getByRole("radio", { name }).element() as HTMLInputElement;
    await screen.getByRole("radio", { name: "Dark" }).click();
    expect(radio("Dark").checked).toBe(true);
    await screen.getByRole("button", { name: "Reset" }).click();
    await expect.poll(() => radio("Light").checked).toBe(true);
    expect(radio("Light").parentElement?.hasAttribute("data-uiux-checked")).toBe(true);
    expect(onValueChange).toHaveBeenLastCalledWith({ value: "light" });
  });

  it("asks its host on a form reset, and keeps showing the host's value when it refuses", async () => {
    const screen = await render(<Form value="dark" onSubmit={() => {}} />);
    await screen.getByRole("button", { name: "Reset" }).click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    const dark = screen.getByRole("radio", { name: "Dark" }).element() as HTMLInputElement;
    expect(dark.checked).toBe(true);
    expect(dark.parentElement?.hasAttribute("data-uiux-checked")).toBe(true);
  });

  it("disables every segment natively", async () => {
    const onValueChange = vi.fn();
    const { radio } = await renderTheme({ disabled: true, onValueChange });
    for (const name of ["System", "Light", "Dark"]) {
      expect(radio(name).disabled).toBe(true);
      expect(radio(name).parentElement?.hasAttribute("data-uiux-disabled")).toBe(true);
    }
    await userEvent.click(radio("Light").parentElement as HTMLElement, { force: true });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("looks disabled in a disabled fieldset, and enables again with it", async () => {
    const inFieldset = (disabled: boolean) => (
      <fieldset disabled={disabled}>
        <legend>Appearance</legend>
        <ColorMode defaultValue="light" />
      </fieldset>
    );
    const screen = await render(inFieldset(true));
    const light = screen.getByRole("radio", { name: "Light" }).element() as HTMLInputElement;
    await expect.poll(() => light.parentElement?.hasAttribute("data-uiux-disabled")).toBe(true);
    expect(light.hasAttribute("disabled")).toBe(false);
    await screen.rerender(inFieldset(false));
    await expect.poll(() => light.parentElement?.hasAttribute("data-uiux-disabled")).toBe(false);
  });

  it("keeps showing its value when segments are added, removed and reordered", async () => {
    const order = (values: string[]) => (
      <SegmentedControl accessibleLabel="Color mode" defaultValue="light">
        {values.map((value) => (
          <Segment key={value} value={value} label={value} />
        ))}
      </SegmentedControl>
    );
    const screen = await render(order(["system", "light"]));
    const checked = () =>
      [...screen.container.querySelectorAll<HTMLInputElement>("input")].find(
        (input) => input.checked,
      )?.value;
    await screen.rerender(order(["dark", "light", "system"]));
    expect(checked()).toBe("light");
    await screen.rerender(order(["dark", "system"]));
    expect(checked()).toBeUndefined();
  });

  it("asks for a name, and reports a value no segment has and children it can't read", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await render(
      <SegmentedControl value="sepia">
        <Segment value="light" label="Light" />
        <span>Not a segment</span>
      </SegmentedControl>,
    );
    const messages = error.mock.calls.map(([message]) => String(message));
    expect(messages).toContain(
      "[uiuxengine] <SegmentedControl> has no accessible name. Set accessibleLabel or aria-labelledby.",
    );
    expect(messages).toContain(
      "[uiuxengine] <SegmentedControl> 1 children aren't <Segment> elements.\nThe value \"sepia\" isn't the value of any segment.",
    );
  });

  it("is named by an element its aria-labelledby points at", async () => {
    const screen = await render(
      <div>
        <span id="mode-label">Color mode</span>
        <SegmentedControl aria-labelledby="mode-label" defaultValue="light">
          <Segment value="light" label="Light" />
          <Segment value="dark" label="Dark" />
        </SegmentedControl>
      </div>,
    );
    expect(screen.getByRole("radiogroup", { name: "Color mode" }).element()).toBeTruthy();
  });
});

describe("SegmentedControl's sliding indicator", () => {
  afterEach(async () => {
    await commands.emulateMedia({ forcedColors: null, reducedMotion: null });
  });

  const frameOf = (group: Element) =>
    group.querySelector<HTMLElement>('[data-uiux-part="segments"]') as HTMLElement;
  const layer = (group: Element) => getComputedStyle(frameOf(group), "::before");
  const mode = (group: Element) => group.getAttribute("data-uiux-indicator");

  /** The layer's box in the frame, in CSS pixels. */
  const layerBox = (group: Element) => {
    const style = layer(group);
    return {
      x: Number.parseFloat(style.left),
      y: Number.parseFloat(style.top),
      width: Number.parseFloat(style.width),
      height: Number.parseFloat(style.height),
    };
  };

  /** Within a twentieth of a pixel: Firefox lays out in sixtieths. */
  const expectCovers = (group: Element, segment: Element, scale = 1) => {
    const frame = frameOf(group).getBoundingClientRect();
    const box = segment.getBoundingClientRect();
    const drawn = layerBox(group);
    expect(drawn.x).toBeCloseTo((box.left - frame.left) / scale, 1);
    expect(drawn.y).toBeCloseTo((box.top - frame.top) / scale, 1);
    expect(drawn.width).toBeCloseTo(box.width / scale, 1);
    expect(drawn.height).toBeCloseTo(box.height / scale, 1);
  };

  /** A color as the browser computes it, for comparing with a token's. */
  const colorOf = (container: Element, value: string) => {
    const probe = document.createElement("span");
    probe.style.backgroundColor = value;
    container.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  };

  it("draws the checked segment's look on one layer behind it, which the segment then doesn't", async () => {
    const { screen, radio, group } = await renderTheme({ defaultValue: "light" });
    const light = radio("Light").parentElement as HTMLElement;
    expect(mode(group)).toBe("placed");
    expectCovers(group, light);
    const style = layer(group);
    expect(style.backgroundColor).toBe(
      colorOf(screen.container, "var(--uiux-color-action-secondary-bg)"),
    );
    expect(style.borderTopLeftRadius).toBe("4px");
    expect(style.transitionProperty).not.toContain("left");
    await vi.waitFor(() => {
      expect(getComputedStyle(light).backgroundColor).toBe("rgba(0, 0, 0, 0)");
      expect(getComputedStyle(light).boxShadow).toBe("none");
    });
  });

  it("rounds the segments concentric with the track", async () => {
    const { radio, group } = await renderTheme({ defaultValue: "light" });
    const track = Number.parseFloat(getComputedStyle(group).borderTopLeftRadius);
    const inset = Number.parseFloat(getComputedStyle(group).paddingTop);
    const segment = radio("Dark").parentElement as HTMLElement;
    expect(Number.parseFloat(getComputedStyle(segment).borderTopLeftRadius)).toBe(track - inset);
  });

  it("brightens an unchecked segment's dimmed text on hover, without a background", async () => {
    const { screen, radio } = await renderTheme({ defaultValue: "light" });
    const dark = radio("Dark").parentElement as HTMLElement;
    const textOf = (value: string) => {
      const probe = document.createElement("span");
      probe.style.color = value;
      screen.container.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    };
    expect(getComputedStyle(dark).color).toBe(textOf("var(--uiux-color-fg-muted)"));
    await userEvent.hover(dark);
    await vi.waitFor(() =>
      expect(getComputedStyle(dark).color).toBe(textOf("var(--uiux-color-fg-default)")),
    );
    expect(getComputedStyle(dark).backgroundColor).toBe("rgba(0, 0, 0, 0)");
  });

  it("slides to the segment chosen next, then settles", async () => {
    const { screen, radio, group } = await renderTheme({ defaultValue: "system" });
    // Long enough that the move can't end before the test looks, whatever the browser's pace.
    screen.container.style.setProperty("--uiux-duration-movement", "60s");
    const animations = () => frameOf(group).getAnimations({ subtree: true });
    await userEvent.click(radio("Dark"));
    expect(mode(group)).toBe("moving");
    await vi.waitFor(() => expect(animations()).not.toHaveLength(0));
    const moves = animations().map((animation) => (animation as CSSTransition).transitionProperty);
    // Position and size move on the same thread, so an edge never passes its destination.
    expect(moves).toEqual(expect.arrayContaining(["left", "width"]));
    expect(moves).not.toContain("translate");
    for (const animation of animations()) animation.finish();
    await vi.waitFor(() => expect(mode(group)).toBe("placed"));
    expectCovers(group, radio("Dark").parentElement as HTMLElement);
  });

  it("follows the segment as its size changes", async () => {
    const screen = await render(
      <SegmentedControl accessibleLabel="Color mode" defaultValue="light">
        <Segment value="light" label="Light" />
        <Segment value="dark" label="Dark" />
      </SegmentedControl>,
    );
    const group = screen.getByRole("radiogroup").element();
    await screen.rerender(
      <SegmentedControl accessibleLabel="Color mode" defaultValue="light">
        <Segment value="light" label="Light, the default" />
        <Segment value="dark" label="Dark" />
      </SegmentedControl>,
    );
    const light = screen.getByRole("radio", { name: "Light, the default" }).element();
    await vi.waitFor(() => expectCovers(group, light.parentElement as HTMLElement));
    expect(mode(group)).toBe("placed");
  });

  it("covers a segment of fractional width exactly, under a scaled ancestor too", async () => {
    const screen = await render(
      <div style={{ transform: "scale(0.5)", transformOrigin: "0 0" }}>
        <SegmentedControl accessibleLabel="Size" defaultValue="b">
          <Segment value="a" label="A" style={{ width: "40.25px" }} />
          <Segment value="b" label="B" style={{ width: "60.5px" }} />
        </SegmentedControl>
      </div>,
    );
    const group = screen.getByRole("radiogroup").element();
    const b = screen.getByRole("radio", { name: "B" }).element().parentElement as HTMLElement;
    expect(layerBox(group).width).toBeCloseTo(60.5, 1);
    expectCovers(group, b, 0.5);
  });

  it("has no layer while no segment is checked, and appears without sliding", async () => {
    const { radio, group } = await renderTheme();
    expect(mode(group)).toBeNull();
    expect(layer(group).content).toMatch(/^(none|normal)$/);
    await userEvent.click(radio("Light"));
    expect(mode(group)).toBe("placed");
    expectCovers(group, radio("Light").parentElement as HTMLElement);
  });

  it("doesn't slide when motion is reduced", async () => {
    await commands.emulateMedia({ reducedMotion: "reduce" });
    const { radio, group } = await renderTheme({ defaultValue: "system" });
    await userEvent.click(radio("Dark"));
    expect(layer(group).transitionDuration).toBe("0s");
    expect(mode(group)).toBe("placed");
    expectCovers(group, radio("Dark").parentElement as HTMLElement);
  });

  it("leaves each segment to draw itself in forced colors", async () => {
    await commands.emulateMedia({ forcedColors: "active" });
    const { screen, radio, group } = await renderTheme({ defaultValue: "light" });
    expect(layer(group).content).toMatch(/^(none|normal)$/);
    const light = radio("Light").parentElement as HTMLElement;
    const highlight = document.createElement("span");
    highlight.style.cssText = "forced-color-adjust: none; background-color: Highlight";
    screen.container.append(highlight);
    expect(getComputedStyle(light).backgroundColor).toBe(
      getComputedStyle(highlight).backgroundColor,
    );
  });
});
