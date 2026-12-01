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
  selectKeyAction,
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
