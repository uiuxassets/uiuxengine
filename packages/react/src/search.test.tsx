import { type ReactNode, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import "@uiuxengine/react/styles.css";
import { Popover } from "./popover.tsx";
import { Search, SearchField, SearchItem, SearchList } from "./search.tsx";

const PAGES = ["Badge", "Bar", "Button", "Checkbox", "Code Block"];

interface PagesProps {
  log?: (event: string) => void;
  links?: boolean;
  /** What stands between the field and the list. */
  between?: ReactNode;
  pages?: readonly string[];
  height?: number;
}

function Pages({ log = () => {}, links = false, between, pages = PAGES, height }: PagesProps) {
  const [text, setText] = useState("");
  const found = pages.filter((page) => page.toLowerCase().includes(text.toLowerCase()));
  return (
    <div data-uiux-color-mode="light" data-uiux-density="standard" style={{ width: 240 }}>
      <Search
        value={text}
        onValueChange={({ value }) => {
          log(`text ${value}`);
          setText(value);
        }}
      >
        <SearchField accessibleLabel="Search pages" placeholder="Search" />
        {between}
        <div style={{ display: "flex", flexDirection: "column", height }}>
          <SearchList
            accessibleLabel="Pages"
            emptyText="No pages match"
            onItemPress={({ value }) => log(`open ${value}`)}
          >
            {found.map((page) => (
              <SearchItem
                key={page}
                value={page}
                label={page}
                detail="Component"
                {...(links ? { href: `#${page}` } : {})}
              />
            ))}
          </SearchList>
        </div>
      </Search>
    </div>
  );
}

async function renderPages(props: PagesProps = {}) {
  const events: string[] = [];
  const screen = await render(<Pages {...props} log={(event) => events.push(event)} />);
  const field = screen.getByRole("combobox", { name: "Search pages" });
  const active = () => {
    const id = field.element().getAttribute("aria-activedescendant");
    const selected = [...screen.container.querySelectorAll('[aria-selected="true"]')];
    expect(selected.map((element) => element.id)).toEqual(id === null ? [] : [id]);
    return selected[0]?.querySelector('[data-uiux-part="label"]')?.textContent;
  };
  return { screen, field, events, active };
}

describe("Search", () => {
  it("connects the field to the list, wherever they stand", async () => {
    const { screen, field } = await renderPages({ between: <p>Between</p> });
    const list = screen.getByRole("listbox", { name: "Pages" });
    await expect.element(field).toHaveAttribute("aria-controls", list.element().id);
    await expect.element(field).toHaveAttribute("aria-expanded", "true");
    await expect.element(field).toHaveAttribute("aria-autocomplete", "list");
  });

  it("moves through the results with focus in the field, and opens the active one", async () => {
    const { field, events, active } = await renderPages();
    await field.click();
    expect(active()).toBe("Badge");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect.poll(active).toBe("Button");
    await userEvent.keyboard("{ArrowUp}");
    await expect.poll(active).toBe("Bar");
    await expect.element(field).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(events).toEqual(["open Bar"]);
  });

  it("starts at the best result again after each change of the text", async () => {
    const { field, active } = await renderPages();
    await field.click();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    await expect.poll(active).toBe("Button");
    await userEvent.keyboard("b");
    await expect.poll(active).toBe("Badge");
  });

  it("says when nothing matches, outside the list", async () => {
    const { screen, field, events, active } = await renderPages();
    await field.fill("zz");
    await expect.element(screen.getByRole("status")).toHaveTextContent("No pages match");
    await expect.element(field).toHaveAttribute("aria-expanded", "false");
    expect(active()).toBeUndefined();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(events).toEqual(["text zz"]);
  });

  it("clears with Escape and with its button, and keeps focus", async () => {
    const { screen, field, events } = await renderPages();
    await field.fill("bar");
    await userEvent.keyboard("{Escape}");
    await expect.element(field).toHaveValue("");
    await field.fill("bar");
    await screen.getByRole("button", { name: "Clear" }).click();
    await expect.element(field).toHaveValue("");
    await expect.element(field).toHaveFocus();
    expect(events).toEqual(["text bar", "text ", "text bar", "text "]);
    expect(screen.getByRole("button", { name: "Clear" }).query()).toBeNull();
  });

  it("follows the pointer, and a click chooses without taking focus", async () => {
    const { screen, field, events, active } = await renderPages();
    await field.click();
    const option = screen.getByRole("option", { name: "Checkbox Component" });
    await option.hover();
    await expect.poll(active).toBe("Checkbox");
    await option.click();
    expect(events).toEqual(["open Checkbox"]);
    await expect.element(field).toHaveFocus();
  });

  it("opens links as links, and leaves one for a new tab to the browser", async () => {
    const { screen, field, events } = await renderPages({ links: true });
    const clicks: boolean[] = [];
    const listen = (event: MouseEvent) => {
      clicks.push(event.ctrlKey);
      event.preventDefault();
    };
    window.addEventListener("click", listen);
    const option = screen.getByRole("option", { name: "Badge Component" }).element();
    expect(option.tagName).toBe("A");
    expect(option.getAttribute("href")).toBe("#Badge");
    (field.element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}{Control>}{Enter}{/Control}");
    window.removeEventListener("click", listen);
    expect(clicks).toEqual([false, true]);
    expect(events).toEqual(["open Badge"]);
  });

  it("scrolls in the height it is given, and shows the result it moves to", async () => {
    const pages = Array.from({ length: 40 }, (_, index) => `Page ${index}`);
    const { screen, field } = await renderPages({ pages, height: 120 });
    // The listbox itself, which a search field's keys scroll.
    const list = screen.getByRole("listbox").element() as HTMLElement;
    expect(list.clientHeight).toBe(120);
    await field.click();
    await userEvent.keyboard("{PageDown}");
    await expect.poll(() => list.scrollTop).toBeGreaterThan(0);
    await field.fill("Page");
    await expect.poll(() => list.scrollTop).toBe(0);
  });

  it("clears before it closes the popover it is in", async () => {
    const screen = await render(
      <Popover label="Open a page">
        <Pages />
      </Popover>,
    );
    await screen.getByRole("button", { name: "Open a page" }).click();
    const field = screen.getByRole("combobox", { name: "Search pages" });
    await expect.element(field).toHaveFocus();
    await userEvent.keyboard("bar{Escape}");
    await expect.element(field).toHaveValue("");
    expect(document.querySelector(":popover-open")).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => document.querySelector(":popover-open")).toBeNull();
  });
});

describe("SearchField on its own", () => {
  it("is a searchbox that holds its text", async () => {
    const onValueChange = vi.fn();
    const screen = await render(
      <SearchField accessibleLabel="Filter rows" defaultValue="a" onValueChange={onValueChange} />,
    );
    const field = screen.getByRole("searchbox", { name: "Filter rows" });
    await field.fill("ab");
    await userEvent.keyboard("{Escape}");
    await expect.element(field).toHaveValue("");
    expect(onValueChange.mock.calls).toEqual([[{ value: "ab" }], [{ value: "" }]]);
  });

  it("is as high as an input of its size", async () => {
    for (const [size, height] of [
      ["sm", 24],
      ["md", 28],
      ["lg", 32],
    ] as const) {
      const screen = await render(
        <div data-uiux-density="standard">
          <SearchField accessibleLabel={size} size={size} />
        </div>,
      );
      const root = screen.container.querySelector(".uiux-search-field");
      expect(root?.getBoundingClientRect().height, size).toBe(height);
    }
  });
});
