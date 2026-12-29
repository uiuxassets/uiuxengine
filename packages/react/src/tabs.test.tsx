import "../styles.css";
import axe from "axe-core";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commands, server, userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Tab, TabList, TabPanel, Tabs, type TabsProps } from "./tabs.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

interface ViewsProps extends TabsProps {
  views?: string[];
  disabled?: string[];
  dir?: "ltr" | "rtl";
  list?: boolean;
}

function Views({
  views = ["react", "spec", "events"],
  disabled = [],
  dir,
  list = true,
  ...props
}: ViewsProps) {
  return (
    <div dir={dir}>
      <Tabs {...props}>
        {list ? (
          <TabList accessibleLabel="Output">
            {views.map((view) => (
              <Tab key={view} value={view} label={view} disabled={disabled.includes(view)} />
            ))}
          </TabList>
        ) : null}
        {views.map((view) => (
          <TabPanel key={view} value={view}>
            <p>{view} panel</p>
          </TabPanel>
        ))}
      </Tabs>
    </div>
  );
}

async function renderViews(props: ViewsProps = {}) {
  const screen = await render(<Views defaultValue="react" {...props} />);
  const tab = (name: string) => screen.getByRole("tab", { name }).element() as HTMLButtonElement;
  const panel = (name: string) =>
    screen.getByText(`${name} panel`).element().closest<HTMLElement>(".uiux-tab-panel");
  return { screen, tab, panel };
}

function Accepting() {
  const [value, setValue] = useState<string | null>("react");
  return <Views value={value} onValueChange={(payload) => setValue(payload.value)} />;
}

