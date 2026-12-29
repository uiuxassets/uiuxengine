import "../../styles.css";
import { isEnabled, listboxKeyAction, moveActive, toggleItem } from "@uiuxengine/core/behavior";
import { emitCSS } from "@uiuxengine/core/css";
import { listContract, listDesign, listItemContract, listItemDesign } from "@uiuxengine/fixtures";
import { collections } from "@uiuxengine/tokens";
import axe from "axe-core";
import type { KeyboardEvent, ReactNode } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { render } from "vitest-browser-react";
import { IconCatalogProvider, useIconRenderer } from "../icons.tsx";
import { renderParts } from "../parts.tsx";
import { useComponent } from "../use-component.ts";
import { type ItemTypes, useActiveKey, useItems } from "./collection.ts";
import { useControllableState } from "./controllable.ts";
import { ItemOwnerProvider, useItemBinding, useItemIds } from "./items.tsx";
import { useTypeahead } from "./typeahead.ts";

/**
 * A multi-select listbox built on the list fixtures, used only by tests. It is the second consumer
 * of the collection, selection, navigation and typeahead logic that Select uses (ADR 0023).
 */

interface ItemProps {
  value: string;
  label: string;
  detail?: string;
  disabled?: boolean;
}

function ListboxItem(input: ItemProps) {
  const renderIcon = useIconRenderer();
  const binding = useItemBinding(input.value);
  const { props, rootProps } = useComponent(
    listItemContract,
    listItemDesign,
    input,
    undefined,
    binding?.state,
  );
  const values = props as Record<string, unknown>;
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the listbox handles the keyboard for its options
    // biome-ignore lint/a11y/noStaticElementInteractions: the role is option, from the contract
    <div
      {...rootProps}
      id={binding?.id}
      onPointerMove={binding?.onPointerMove}
      onClick={binding?.onClick}
    >
      {renderParts(
        listItemDesign,
        { props: values },
        {
          text: (prop) => String(values[prop] ?? ""),
          icon: (node) => renderIcon("icon" in node.source ? node.source.icon : undefined),
        },
      )}
    </div>
  );
}

const itemTypes: ItemTypes = new Map([[ListboxItem, listItemContract]]);

interface ListboxProps {
  label: string;
  value?: readonly string[];
  defaultValue?: readonly string[];
  onValueChange?: (payload: { value: readonly string[] }) => void;
  children: ReactNode;
}

function Listbox({ label, value, defaultValue, onValueChange, children }: ListboxProps) {
  const items = useItems(children, itemTypes);
  const { collection } = items;
  const selection = useControllableState<readonly string[]>({
    name: "Listbox value",
    controlled: value,
    defaultValue,
    fallback: [],
    onChange: (next) => onValueChange?.({ value: next }),
  });
  const [active, setActive] = useActiveKey(collection);
  const ids = useItemIds();
  const typeahead = useTypeahead();
  const nodes = items.children.map(({ node }) => node);
  const { props, rootProps } = useComponent(
    listContract,
    listDesign,
    { label, items: nodes },
    undefined,
    { value: selection.value },
  );

  const toggle = (key: string) => selection.request(toggleItem(collection, selection.value, key));
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const action = listboxKeyAction({ typing: typeahead.typing(event.timeStamp) }, event);
    if (action.type === "none") return;
    event.preventDefault();
    if (action.type === "move") setActive(moveActive(collection, active, action.move));
    else if (action.type === "toggle") {
      if (active !== null) toggle(active);
    } else {
      const match = typeahead.type(collection, active, action.character, event.timeStamp);
      if (match !== null) setActive(match);
    }
  };
  const onFocus = () => {
    if (active !== null) return;
    const selected = selection.value.find((key) => isEnabled(collection, key));
    setActive(selected ?? moveActive(collection, null, "first"));
  };

  const owner = {
    item: (key: string) => ({
      state: { active: key === active, selected: selection.value.includes(key) },
      id: ids(key),
      onPointerMove: () => {
        if (isEnabled(collection, key)) setActive(key);
      },
      onClick: () => {
        if (!isEnabled(collection, key)) return;
        setActive(key);
        toggle(key);
      },
    }),
  };
  const values = props as Record<string, unknown>;
  return (
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role is listbox, from the contract
    // biome-ignore lint/a11y/noStaticElementInteractions: the role is listbox, from the contract
    <div
      {...rootProps}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a listbox is interactive and takes focus
      tabIndex={0}
      aria-activedescendant={active === null ? undefined : ids(active)}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
    >
      <ItemOwnerProvider owner={owner}>
        {renderParts(
          listDesign,
          { props: values },
          {
            text: (prop) => String(values[prop] ?? ""),
            icon: () => null,
            itemKey: (_, index) => items.children[index]?.key,
          },
        )}
      </ItemOwnerProvider>
    </div>
  );
}

