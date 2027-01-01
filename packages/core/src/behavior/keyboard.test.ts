import { describe, expect, it } from "vitest";
import {
  type KeyInput,
  type ListboxKeyAction,
  listboxKeyAction,
  type MenuKeyAction,
  type MenuTriggerKeyAction,
  menuKeyAction,
  menuTriggerKeyAction,
  type SelectKeyAction,
  searchKeyAction,
  selectKeyAction,
  type TabsKeyAction,
  type ToolbarKeyAction,
  tabsKeyAction,
  toolbarKeyAction,
} from "./keyboard.ts";

/** The Select keyboard contract from ADR 0026: key, state, and what happens. */
const selectContract: [
  key: KeyInput,
  state: { open: boolean; typing?: boolean },
  action: SelectKeyAction,
][] = [
  [{ key: "Enter" }, { open: false }, { type: "open", active: "selected" }],
  [{ key: " " }, { open: false }, { type: "open", active: "selected" }],
  [{ key: "ArrowDown" }, { open: false }, { type: "open", active: "selected" }],
  [{ key: "ArrowUp" }, { open: false }, { type: "open", active: "selected" }],
  [{ key: "Home" }, { open: false }, { type: "open", active: "first" }],
  [{ key: "End" }, { open: false }, { type: "open", active: "last" }],
  [{ key: "PageDown" }, { open: false }, { type: "none" }],
  [{ key: "PageUp" }, { open: false }, { type: "none" }],
  [{ key: "ArrowDown", altKey: true }, { open: false }, { type: "open", active: "selected" }],
  [{ key: "ArrowUp", altKey: true }, { open: false }, { type: "none" }],
  [{ key: "b" }, { open: false }, { type: "open", active: "match", character: "b" }],
  [{ key: "Escape" }, { open: false }, { type: "none" }],
  [{ key: "Tab" }, { open: false }, { type: "none" }],
  [{ key: "Enter" }, { open: true }, { type: "choose" }],
  [{ key: " " }, { open: true }, { type: "choose" }],
  [{ key: "ArrowDown" }, { open: true }, { type: "move", move: "next" }],
  [{ key: "ArrowUp" }, { open: true }, { type: "move", move: "previous" }],
  [{ key: "Home" }, { open: true }, { type: "move", move: "first" }],
  [{ key: "End" }, { open: true }, { type: "move", move: "last" }],
  [{ key: "PageDown" }, { open: true }, { type: "move", move: "pageNext" }],
  [{ key: "PageUp" }, { open: true }, { type: "move", move: "pagePrevious" }],
  [{ key: "ArrowDown", altKey: true }, { open: true }, { type: "none" }],
  [{ key: "ArrowUp", altKey: true }, { open: true }, { type: "choose" }],
  [{ key: "b" }, { open: true }, { type: "typeahead", character: "b" }],
  [{ key: " " }, { open: true, typing: true }, { type: "typeahead", character: " " }],
  [{ key: "Escape" }, { open: true }, { type: "close", by: "escape" }],
  [{ key: "Tab" }, { open: true }, { type: "close", by: "tab" }],
  [{ key: "a", ctrlKey: true }, { open: true }, { type: "none" }],
  [{ key: "a", metaKey: true }, { open: false }, { type: "none" }],
  [{ key: "Shift" }, { open: true }, { type: "none" }],
];

/** The multi-select listbox keyboard contract from ADR 0026. */
const listboxContract: [key: KeyInput, typing: boolean, action: ListboxKeyAction][] = [
  [{ key: "ArrowDown" }, false, { type: "move", move: "next" }],
  [{ key: "ArrowUp" }, false, { type: "move", move: "previous" }],
  [{ key: "Home" }, false, { type: "move", move: "first" }],
  [{ key: "End" }, false, { type: "move", move: "last" }],
  [{ key: " " }, false, { type: "toggle" }],
  [{ key: " " }, true, { type: "typeahead", character: " " }],
  [{ key: "c" }, false, { type: "typeahead", character: "c" }],
  [{ key: "Tab" }, false, { type: "none" }],
  [{ key: "Enter" }, false, { type: "none" }],
  [{ key: "a", ctrlKey: true }, false, { type: "none" }],
];

