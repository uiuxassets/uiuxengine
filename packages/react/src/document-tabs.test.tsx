import "../styles.css";
import axe from "axe-core";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Button } from "./button.tsx";
import { DocumentTab, DocumentTabList } from "./document-tabs.tsx";
import { TabPanel, Tabs } from "./tabs.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

interface Page {
  value: string;
  label: string;
  preview?: boolean;
}

const pages: Page[] = [
  { value: "/docs/", label: "Docs" },
  { value: "/theming/", label: "Theming" },
  { value: "/button/", label: "Button", preview: true },
];

/** A host that accepts what its list asks for, as an application does. */
function Open({
  initial = pages,
  start = "/theming/",
  width = 600,
  dir,
  log = () => {},
}: {
  initial?: Page[];
  start?: string;
  width?: number;
  dir?: "ltr" | "rtl";
  log?: (event: string) => void;
}) {
  const [open, setOpen] = useState(initial);
  const [value, setValue] = useState<string | null>(start);
  return (
    <div data-uiux-color-mode="light" data-uiux-density="standard" dir={dir} style={{ width }}>
      <Tabs
        value={value}
        onValueChange={(payload) => {
          log(`show ${payload.value}`);
          setValue(payload.value);
        }}
      >
        <DocumentTabList
          accessibleLabel="Open pages"
          onTabClose={(payload) => {
            log(`close ${payload.value}`);
            setOpen((before) => before.filter((page) => page.value !== payload.value));
          }}
          onTabKeep={(payload) => {
            log(`keep ${payload.value}`);
            setOpen((before) =>
              before.map((page) =>
                page.value === payload.value ? { ...page, preview: false } : page,
              ),
            );
          }}
        >
          {open.map((page) => (
            <DocumentTab key={page.value} {...page} />
          ))}
        </DocumentTabList>
        {open.map((page) => (
          <TabPanel key={page.value} value={page.value}>
            <input aria-label={`Note on ${page.label}`} />
          </TabPanel>
        ))}
      </Tabs>
    </div>
  );
}

async function renderOpen(props: Parameters<typeof Open>[0] = {}) {
  const events: string[] = [];
  const screen = await render(<Open {...props} log={(event) => events.push(event)} />);
  const tab = (name: string) => screen.getByRole("tab", { name }).element() as HTMLElement;
  const names = () =>
    [...screen.container.querySelectorAll('[role="tab"]')].map((element) => element.textContent);
  const close = (name: string) =>
    tab(name).querySelector('[data-uiux-part="close"]') as HTMLElement;
  const shown = () =>
    screen.container.querySelector('[role="tab"][aria-selected="true"]')?.textContent;
  return { screen, events, tab, names, close, shown };
}

