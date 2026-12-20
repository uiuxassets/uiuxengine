import "../styles.css";
import { icon } from "@uiuxengine/core";
import { IconGear } from "@uiuxicons/react/icons/gear";
import { IconPlay } from "@uiuxicons/react/icons/play";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Button } from "./button.tsx";
import { IconCatalogProvider } from "./icons.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

function computed(element: Element) {
  return getComputedStyle(element);
}

/** Resolves a CSS variable in the context of an element to its computed background color. */
function colorOf(variable: string, within: Element) {
  const probe = document.createElement("span");
  probe.style.backgroundColor = `var(${variable})`;
  within.append(probe);
  const value = computed(probe).backgroundColor;
  probe.remove();
  return value;
}

describe("Button", () => {
  it("renders a native button with the contract defaults", async () => {
    const screen = await render(<Button label="Run analysis" />);
    const button = screen.getByRole("button", { name: "Run analysis" });
    await expect.element(button).toHaveAttribute("type", "button");
    await expect.element(button).toHaveClass("uiux-button");
    await expect.element(button).toHaveAttribute("data-uiux-variant", "secondary");
    await expect.element(button).toHaveAttribute("data-uiux-size", "md");
    await expect.element(button).toHaveAttribute("data-uiux-has-label", "");
  });

  it("accepts children as the label", async () => {
    const screen = await render(<Button variant="primary">Save</Button>);
    await expect.element(screen.getByRole("button", { name: "Save" })).toBeVisible();
  });

  it("takes its height from the density tokens", async () => {
    const heights: Record<string, number> = {};
    for (const density of ["compact", "standard", "comfortable"]) {
      const screen = await render(
        <div data-uiux-density={density}>
          <Button label="Run" />
        </div>,
      );
      heights[density] = screen.getByRole("button").element().getBoundingClientRect().height;
      await screen.unmount();
    }
    expect(heights).toEqual({ compact: 28, standard: 32, comfortable: 40 });
  });

  it("follows density and theme attributes on the root element", async () => {
    const root = document.documentElement;
    const screen = await render(<Button label="Run" />);
    const button = screen.getByRole("button").element();
    try {
      root.dataset.uiuxDensity = "compact";
      expect(button.getBoundingClientRect().height).toBe(28);
      root.dataset.uiuxDensity = "comfortable";
      expect(button.getBoundingClientRect().height).toBe(40);
      const background = () =>
        computed(button).getPropertyValue("--uiux-color-action-secondary-bg");
      root.dataset.uiuxTheme = "light";
      const light = background();
      root.dataset.uiuxTheme = "dark";
      expect(background()).not.toBe(light);
    } finally {
      delete root.dataset.uiuxDensity;
      delete root.dataset.uiuxTheme;
    }
  });

  it("takes its colors from the active theme", async () => {
    const screen = await render(
      <>
        <div data-uiux-theme="light">
          <Button label="Light" />
        </div>
        <div data-uiux-theme="dark">
          <Button label="Dark" />
        </div>
      </>,
    );
    const light = screen.getByRole("button", { name: "Light" }).element();
    const dark = screen.getByRole("button", { name: "Dark" }).element();
    expect(computed(light).backgroundColor).toBe(
      colorOf("--uiux-color-action-secondary-bg", light),
    );
    expect(computed(dark).backgroundColor).toBe(colorOf("--uiux-color-action-secondary-bg", dark));
    expect(computed(light).backgroundColor).not.toBe(computed(dark).backgroundColor);
  });
});