/** The menu button trigger's keyboard contract from ADR 0032. */
const menuTriggerContract: [key: KeyInput, open: boolean, action: MenuTriggerKeyAction][] = [
  [{ key: "Enter" }, false, { type: "open", focus: "first" }],
  [{ key: " " }, false, { type: "open", focus: "first" }],
  [{ key: "ArrowDown" }, false, { type: "open", focus: "first" }],
  [{ key: "ArrowUp" }, false, { type: "open", focus: "last" }],
  [{ key: "ArrowDown" }, true, { type: "open", focus: "first" }],
  [{ key: "Escape" }, true, { type: "close" }],
  [{ key: "Escape" }, false, { type: "none" }],
  [{ key: "Home" }, false, { type: "none" }],
  [{ key: "b" }, false, { type: "none" }],
  [{ key: "Tab" }, true, { type: "none" }],
  [{ key: "ArrowDown", altKey: true }, false, { type: "none" }],
];

/** The menu keyboard contract from ADR 0032, for focus on an item. */
const menuContract: [key: KeyInput, typing: boolean, action: MenuKeyAction][] = [
  [{ key: "ArrowDown" }, false, { type: "move", move: "next" }],
  [{ key: "ArrowUp" }, false, { type: "move", move: "previous" }],
  [{ key: "Home" }, false, { type: "move", move: "first" }],
  [{ key: "End" }, false, { type: "move", move: "last" }],
  [{ key: "Enter" }, false, { type: "activate" }],
  [{ key: " " }, false, { type: "activate" }],
  [{ key: " " }, true, { type: "typeahead", character: " " }],
  [{ key: "Enter" }, true, { type: "activate" }],
  [{ key: "Escape" }, false, { type: "close", by: "escape" }],
  [{ key: "Tab" }, false, { type: "close", by: "tab" }],
  [{ key: "c" }, false, { type: "typeahead", character: "c" }],
  [{ key: "PageDown" }, false, { type: "none" }],
  [{ key: "ArrowRight" }, false, { type: "none" }],
  [{ key: "a", metaKey: true }, false, { type: "none" }],
];

type CompositeState = { orientation: "horizontal" | "vertical"; direction: "ltr" | "rtl" };
const ltr: CompositeState = { orientation: "horizontal", direction: "ltr" };
const rtl: CompositeState = { orientation: "horizontal", direction: "rtl" };
const vertical: CompositeState = { orientation: "vertical", direction: "ltr" };

/** The tabs keyboard contract from ADR 0048, for focus on a tab. */
const tabsContract: [
  key: KeyInput,
  state: CompositeState & { activation: "automatic" | "manual" },
  action: TabsKeyAction,
][] = [
  [{ key: "ArrowRight" }, { ...ltr, activation: "automatic" }, { type: "move", move: "next" }],
  [{ key: "ArrowLeft" }, { ...ltr, activation: "automatic" }, { type: "move", move: "previous" }],
  [{ key: "ArrowRight" }, { ...rtl, activation: "automatic" }, { type: "move", move: "previous" }],
  [{ key: "ArrowLeft" }, { ...rtl, activation: "automatic" }, { type: "move", move: "next" }],
  [{ key: "ArrowDown" }, { ...ltr, activation: "automatic" }, { type: "none" }],
  [{ key: "ArrowUp" }, { ...ltr, activation: "automatic" }, { type: "none" }],
  [{ key: "ArrowDown" }, { ...vertical, activation: "automatic" }, { type: "move", move: "next" }],
  [
    { key: "ArrowUp" },
    { ...vertical, activation: "automatic" },
    { type: "move", move: "previous" },
  ],
  [{ key: "ArrowRight" }, { ...vertical, activation: "automatic" }, { type: "none" }],
  [{ key: "Home" }, { ...ltr, activation: "automatic" }, { type: "move", move: "first" }],
  [{ key: "End" }, { ...rtl, activation: "automatic" }, { type: "move", move: "last" }],
  [{ key: "Enter" }, { ...ltr, activation: "automatic" }, { type: "none" }],
  [{ key: " " }, { ...ltr, activation: "automatic" }, { type: "none" }],
  [{ key: "Enter" }, { ...ltr, activation: "manual" }, { type: "select" }],
  [{ key: " " }, { ...ltr, activation: "manual" }, { type: "select" }],
  [{ key: "ArrowRight" }, { ...ltr, activation: "manual" }, { type: "move", move: "next" }],
  [{ key: "PageDown" }, { ...ltr, activation: "automatic" }, { type: "none" }],
  [{ key: "Tab" }, { ...ltr, activation: "automatic" }, { type: "none" }],
  [{ key: "a" }, { ...ltr, activation: "automatic" }, { type: "none" }],
  [{ key: "ArrowRight", altKey: true }, { ...ltr, activation: "automatic" }, { type: "none" }],
  [{ key: "ArrowLeft", metaKey: true }, { ...ltr, activation: "automatic" }, { type: "none" }],
  [{ key: "Home", ctrlKey: true }, { ...ltr, activation: "automatic" }, { type: "none" }],
];