describe("Tabs", () => {
  it("relate each tab to its panel, show only the selected one, and have no axe violations", async () => {
    const { screen, tab, panel } = await renderViews();
    const list = screen.getByRole("tablist", { name: "Output" }).element();
    expect(list.contains(tab("react"))).toBe(true);
    expect(tab("react").getAttribute("aria-selected")).toBe("true");
    expect(tab("spec").getAttribute("aria-selected")).toBe("false");
    for (const name of ["react", "spec", "events"]) {
      const element = panel(name);
      expect(element?.getAttribute("role")).toBe("tabpanel");
      expect(tab(name).getAttribute("aria-controls")).toBe(element?.id);
      expect(element?.getAttribute("aria-labelledby")).toBe(tab(name).id);
      expect(element?.hidden).toBe(name !== "react");
      expect(element?.tabIndex).toBe(0);
    }
    expect(getComputedStyle(panel("spec") as HTMLElement).display).toBe("none");
    expect(screen.getByRole("tabpanel", { name: "react" }).element()).toBe(panel("react"));
    const results = await axe.run(screen.container);
    expect(results.violations.map(({ id }) => id)).toEqual([]);
  });

  it("select a tab a person presses, and report it", async () => {
    const onValueChange = vi.fn();
    const { tab, panel } = await renderViews({ onValueChange });
    await tab("spec").click();
    expect(tab("spec").getAttribute("aria-selected")).toBe("true");
    expect(panel("spec")?.hidden).toBe(false);
    expect(panel("react")?.hidden).toBe(true);
    expect(onValueChange.mock.calls).toEqual([[{ value: "spec" }]]);
  });

  it("keep one tab stop, on the selected tab", async () => {
    const { tab } = await renderViews({ defaultValue: "spec" });
    expect([tab("react").tabIndex, tab("spec").tabIndex, tab("events").tabIndex]).toEqual([
      -1, 0, -1,
    ]);
  });

  it("move along the tabs with the arrow keys, wrapping, and select the tab they land on", async () => {
    const onValueChange = vi.fn();
    const { tab } = await renderViews({ onValueChange });
    tab("react").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(tab("spec"));
    expect(tab("spec").getAttribute("aria-selected")).toBe("true");
    expect(tab("spec").tabIndex).toBe(0);
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(document.activeElement).toBe(tab("react"));
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(tab("events"));
    await userEvent.keyboard("{Home}");
    expect(document.activeElement).toBe(tab("react"));
    await userEvent.keyboard("{End}");
    expect(document.activeElement).toBe(tab("events"));
    expect(onValueChange.mock.calls.map(([payload]) => payload.value)).toEqual([
      "spec",
      "events",
      "react",
      "events",
      "react",
      "events",
    ]);
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(tab("events"));
  });

  it("skip a disabled tab, which can't be pressed", async () => {
    const onValueChange = vi.fn();
    const { tab } = await renderViews({ disabled: ["spec"], onValueChange });
    expect(tab("spec").disabled).toBe(true);
    tab("react").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(tab("events"));
    await userEvent.click(tab("spec"), { force: true });
    expect(tab("spec").getAttribute("aria-selected")).toBe("false");
    expect(onValueChange.mock.calls).toEqual([[{ value: "events" }]]);
  });

  it("follow the reading direction in right-to-left text", async () => {
    const { tab } = await renderViews({ dir: "rtl" });
    tab("react").focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(tab("spec"));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(tab("react"));
  });

  it("leave keys with a modifier to the browser", async () => {
    const { tab } = await renderViews();
    tab("react").focus();
    await userEvent.keyboard("{Control>}{ArrowRight}{/Control}");
    expect(document.activeElement).toBe(tab("react"));
  });

  // WebKit on macOS moves Tab to buttons only when the system's "Press Tab to highlight each item" is on.
  it.skipIf(server.browser === "webkit")(
    "move Tab from the selected tab to its panel",
    async () => {
      const screen = await render(
        <>
          <button type="button">Before</button>
          <Views defaultValue="spec" />
        </>,
      );
      const tab = (name: string) => screen.getByRole("tab", { name }).element();
      const panel = (name: string) =>
        screen.getByText(`${name} panel`).element().closest<HTMLElement>(".uiux-tab-panel");
      (screen.getByRole("button", { name: "Before" }).element() as HTMLElement).focus();
      await userEvent.tab();
      expect(document.activeElement).toBe(tab("spec"));
      await userEvent.tab();
      expect(document.activeElement).toBe(panel("spec"));
    },
  );

  it("keep showing the host's tab when it refuses, and the tab when it accepts", async () => {
    const onValueChange = vi.fn();
    const { screen, tab, panel } = await renderViews({ value: "react", onValueChange });
    tab("react").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onValueChange).toHaveBeenCalledWith({ value: "spec" });
    expect(document.activeElement).toBe(tab("spec"));
    expect(tab("react").getAttribute("aria-selected")).toBe("true");
    expect(panel("react")?.hidden).toBe(false);

    await screen.rerender(<Accepting />);
    await tab("events").click();
    expect(panel("events")?.hidden).toBe(false);
  });

  it("keep a hidden panel mounted, so it keeps its state", async () => {
    const screen = await render(
      <Tabs defaultValue="a">
        <TabList accessibleLabel="Views">
          <Tab value="a" label="A" />
          <Tab value="b" label="B" />
        </TabList>
        <TabPanel value="a">
          <input aria-label="Note" />
        </TabPanel>
        <TabPanel value="b">
          <p>B</p>
        </TabPanel>
      </Tabs>,
    );
    const note = screen.getByRole("textbox", { name: "Note" });
    await note.fill("kept");
    await screen.getByRole("tab", { name: "B" }).click();
    await screen.getByRole("tab", { name: "A" }).click();
    expect((note.element() as HTMLInputElement).value).toBe("kept");
  });

  it("hand the selection and focus to the next tab when the selected one is removed", async () => {
    const onValueChange = vi.fn();
    const { screen, tab, panel } = await renderViews({ defaultValue: "spec", onValueChange });
    tab("spec").focus();
    await screen.rerender(
      <Views defaultValue="spec" onValueChange={onValueChange} views={["react", "events"]} />,
    );
    await expect.poll(() => tab("events").getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(tab("events"));
    expect(panel("events")?.hidden).toBe(false);
    expect(onValueChange).toHaveBeenLastCalledWith({ value: "events" });
  });

  it("hand the selection to the next tab when the selected one is disabled", async () => {
    const { screen, tab } = await renderViews({ defaultValue: "events" });
    await screen.rerender(<Views defaultValue="events" disabled={["events"]} />);
    await expect.poll(() => tab("spec").getAttribute("aria-selected")).toBe("true");
  });

  it("keep the selection on the same tab when tabs are added and reordered", async () => {
    const { screen, tab } = await renderViews({ defaultValue: "spec" });
    await screen.rerender(<Views defaultValue="spec" views={["events", "spec", "react", "log"]} />);
    expect(tab("spec").getAttribute("aria-selected")).toBe("true");
    expect(tab("spec").tabIndex).toBe(0);
  });

  it("relate a tab to its panel only while the panel is mounted", async () => {
    const screen = await render(
      <Tabs defaultValue="a">
        <TabList accessibleLabel="Views">
          <Tab value="a" label="A" />
          <Tab value="b" label="B" />
        </TabList>
        <TabPanel value="a">A</TabPanel>
      </Tabs>,
    );
    const b = screen.getByRole("tab", { name: "B" }).element();
    expect(b.hasAttribute("aria-controls")).toBe(false);
    expect(screen.getByRole("tab", { name: "A" }).element().getAttribute("aria-controls")).toBe(
      screen.getByRole("tabpanel").element().id,
    );
  });

  it("show every panel as plain content while they have no tab list", async () => {
    const { screen, panel } = await renderViews({ list: false });
    for (const name of ["react", "spec", "events"]) {
      expect(panel(name)?.hidden).toBe(false);
      expect(panel(name)?.hasAttribute("role")).toBe(false);
      expect(panel(name)?.hasAttribute("tabindex")).toBe(false);
    }
    await screen.rerender(<Views defaultValue="react" />);
    await expect.poll(() => panel("spec")?.hidden).toBe(true);
    expect(panel("react")?.getAttribute("role")).toBe("tabpanel");
  });

  it("let a tab list without a root hold its own value", async () => {
    const onValueChange = vi.fn();
    const screen = await render(
      <TabList accessibleLabel="Views" defaultValue="a" onValueChange={onValueChange}>
        <Tab value="a" label="A" />
        <Tab value="b" label="B" />
      </TabList>,
    );
    const b = screen.getByRole("tab", { name: "B" });
    await b.click();
    expect(b.element().getAttribute("aria-selected")).toBe("true");
    expect(b.element().hasAttribute("aria-controls")).toBe(false);
    expect(onValueChange).toHaveBeenCalledWith({ value: "b" });
  });

  it("ask for a name, and report a value no tab has", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await render(
      <Tabs value="missing">
        <TabList>
          <Tab value="a" label="A" />
        </TabList>
      </Tabs>,
    );
    const messages = error.mock.calls.map(([message]) => String(message));
    expect(messages).toContain(
      "[uiuxengine] <TabList> has no accessible name. Set accessibleLabel or aria-labelledby.",
    );
    expect(messages).toContain(
      '[uiuxengine] <TabList> The value "missing" isn\'t the value of any tab.',
    );
  });
});