const style = document.createElement("style");
beforeAll(() => {
  style.textContent = [listContract, listItemContract]
    .map((contract, index) =>
      emitCSS(contract, index === 0 ? listDesign : listItemDesign, collections),
    )
    .join("\n");
  document.head.append(style);
});
afterAll(() => style.remove());

const folders = [
  { value: "inbox", label: "Inbox" },
  { value: "drafts", label: "Drafts" },
  { value: "archive", label: "Archive", disabled: true },
  { value: "deleted", label: "Deleted" },
  { value: "done", label: "Done" },
];

async function renderListbox(props: Partial<ListboxProps> = {}, items = folders) {
  const screen = await render(
    <IconCatalogProvider resolve={(ref) => <svg data-icon={ref.id} aria-hidden="true" />}>
      <div data-uiux-color-mode="light">
        <Listbox label="Folders" {...props}>
          {items.map((item) => (
            <ListboxItem key={item.value} {...item} />
          ))}
        </Listbox>
      </div>
    </IconCatalogProvider>,
  );
  const listbox = screen.getByRole("listbox", { name: "Folders" });
  return { screen, listbox, element: listbox.element() as HTMLElement };
}

function activeLabel(element: HTMLElement): string | null {
  const id = element.getAttribute("aria-activedescendant");
  const option = id ? document.getElementById(id) : null;
  return option?.querySelector('[data-uiux-part="label"]')?.textContent ?? null;
}

describe("a multi-select listbox on the shared behavior", () => {
  it("is a multi-selectable listbox of options with no axe violations", async () => {
    const { screen, element } = await renderListbox({ defaultValue: ["drafts"] });
    await expect
      .element(screen.getByRole("listbox"))
      .toHaveAttribute("aria-multiselectable", "true");
    const options = screen.getByRole("option").all();
    expect(options).toHaveLength(5);
    const [inbox, drafts, archive] = options;
    if (!inbox || !drafts || !archive) throw new Error("Options didn't render");
    await expect.element(drafts).toHaveAttribute("aria-selected", "true");
    await expect.element(drafts).toHaveAttribute("data-uiux-selected", "");
    await expect.element(inbox).toHaveAttribute("aria-selected", "false");
    await expect.element(archive).toHaveAttribute("aria-disabled", "true");
    const results = await axe.run(element.parentElement ?? element);
    expect(results.violations.map(({ id }) => id)).toEqual([]);
  });

  it("follows its keyboard contract: arrows skip disabled options and Space toggles", async () => {
    const onValueChange = vi.fn();
    const { element } = await renderListbox({ onValueChange });
    element.focus();
    await vi.waitFor(() => expect(activeLabel(element)).toBe("Inbox"));
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(activeLabel(element)).toBe("Deleted");
    await userEvent.keyboard(" ");
    expect(onValueChange).toHaveBeenLastCalledWith({ value: ["deleted"] });
    await userEvent.keyboard("{Home} ");
    expect(onValueChange).toHaveBeenLastCalledWith({ value: ["inbox", "deleted"] });
    await userEvent.keyboard("{End}{End}");
    expect(activeLabel(element)).toBe("Done");
    await userEvent.keyboard("{ArrowDown}");
    expect(activeLabel(element)).toBe("Done");
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(activeLabel(element)).toBe("Drafts");
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });

  it("moves by typeahead and cycles through options with the same first letter", async () => {
    const { element } = await renderListbox();
    element.focus();
    await userEvent.keyboard("d");
    expect(activeLabel(element)).toBe("Drafts");
    await userEvent.keyboard("d");
    expect(activeLabel(element)).toBe("Deleted");
    await userEvent.keyboard("d");
    expect(activeLabel(element)).toBe("Done");
  });

  it("toggles by pointer and keeps a controlled value until the host changes it", async () => {
    const onValueChange = vi.fn();
    const { screen } = await renderListbox({ value: [], onValueChange });
    await screen.getByRole("option", { name: "Done" }).click();
    expect(onValueChange).toHaveBeenCalledWith({ value: ["done"] });
    await expect
      .element(screen.getByRole("option", { name: "Done" }))
      .toHaveAttribute("aria-selected", "false");
    await screen.getByRole("option", { name: "Archive" }).click({ force: true });
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it("keeps the active option when options are inserted, and hands over when it is removed", async () => {
    const { screen, element } = await renderListbox();
    element.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(activeLabel(element)).toBe("Drafts");
    const rerender = (items: typeof folders) =>
      screen.rerender(
        <IconCatalogProvider resolve={(ref) => <svg data-icon={ref.id} aria-hidden="true" />}>
          <div data-uiux-color-mode="light">
            <Listbox label="Folders">
              {items.map((item) => (
                <ListboxItem key={item.value} {...item} />
              ))}
            </Listbox>
          </div>
        </IconCatalogProvider>,
      );
    await rerender([{ value: "new", label: "New" }, ...folders]);
    expect(activeLabel(element)).toBe("Drafts");
    await rerender(folders.filter((item) => item.value !== "drafts"));
    expect(activeLabel(element)).toBe("Deleted");
  });
});