describe("Button icons", () => {
  it("renders UI/UX Icons components as line regular, hidden from assistive technology", async () => {
    const screen = await render(
      <>
        <Button label="Run" leadingIcon={IconPlay} />
        <span data-testid="line">
          <IconPlay variant="line" weight="regular" />
        </span>
        <span data-testid="solid">
          <IconPlay variant="solid" />
        </span>
      </>,
    );
    const svg = screen.container.querySelector('[data-uiux-part="leading-icon"] > svg');
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    const line = screen.getByTestId("line").element().querySelector("svg");
    const solid = screen.getByTestId("solid").element().querySelector("svg");
    expect(svg?.innerHTML).toBe(line?.innerHTML);
    expect(svg?.innerHTML).not.toBe(solid?.innerHTML);
    const box = svg?.getBoundingClientRect();
    expect([box?.width, box?.height]).toEqual([16, 16]);
  });

  it("resolves ids and references through the catalog", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const screen = await render(
      <>
        <Button label="Unregistered" leadingIcon="play-unregistered" />
        <IconCatalogProvider icons={{ play: IconPlay }}>
          <Button label="Shorthand" leadingIcon="play" />
          <Button label="Reference" leadingIcon={icon("play", { variant: "solid" })} />
        </IconCatalogProvider>
      </>,
    );
    const iconIn = (name: string) =>
      screen
        .getByRole("button", { name })
        .element()
        .querySelector('[data-uiux-part="leading-icon"] svg');
    expect(iconIn("Unregistered")).toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Unknown icon "play-unregistered"'));
    expect(iconIn("Shorthand")).not.toBeNull();
    expect(iconIn("Reference")?.innerHTML).not.toBe(iconIn("Shorthand")?.innerHTML);
  });

  it("renders icons from another library through a resolve function", async () => {
    const screen = await render(
      <IconCatalogProvider
        resolve={(ref) => <svg data-testid={`custom-${ref.id}-${ref.variant}-${ref.weight}`} />}
      >
        <Button label="Star" leadingIcon={icon("star", { weight: "bold" })} />
      </IconCatalogProvider>,
    );
    await expect.element(screen.getByTestId("custom-star-line-bold")).toBeInTheDocument();
  });

  it("renders a square icon-only button named by accessibleLabel", async () => {
    const screen = await render(<Button accessibleLabel="Settings" leadingIcon={IconGear} />);
    const button = screen.getByRole("button", { name: "Settings" });
    await expect.element(button).not.toHaveAttribute("data-uiux-has-label");
    const box = button.element().getBoundingClientRect();
    expect([box.width, box.height]).toEqual([32, 32]);
  });

  it("puts an icon as far from the edge as an icon-only button does, in every size and density", async () => {
    const insets: Record<string, number> = {};
    for (const density of ["compact", "standard", "comfortable"]) {
      for (const size of ["sm", "md", "lg"] as const) {
        const screen = await render(
          <div data-uiux-density={density}>
            <Button size={size} accessibleLabel="Settings" leadingIcon={IconGear} />
            <Button size={size} label="Run" />
            <Button size={size} label="Run" leadingIcon={IconPlay} />
            <Button size={size} label="Run" trailingIcon={IconPlay} />
            <Button size={size} label="Run" leadingIcon={IconPlay} trailingIcon={IconPlay} />
            <Button size={size} label="Run" loading />
          </div>,
        );
        const [iconOnly, labelOnly, leading, trailing, both, loading] = [
          ...screen.container.querySelectorAll("button"),
        ];
        if (!iconOnly || !labelOnly || !leading || !trailing || !both || !loading) {
          throw new Error("Buttons didn't render");
        }
        const box = (button: Element, part: string) => {
          const element = button.querySelector(`[data-uiux-part="${part}"]`);
          if (!element) throw new Error(`No ${part}`);
          return element.getBoundingClientRect();
        };
        const edge = (button: Element) => button.getBoundingClientRect();
        // Rounded, because Firefox lays text out at subpixel widths.
        const startGap = (button: Element, part: string) =>
          Math.round(box(button, part).left - edge(button).left);
        const endGap = (button: Element, part: string) =>
          Math.round(edge(button).right - box(button, part).right);
        const name = `${size} in ${density}`;
        const inset = startGap(iconOnly, "leading-icon");
        expect(endGap(iconOnly, "leading-icon"), name).toBe(inset);
        expect(startGap(leading, "leading-icon"), name).toBe(inset);
        expect(endGap(trailing, "trailing-icon"), name).toBe(inset);
        expect(startGap(both, "leading-icon"), name).toBe(inset);
        expect(endGap(both, "trailing-icon"), name).toBe(inset);
        expect(startGap(loading, "spinner"), name).toBe(inset);
        const labelSide = startGap(labelOnly, "label");
        expect(endGap(labelOnly, "label"), name).toBe(labelSide);
        expect(endGap(leading, "label"), name).toBe(labelSide);
        expect(startGap(trailing, "label"), name).toBe(labelSide);
        expect(leading.hasAttribute("data-uiux-has-leading-icon"), name).toBe(true);
        expect(trailing.hasAttribute("data-uiux-has-trailing-icon"), name).toBe(true);
        expect(labelOnly.hasAttribute("data-uiux-has-leading-icon"), name).toBe(false);
        insets[name] = inset;
        await screen.unmount();
      }
    }
    expect(insets).toEqual({
      "sm in compact": 5,
      "md in compact": 6,
      "lg in compact": 8,
      "sm in standard": 6,
      "md in standard": 8,
      "lg in standard": 10,
      "sm in comfortable": 8,
      "md in comfortable": 10,
      "lg in comfortable": 14,
    });
  });

  it("reports contract violations in development", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await render(<Button leadingIcon={IconGear} />);
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining("A button needs a label or an accessibleLabel."),
    );
  });
});