describe("DocumentTabList", () => {
  it("relates each tab to its panel, hides the close button from a screen reader, and passes axe", async () => {
    const { screen, tab, close } = await renderOpen();
    const docs = tab("Docs");
    const panel = document.getElementById(docs.getAttribute("aria-controls") ?? "");
    expect(panel?.getAttribute("role")).toBe("tabpanel");
    expect(panel?.getAttribute("aria-labelledby")).toBe(docs.id);
    expect(panel?.hidden).toBe(true);
    expect(close("Docs").getAttribute("aria-hidden")).toBe("true");
    expect(docs.getAttribute("aria-keyshortcuts")).toBe("Delete");
    expect([tab("Docs"), tab("Theming"), tab("Button")].map(({ tabIndex }) => tabIndex)).toEqual([
      -1, 0, -1,
    ]);
    const results = await axe.run(screen.container, {
      runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"],
      rules: { region: { enabled: false } },
    });
    expect(results.violations.map(({ id, nodes }) => `${id} ${nodes[0]?.html}`)).toEqual([]);
  });

  it("shows a document with a click and the arrow keys, and keeps the state of the others", async () => {
    const { screen, events, tab, shown } = await renderOpen();
    await userEvent.fill(screen.getByLabelText("Note on Theming"), "draft");
    await userEvent.click(tab("Docs"));
    expect(shown()).toBe("Docs");
    tab("Docs").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(tab("Theming"));
    expect(shown()).toBe("Theming");
    expect((screen.getByLabelText("Note on Theming").element() as HTMLInputElement).value).toBe(
      "draft",
    );
    expect(events).toEqual(["show /docs/", "show /theming/"]);
  });

  it("closes a tab that isn't shown with its button or a middle click, and shows the same one", async () => {
    const { events, tab, names, close, shown } = await renderOpen();
    await userEvent.click(close("Docs"));
    await expect.poll(names).toEqual(["Theming", "Button"]);
    expect(shown()).toBe("Theming");
    await userEvent.click(tab("Button"), { button: "middle" });
    await expect.poll(names).toEqual(["Theming"]);
    expect(events).toEqual(["close /docs/", "close /button/"]);
  });

  it("shows and focuses the next tab when the one in focus is closed from the keyboard", async () => {
    for (const key of ["{Delete}", "{Backspace}"]) {
      const { screen, events, tab, names, shown } = await renderOpen();
      tab("Theming").focus();
      await userEvent.keyboard(key);
      await expect.poll(names).toEqual(["Docs", "Button"]);
      expect(shown(), key).toBe("Button");
      expect(document.activeElement, key).toBe(tab("Button"));
      await userEvent.keyboard(key);
      await expect.poll(names).toEqual(["Docs"]);
      expect(document.activeElement, key).toBe(tab("Docs"));
      await userEvent.keyboard(key);
      await expect.poll(names).toEqual([]);
      expect(
        events.filter((event) => event.startsWith("close")),
        key,
      ).toHaveLength(3);
      await screen.unmount();
    }
  });

  it("keeps a preview with a double click or Enter, and shows one in italics", async () => {
    for (const keep of ["double click", "Enter"]) {
      const { screen, events, tab } = await renderOpen({ start: "/button/" });
      const style = (name: string) =>
        getComputedStyle(tab(name).querySelector('[data-uiux-part="label"]') as Element).fontStyle;
      expect([style("Button"), style("Docs")]).toEqual(["italic", "normal"]);
      if (keep === "Enter") {
        tab("Button").focus();
        await userEvent.keyboard("{Enter}");
      } else await userEvent.dblClick(tab("Button"));
      await expect.poll(() => style("Button")).toBe("normal");
      expect(events.filter((event) => event.startsWith("keep"))).toEqual(["keep /button/"]);
      // A kept one has nothing left to keep.
      await userEvent.dblClick(tab("Docs"));
      expect(events.filter((event) => event.startsWith("keep"))).toHaveLength(1);
      await screen.unmount();
    }
  });

  it("scrolls sideways to the shown tab, with its focus ring inside the strip", async () => {
    const many = Array.from({ length: 12 }, (_, index) => ({
      value: `/${index}/`,
      label: `Page number ${index}`,
    }));
    for (const dir of ["ltr", "rtl"] as const) {
      const { screen, tab } = await renderOpen({ initial: many, start: "/0/", width: 320, dir });
      const strip = screen.getByRole("tablist").element();
      expect(strip.scrollWidth).toBeGreaterThan(strip.clientWidth);
      expect(strip.clientWidth).toBeLessThanOrEqual(320);
      tab("Page number 0").focus();
      await userEvent.keyboard("{End}");
      const inside = () => {
        const outer = strip.getBoundingClientRect();
        const inner = tab("Page number 11").getBoundingClientRect();
        return inner.left >= outer.left - 1 && inner.right <= outer.right + 1;
      };
      await expect.poll(inside).toBe(true);
      const ring = getComputedStyle(tab("Page number 11"));
      expect(Number.parseFloat(ring.outlineOffset)).toBe(-Number.parseFloat(ring.outlineWidth));
      await screen.unmount();
    }
  });

  it("scrolls with a wheel that turns one way, and leaves the page alone until it ends", async () => {
    const many = Array.from({ length: 12 }, (_, index) => ({
      value: `/${index}/`,
      label: `Page number ${index}`,
    }));
    const { screen } = await renderOpen({ initial: many, start: "/0/", width: 320 });
    const strip = screen.getByRole("tablist").element();
    const wheel = (deltaY: number) => {
      const event = new WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true });
      strip.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(wheel(100)).toBe(true);
    expect(strip.scrollLeft).toBe(100);
    strip.scrollLeft = strip.scrollWidth;
    expect(wheel(100)).toBe(false);
  });

  it("keeps the action after the tabs, outside the tab list and in view", async () => {
    const pages = Array.from({ length: 12 }, (_, index) => `Page ${index}`);
    const onPress = vi.fn();
    const screen = await render(
      <div data-uiux-color-mode="light" data-uiux-density="standard" style={{ width: 400 }}>
        <DocumentTabList
          accessibleLabel="Open pages"
          action={<Button variant="ghost" size="sm" label="Open" onPress={onPress} />}
        >
          {pages.map((page) => (
            <DocumentTab key={page} value={page} label={page} />
          ))}
        </DocumentTabList>
      </div>,
    );
    const list = screen.getByRole("tablist", { name: "Open pages" }).element();
    const action = screen.getByRole("button", { name: "Open", exact: true });
    expect(list.contains(action.element())).toBe(false);
    const strip = screen.container.querySelector(".uiux-document-tab-list") as HTMLElement;
    expect(list.scrollWidth).toBeGreaterThan(list.clientWidth);
    expect(action.element().getBoundingClientRect().right).toBeLessThanOrEqual(
      strip.getBoundingClientRect().right,
    );
    (action.element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowLeft}");
    await expect.element(action).toHaveFocus();
  });
});