describe("The selected tab's sliding underline", () => {
  afterEach(async () => {
    await commands.emulateMedia({ forcedColors: null, reducedMotion: null });
  });

  const listOf = (screen: { container: HTMLElement }) =>
    screen.container.querySelector<HTMLElement>(".uiux-tab-list") as HTMLElement;
  const frameOf = (list: Element) =>
    list.querySelector<HTMLElement>('[data-uiux-part="tabs"]') as HTMLElement;
  const layer = (list: Element) => getComputedStyle(frameOf(list), "::before");
  const mode = (list: Element) => list.getAttribute("data-uiux-indicator");
  const underline = (tab: Element) =>
    tab.querySelector<HTMLElement>(':scope > [data-uiux-part="indicator"]') as HTMLElement;

  /** Within a twentieth of a pixel: Firefox lays out in sixtieths. */
  const expectCovers = (list: Element, part: Element) => {
    const frame = frameOf(list).getBoundingClientRect();
    const box = part.getBoundingClientRect();
    const style = layer(list);
    expect(Number.parseFloat(style.left)).toBeCloseTo(box.left - frame.left, 1);
    expect(Number.parseFloat(style.top)).toBeCloseTo(box.top - frame.top, 1);
    expect(Number.parseFloat(style.width)).toBeCloseTo(box.width, 1);
    expect(Number.parseFloat(style.height)).toBeCloseTo(box.height, 1);
  };

  /** The properties the layer moves by at the moment. */
  const moves = (list: Element) =>
    frameOf(list)
      .getAnimations({ subtree: true })
      .map((animation) => (animation as CSSTransition).transitionProperty);

  /** Views whose underline moves for as long as a test needs, until `finish` ends the move. */
  const renderSlowViews = async () => {
    const views = await renderViews();
    const list = listOf(views.screen);
    views.screen.container.style.setProperty("--uiux-duration-movement", "60s");
    const finish = async () => {
      await vi.waitFor(() => expect(moves(list)).toContain("left"));
      for (const animation of frameOf(list).getAnimations({ subtree: true })) animation.finish();
      await vi.waitFor(() => expect(mode(list)).toBe("placed"));
    };
    return { ...views, list, finish };
  };

  it("draws the selected tab's underline on one layer, which the tab then doesn't", async () => {
    const { screen, tab } = await renderViews();
    const list = listOf(screen);
    expect(mode(list)).toBe("placed");
    expectCovers(list, underline(tab("react")));
    const probe = document.createElement("span");
    probe.style.backgroundColor = "var(--uiux-color-item-indicator)";
    screen.container.append(probe);
    expect(layer(list).backgroundColor).toBe(getComputedStyle(probe).backgroundColor);
    expect(getComputedStyle(underline(tab("react"))).backgroundColor).toBe("rgba(0, 0, 0, 0)");
  });

  it("slides to the tab selected next, then settles", async () => {
    const { tab, list, finish } = await renderSlowViews();
    await userEvent.click(tab("events"));
    expect(mode(list)).toBe("moving");
    await finish();
    expectCovers(list, underline(tab("events")));
  });

  it("slides with the arrow keys too", async () => {
    const { tab, list, finish } = await renderSlowViews();
    tab("react").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(mode(list)).toBe("moving");
    await finish();
    expectCovers(list, underline(tab("spec")));
  });

  it("doesn't slide when motion is reduced", async () => {
    await commands.emulateMedia({ reducedMotion: "reduce" });
    const { screen, tab } = await renderViews();
    const list = listOf(screen);
    await userEvent.click(tab("spec"));
    expect(layer(list).transitionDuration).toBe("0s");
    expect(mode(list)).toBe("placed");
    expectCovers(list, underline(tab("spec")));
  });

  it("leaves the selected tab to draw its own underline in forced colors", async () => {
    await commands.emulateMedia({ forcedColors: "active" });
    const { screen, tab } = await renderViews();
    expect(layer(listOf(screen)).content).toMatch(/^(none|normal)$/);
    const highlight = document.createElement("span");
    highlight.style.cssText = "forced-color-adjust: none; background-color: Highlight";
    screen.container.append(highlight);
    expect(getComputedStyle(underline(tab("react"))).backgroundColor).toBe(
      getComputedStyle(highlight).backgroundColor,
    );
  });
});