/** The toolbar keyboard contract from ADR 0048, for focus on an item. */
const toolbarContract: [key: KeyInput, state: CompositeState, action: ToolbarKeyAction][] = [
  [{ key: "ArrowRight" }, ltr, { type: "move", move: "next" }],
  [{ key: "ArrowLeft" }, ltr, { type: "move", move: "previous" }],
  [{ key: "ArrowRight" }, rtl, { type: "move", move: "previous" }],
  [{ key: "ArrowLeft" }, rtl, { type: "move", move: "next" }],
  [{ key: "ArrowDown" }, ltr, { type: "none" }],
  [{ key: "ArrowUp" }, ltr, { type: "none" }],
  [{ key: "ArrowDown" }, vertical, { type: "move", move: "next" }],
  [{ key: "ArrowLeft" }, vertical, { type: "none" }],
  [{ key: "Home" }, ltr, { type: "move", move: "first" }],
  [{ key: "End" }, ltr, { type: "move", move: "last" }],
  [{ key: "Enter" }, ltr, { type: "none" }],
  [{ key: " " }, ltr, { type: "none" }],
  [{ key: "Escape" }, ltr, { type: "none" }],
  [{ key: "Tab" }, ltr, { type: "none" }],
  [{ key: "b" }, ltr, { type: "none" }],
  [{ key: "ArrowRight", ctrlKey: true }, ltr, { type: "none" }],
  [{ key: "End", metaKey: true }, ltr, { type: "none" }],
];

describe("the tabs keyboard contract", () => {
  it.each(tabsContract)("%o while %o", (key, state, action) => {
    expect(tabsKeyAction(state, key)).toEqual(action);
  });
});

describe("the toolbar keyboard contract", () => {
  it.each(toolbarContract)("%o while %o", (key, state, action) => {
    expect(toolbarKeyAction(state, key)).toEqual(action);
  });
});

describe("the Select keyboard contract", () => {
  it.each(selectContract)("%o while %o", (key, state, action) => {
    expect(selectKeyAction({ typing: false, ...state }, key)).toEqual(action);
  });
});

describe("the multi-select listbox keyboard contract", () => {
  it.each(listboxContract)("%o while typing is %s", (key, typing, action) => {
    expect(listboxKeyAction({ typing }, key)).toEqual(action);
  });
});

describe("the menu button trigger keyboard contract", () => {
  it.each(menuTriggerContract)("%o while open is %s", (key, open, action) => {
    expect(menuTriggerKeyAction({ open }, key)).toEqual(action);
  });
});

describe("the menu keyboard contract", () => {
  it.each(menuContract)("%o while typing is %s", (key, typing, action) => {
    expect(menuKeyAction({ typing }, key)).toEqual(action);
  });
});

describe("searchKeyAction", () => {
  it.each([
    ["ArrowDown", { type: "move", move: "next" }],
    ["ArrowUp", { type: "move", move: "previous" }],
    ["PageDown", { type: "move", move: "pageNext" }],
    ["PageUp", { type: "move", move: "pagePrevious" }],
    ["Enter", { type: "open" }],
    ["Escape", { type: "clear" }],
    ["Home", { type: "none" }],
    ["End", { type: "none" }],
    ["Tab", { type: "none" }],
    ["a", { type: "none" }],
    [" ", { type: "none" }],
  ])("%s", (key, action) => {
    expect(searchKeyAction({ filled: true }, { key })).toEqual(action);
  });

  it("leaves Escape in an empty field to what it is in", () => {
    expect(searchKeyAction({ filled: false }, { key: "Escape" })).toEqual({ type: "none" });
  });

  it("opens with a modifier too, and leaves other keys with one to the field", () => {
    expect(searchKeyAction({ filled: true }, { key: "Enter", metaKey: true })).toEqual({
      type: "open",
    });
    expect(searchKeyAction({ filled: true }, { key: "ArrowUp", metaKey: true })).toEqual({
      type: "none",
    });
  });
});
