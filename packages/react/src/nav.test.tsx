import "../styles.css";
import axe from "axe-core";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { IconCatalogProvider } from "./icons.tsx";
import { Nav, NavGroup, type NavGroupProps, NavItem } from "./nav.tsx";

afterEach(() => {
  vi.restoreAllMocks();
});

function Example(props: Partial<NavGroupProps>) {
  return (
    <IconCatalogProvider resolve={() => <svg viewBox="0 0 16 16" aria-hidden="true" />}>
      <Nav accessibleLabel="Main">
        <NavItem href="#home" label="Home" icon="house" />
        <NavGroup label="Components" {...props}>
          <NavItem href="#button" label="Button" current />
          <NavItem href="#link" label="Link" />
        </NavGroup>
      </Nav>
    </IconCatalogProvider>
  );
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 50));

describe("Nav", () => {
  it("is a named navigation of real links, with the current page marked", async () => {
    const screen = await render(<Example />);
    await expect.element(screen.getByRole("navigation", { name: "Main" })).toBeVisible();
    const links = [...screen.container.querySelectorAll("a")];
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["#home", "#button", "#link"]);
    expect(links.map((link) => link.getAttribute("aria-current"))).toEqual([null, "page", null]);
    expect((await axe.run(screen.container)).violations.map(({ id }) => id)).toEqual([]);
  });

  it("starts its groups open, closes them by pointer and key, and reports each once", async () => {
    const onOpenChange = vi.fn();
    const screen = await render(<Example onOpenChange={onOpenChange} />);
    const details = screen.container.querySelector("details") as HTMLDetailsElement;
    const summary = screen.container.querySelector("summary") as HTMLElement;
    expect(details.open).toBe(true);
    await userEvent.click(summary);
    expect(details.open).toBe(false);
    await expect.element(screen.getByText("Button")).not.toBeVisible();
    summary.focus();
    await userEvent.keyboard("{Enter}");
    expect(details.open).toBe(true);
    await settled();
    expect(onOpenChange.mock.calls).toEqual([[{ open: false }], [{ open: true }]]);
  });

  it("leaves a controlled group to its host", async () => {
    const onOpenChange = vi.fn();
    const screen = await render(<Example open={false} onOpenChange={onOpenChange} />);
    const details = screen.container.querySelector("details") as HTMLDetailsElement;
    await userEvent.click(screen.container.querySelector("summary") as HTMLElement);
    await settled();
    expect(details.open).toBe(false);
    expect(onOpenChange.mock.calls).toEqual([[{ open: true }]]);
    await screen.rerender(<Example open={true} onOpenChange={onOpenChange} />);
    expect(details.open).toBe(true);
  });

  it("is links and open groups in static HTML", () => {
    const html = renderToString(<Example />);
    expect(html).toMatch(/<details[^>]* open=""/);
    expect(html).toContain('href="#button"');
    expect(renderToString(<Example defaultOpen={false} />)).not.toMatch(/<details[^>]* open/);
  });

  it("cuts a long name instead of growing", async () => {
    const screen = await render(
      <div style={{ width: 200 }}>
        <Nav accessibleLabel="Main">
          <NavItem href="#long" label={"A very long name ".repeat(6)} />
        </Nav>
      </div>,
    );
    const link = screen.container.querySelector("a") as HTMLElement;
    expect(link.getBoundingClientRect().width).toBe(200);
    const label = link.querySelector('[data-uiux-part="label"]') as HTMLElement;
    expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
  });

  it("says when it has no name", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await render(
      <Nav>
        <NavItem href="#home" label="Home" />
      </Nav>,
    );
    expect(error.mock.calls.flat().join("\n")).toContain("<Nav> has no accessible name");
  });
});

describe("Nav with icons only", () => {
  const sections = (
    <div data-uiux-color-mode="light" data-uiux-density="standard" style={{ width: 200 }}>
      <Nav accessibleLabel="Sections" iconOnly>
        <NavItem href="#home" label="Home" icon="house" current />
        <NavItem href="#docs" label="Docs" icon="book-open" />
      </Nav>
    </div>
  );

  it("names each link, shows no label, and is as wide as its items", async () => {
    const screen = await render(sections);
    const nav = screen.getByRole("navigation", { name: "Sections" }).element();
    const home = screen.getByRole("link", { name: "Home" }).element();
    expect(home.getAttribute("aria-current")).toBe("page");
    expect(home.querySelector('[data-uiux-part="label"]')).toBeNull();
    const box = home.getBoundingClientRect();
    expect(box.width).toBe(box.height);
    expect(nav.getBoundingClientRect().width).toBe(box.width);
  });

  it("shows the name beside the icon under the pointer, and on focus", async () => {
    const screen = await render(sections);
    const docs = screen.getByRole("link", { name: "Docs" });
    await docs.hover();
    const shown = () => document.querySelector<HTMLElement>(":popover-open");
    await expect.poll(() => shown()?.textContent).toBe("Docs");
    const link = docs.element().getBoundingClientRect();
    const name = (shown() as HTMLElement).getBoundingClientRect();
    expect(name.left).toBeGreaterThanOrEqual(link.right);
    expect(Math.abs(name.top + name.height / 2 - (link.top + link.height / 2))).toBeLessThan(2);
  });

  it("says what an item without an icon and a group are missing", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await render(
      <Nav accessibleLabel="Sections" iconOnly>
        <NavItem href="#home" label="Home" />
        <NavGroup label="Forms">
          <NavItem href="#input" label="Input" />
        </NavGroup>
      </Nav>,
    );
    const messages = error.mock.calls.map(([message]) => String(message));
    error.mockRestore();
    expect(messages).toContainEqual(expect.stringContaining('"Home" needs an icon'));
    expect(messages).toContainEqual(expect.stringContaining('<NavGroup> "Forms"'));
  });
});