describe("Button interaction", () => {
  it("is pressed with pointer, Enter and Space", async () => {
    const onPress = vi.fn();
    const screen = await render(<Button label="Run" onPress={onPress} />);
    const button = screen.getByRole("button");
    await userEvent.click(button);
    await userEvent.keyboard("{Tab}");
    button.element().focus();
    expect(document.activeElement).toBe(button.element());
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard(" ");
    expect(onPress).toHaveBeenCalledTimes(3);
  });

  // WebKit on macOS moves Tab to buttons only when the system's "Press Tab to highlight each item" is on.
  it.skipIf(server.browser === "webkit")("is reachable with Tab", async () => {
    const screen = await render(
      <>
        <input aria-label="Before" />
        <Button label="Next" />
      </>,
    );
    screen.getByRole("textbox").element().focus();
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("button").element());
  });

  it("stays focusable but ignores presses while loading", async () => {
    const onPress = vi.fn();
    const screen = await render(
      <Button label="Save" loading leadingIcon={IconPlay} onPress={onPress} />,
    );
    const button = screen.getByRole("button", { name: "Save" });
    await expect.element(button).toHaveAttribute("aria-disabled", "true");
    await expect.element(button).toHaveAttribute("aria-busy", "true");
    await expect.element(button).not.toHaveAttribute("disabled");
    const element = button.element();
    expect(element.querySelector('[data-uiux-part="spinner"] svg')).not.toBeNull();
    expect(element.querySelector('[data-uiux-part="leading-icon"]')).toBeNull();
    await userEvent.click(button, { force: true });
    element.focus();
    await userEvent.keyboard("{Enter}");
    expect(onPress).not.toHaveBeenCalled();
  });

  it("uses the native disabled attribute", async () => {
    const onPress = vi.fn();
    const screen = await render(<Button label="Delete" disabled onPress={onPress} />);
    const button = screen.getByRole("button");
    await expect.element(button).toBeDisabled();
    (button.element() as HTMLButtonElement).click();
    expect(onPress).not.toHaveBeenCalled();
  });

  it("lets onClick cancel the press", async () => {
    const onPress = vi.fn();
    const screen = await render(
      <Button label="Run" onClick={(event) => event.preventDefault()} onPress={onPress} />,
    );
    await userEvent.click(screen.getByRole("button"));
    expect(onPress).not.toHaveBeenCalled();
  });

  // `press` has no payload, so onPress gets nothing. onClick gets the DOM event.
  it("calls onPress with no arguments", async () => {
    const onPress = vi.fn();
    const screen = await render(<Button label="Run" onPress={onPress} />);
    await userEvent.click(screen.getByRole("button"));
    expect(onPress).toHaveBeenCalledExactlyOnceWith();
  });

  /** Renders a Button in a disabled fieldset next to a disabled one, for comparison. */
  async function renderInDisabledFieldset() {
    const ref = { current: null as HTMLButtonElement | null };
    const screen = await render(
      <form data-uiux-theme="light">
        <fieldset disabled>
          <Button label="Send" variant="primary" ref={ref} />
        </fieldset>
        <Button label="Reference" variant="primary" disabled />
      </form>,
    );
    const button = screen.getByRole("button", { name: "Send" }).element() as HTMLButtonElement;
    const reference = screen.getByRole("button", { name: "Reference" }).element();
    return { screen, button, reference, ref };
  }

  it("looks disabled in a disabled fieldset, and passes on its ref", async () => {
    const { button, reference, ref } = await renderInDisabledFieldset();
    expect(button.matches(":disabled")).toBe(true);
    await vi.waitFor(() => expect(button).toHaveAttribute("data-uiux-disabled"));
    expect(getComputedStyle(button).backgroundColor).toBe(
      getComputedStyle(reference).backgroundColor,
    );
    expect(ref.current).toBe(button);
  });

  it("is enabled again once its fieldset is", async () => {
    const { screen, button } = await renderInDisabledFieldset();
    await vi.waitFor(() => expect(button).toHaveAttribute("data-uiux-disabled"));
    screen.container.querySelector("fieldset")?.removeAttribute("disabled");
    await vi.waitFor(() => expect(button).not.toHaveAttribute("data-uiux-disabled"));
    expect(button.matches(":disabled")).toBe(false);
  });
});

describe("Button accessibility", () => {
  for (const theme of ["light", "dark"]) {
    it(`has no axe violations as an icon-only button in the ${theme} theme`, async () => {
      const screen = await render(
        <div
          data-uiux-theme={theme}
          style={{ background: "var(--uiux-color-bg-canvas)", padding: 16 }}
        >
          {(["primary", "secondary", "ghost", "danger"] as const).map((variant) => (
            <Button
              key={variant}
              variant={variant}
              accessibleLabel={`${variant} settings`}
              leadingIcon={IconGear}
            />
          ))}
        </div>,
      );
      const results = await axe.run(screen.container, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] },
      });
      expect(results.violations.map(({ id, nodes }) => ({ id, nodes: nodes.length }))).toEqual([]);
    });
  }
});
