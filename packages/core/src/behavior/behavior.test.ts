import { describe, expect, it } from "vitest";
import { defineContract, prop } from "../contract.ts";
import { type Collection, createCollection, isEnabled, itemText } from "./collection.ts";
import { TABS_POLICY, TOOLBAR_POLICY, tabStop } from "./composite.ts";
import { arrowMove, MENU_NAVIGATION, moveActive, repairActive } from "./navigation.ts";
import { clearSelection, selectItem, toggleItem } from "./selection.ts";
import { emptyTypeahead, isTyping, typeahead } from "./typeahead.ts";

const option = defineContract({
  id: "test.option",
  name: "option",
  version: "1.0.0",
  props: {
    value: prop.text({ required: true }),
    label: prop.text({ required: true }),
    disabled: prop.boolean({ default: false }),
  },
  item: { key: "value", text: "label", disabled: "disabled" },
  semantics: { role: "option" },
});

type Row = [value: string, label: string, disabled?: boolean];

function collectionOf(...rows: Row[]): Collection {
  const items = rows.map(([value, label, disabled]) => ({
    component: "test.option",
    props: { value, label, ...(disabled ? { disabled } : {}) },
  }));
  const { collection, issues } = createCollection(items, [option]);
  expect(issues).toEqual([]);
  return collection;
}

const fruit = collectionOf(
  ["apple", "Apple"],
  ["apricot", "Apricot"],
  ["banana", "Banana", true],
  ["blueberry", "Blueberry"],
  ["cherry", "Cherry"],
);

describe("collections", () => {
  it("read keys, text and disabled through the item descriptor", () => {
    expect(fruit.keys).toEqual(["apple", "apricot", "banana", "blueberry", "cherry"]);
    expect(fruit.items.get("banana")).toMatchObject({ index: 2, text: "Banana", disabled: true });
    expect(isEnabled(fruit, "banana")).toBe(false);
    expect(isEnabled(fruit, "missing")).toBe(false);
    expect(itemText(fruit, "cherry")).toBe("Cherry");
    expect(itemText(fruit, null)).toBeUndefined();
  });

  it("leave out and report empty, duplicate and unknown items", () => {
    const { collection, issues } = createCollection(
      [
        { component: "test.option", props: { value: "a", label: "A" } },
        { component: "test.option", props: { value: "a", label: "Again" } },
        { component: "test.option", props: { value: "", label: "Empty" } },
        { component: "test.other", props: { value: "b" } },
      ],
      [option],
      { path: "options" },
    );
    expect(collection.keys).toEqual(["a"]);
    expect(issues.map((issue) => [issue.code, issue.path])).toEqual([
      ["duplicate_key", "options.1.value"],
      ["missing_required", "options.2.value"],
      ["invalid_definition", "options.3"],
    ]);
  });

  it("treat reserved names as ordinary keys", () => {
    const hostile = collectionOf(["__proto__", "Proto"], ["constructor", "Constructor"]);
    expect(hostile.keys).toEqual(["__proto__", "constructor"]);
    expect(itemText(hostile, "__proto__")).toBe("Proto");
    expect(selectItem(hostile, null, "__proto__")).toBe("__proto__");
    expect(selectItem(hostile, null, "toString")).toBeNull();
  });
});

describe("selection", () => {
  it("selects one enabled item, and refuses disabled and unknown keys", () => {
    expect(selectItem(fruit, null, "apple")).toBe("apple");
    expect(selectItem(fruit, "apple", "banana")).toBe("apple");
    expect(selectItem(fruit, "apple", "missing")).toBe("apple");
    expect(clearSelection("apple")).toBeNull();
  });

  it("toggles items in collection order and keeps keys that name no item", () => {
    expect(toggleItem(fruit, [], "cherry")).toEqual(["cherry"]);
    expect(toggleItem(fruit, ["cherry"], "apple")).toEqual(["apple", "cherry"]);
    expect(toggleItem(fruit, ["apple", "cherry"], "apple")).toEqual(["cherry"]);
    expect(toggleItem(fruit, ["gone", "cherry"], "apple")).toEqual(["apple", "cherry", "gone"]);
    expect(toggleItem(fruit, ["cherry"], "banana")).toEqual(["cherry"]);
    expect(clearSelection(["cherry"])).toEqual([]);
  });
});

describe("navigation", () => {
  it("moves between enabled items without wrapping", () => {
    expect(moveActive(fruit, "apricot", "next")).toBe("blueberry");
    expect(moveActive(fruit, "blueberry", "previous")).toBe("apricot");
    expect(moveActive(fruit, "cherry", "next")).toBe("cherry");
    expect(moveActive(fruit, "apple", "previous")).toBe("apple");
    expect(moveActive(fruit, "blueberry", "first")).toBe("apple");
    expect(moveActive(fruit, "apple", "last")).toBe("cherry");
    expect(moveActive(fruit, null, "next")).toBe("apple");
    expect(moveActive(fruit, null, "previous")).toBe("cherry");
  });

  it("moves by a page and stops at the ends", () => {
    const many = collectionOf(
      ...Array.from(
        { length: 25 },
        (_, index): Row => [`k${index}`, `Item ${index}`, index === 11],
      ),
    );
    expect(moveActive(many, "k0", "pageNext")).toBe("k10");
    expect(moveActive(many, "k10", "pageNext")).toBe("k21");
    expect(moveActive(many, "k21", "pageNext")).toBe("k24");
    expect(moveActive(many, "k21", "pagePrevious")).toBe("k10");
    expect(moveActive(many, "k3", "pagePrevious")).toBe("k0");
  });

  it("stays still in a collection with nothing enabled", () => {
    const none = collectionOf(["a", "A", true], ["b", "B", true]);
    expect(moveActive(none, null, "next")).toBeNull();
    expect(moveActive(none, null, "first")).toBeNull();
  });

  it("reaches disabled items and wraps under the menu policy", () => {
    const menu = MENU_NAVIGATION;
    expect(moveActive(fruit, "apricot", "next", menu)).toBe("banana");
    expect(moveActive(fruit, "cherry", "next", menu)).toBe("apple");
    expect(moveActive(fruit, "apple", "previous", menu)).toBe("cherry");
    expect(moveActive(fruit, null, "next", menu)).toBe("apple");
    expect(moveActive(fruit, null, "previous", menu)).toBe("cherry");
    const ends = collectionOf(["a", "A", true], ["b", "B"], ["c", "C", true]);
    expect(moveActive(ends, null, "first", menu)).toBe("a");
    expect(moveActive(ends, null, "last", menu)).toBe("c");
    expect(moveActive(ends, "c", "pageNext", menu)).toBe("c");
  });

  it("wraps a skipping policy past disabled ends, and stays when it's the only item", () => {
    const ends = collectionOf(["a", "A", true], ["b", "B"], ["c", "C", true]);
    const wrap = { disabled: "skip", wrap: true } as const;
    expect(moveActive(ends, "b", "next", wrap)).toBe("b");
    expect(moveActive(fruit, "cherry", "next", wrap)).toBe("apple");
  });
});

describe("arrow keys along an orientation", () => {
  it("follow the reading direction across a horizontal composite", () => {
    expect(arrowMove("horizontal", "ltr", "ArrowRight")).toBe("next");
    expect(arrowMove("horizontal", "ltr", "ArrowLeft")).toBe("previous");
    expect(arrowMove("horizontal", "rtl", "ArrowRight")).toBe("previous");
    expect(arrowMove("horizontal", "rtl", "ArrowLeft")).toBe("next");
    expect(arrowMove("horizontal", "ltr", "ArrowDown")).toBeUndefined();
  });

  it("go down and up a vertical one, whatever the direction", () => {
    expect(arrowMove("vertical", "rtl", "ArrowDown")).toBe("next");
    expect(arrowMove("vertical", "rtl", "ArrowUp")).toBe("previous");
    expect(arrowMove("vertical", "ltr", "ArrowRight")).toBeUndefined();
  });
});

describe("the tab stop of a composite", () => {
  const { navigation: tabs, focus: selected } = TABS_POLICY;
  const { navigation: toolbar, focus: lastFocused } = TOOLBAR_POLICY;

  it("is the selected tab, or the first enabled one when that can't be reached", () => {
    expect(tabStop(fruit, { selected: "blueberry" }, selected, tabs)).toBe("blueberry");
    expect(tabStop(fruit, { selected: "banana" }, selected, tabs)).toBe("apple");
    expect(tabStop(fruit, { selected: "gone" }, selected, tabs)).toBe("apple");
    expect(tabStop(fruit, { selected: null, lastFocused: "cherry" }, selected, tabs)).toBe("apple");
  });

  it("is a toolbar's last focused item, else its first enabled one", () => {
    expect(tabStop(fruit, { lastFocused: "cherry" }, lastFocused, toolbar)).toBe("cherry");
    expect(tabStop(fruit, { selected: "cherry" }, lastFocused, toolbar)).toBe("apple");
    const startsDisabled = collectionOf(["a", "A", true], ["b", "B"]);
    expect(tabStop(startsDisabled, {}, lastFocused, toolbar)).toBe("b");
  });

  it("is none in a composite with nothing enabled", () => {
    const none = collectionOf(["a", "A", true]);
    expect(tabStop(none, { selected: "a" }, selected, tabs)).toBeNull();
  });

  it("is combined with the navigation each pattern uses", () => {
    expect(TABS_POLICY).toEqual({
      navigation: { disabled: "skip", wrap: true, orientation: "horizontal" },
      focus: { tabStop: "selected" },
      selection: { followsFocus: true },
      activation: "automatic",
    });
    expect(TOOLBAR_POLICY.selection).toBeUndefined();
    expect(moveActive(fruit, "cherry", "next", toolbar)).toBe("apple");
    expect(moveActive(fruit, "apricot", "next", tabs)).toBe("blueberry");
  });
});

describe("the active item when the collection changes", () => {
  const before = collectionOf(["a", "A"], ["b", "B"], ["c", "C"], ["d", "D"]);

  it("stays the same item when items are inserted or reordered", () => {
    const inserted = collectionOf(["new", "New"], ["a", "A"], ["b", "B"], ["c", "C"], ["d", "D"]);
    expect(repairActive(inserted, "b", before)).toBe("b");
    const reordered = collectionOf(["d", "D"], ["c", "C"], ["b", "B"], ["a", "A"]);
    expect(repairActive(reordered, "b", before)).toBe("b");
  });

  it("moves to the next enabled item when the active one is removed, else the previous", () => {
    expect(repairActive(collectionOf(["a", "A"], ["c", "C"], ["d", "D"]), "b", before)).toBe("c");
    expect(repairActive(collectionOf(["a", "A"], ["b", "B"], ["c", "C"]), "d", before)).toBe("c");
    expect(repairActive(collectionOf(["a", "A"], ["c", "C", true], ["d", "D"]), "b", before)).toBe(
      "d",
    );
    expect(repairActive(collectionOf(), "b", before)).toBeNull();
  });

  it("moves as if removed when the active item is disabled", () => {
    const disabled = collectionOf(["a", "A"], ["b", "B", true], ["c", "C"], ["d", "D"]);
    expect(repairActive(disabled, "b", before)).toBe("c");
    const last = collectionOf(["a", "A"], ["b", "B"], ["c", "C"], ["d", "D", true]);
    expect(repairActive(last, "d", before)).toBe("c");
  });

  it("stays on a disabled item, and hands over to one, under the menu policy", () => {
    const disabled = collectionOf(["a", "A"], ["b", "B", true], ["c", "C"], ["d", "D"]);
    expect(repairActive(disabled, "b", before, MENU_NAVIGATION)).toBe("b");
    const removed = collectionOf(["a", "A"], ["c", "C", true], ["d", "D"]);
    expect(repairActive(removed, "b", before, MENU_NAVIGATION)).toBe("c");
  });
});

describe("the selection when the collection changes", () => {
  it("keeps its keys, in the new collection order the next time it changes", () => {
    const reordered = collectionOf(["d", "D"], ["c", "C"], ["b", "B"], ["a", "A"]);
    expect(toggleItem(reordered, ["a", "c"], "b")).toEqual(["c", "b", "a"]);
    const inserted = collectionOf(["new", "New"], ["a", "A"], ["c", "C"]);
    expect(selectItem(inserted, "c", "missing")).toBe("c");
  });

  it("keeps a removed key, which names no item, and a disabled one, which can't be toggled off", () => {
    const removed = collectionOf(["a", "A"], ["c", "C"]);
    expect(itemText(removed, "b")).toBeUndefined();
    expect(selectItem(removed, "b", "missing")).toBe("b");
    expect(toggleItem(removed, ["b"], "a")).toEqual(["a", "b"]);
    const disabled = collectionOf(["a", "A"], ["b", "B", true]);
    expect(toggleItem(disabled, ["b"], "b")).toEqual(["b"]);
    expect(selectItem(disabled, "b", "a")).toBe("a");
  });
});

describe("typeahead", () => {
  it("matches the start of an item's text, ignoring case and disabled items", () => {
    const first = typeahead(fruit, null, emptyTypeahead, "B", 1000);
    expect(first.match).toBe("blueberry");
    expect(first.state).toEqual({ buffer: "b", at: 1000 });
  });

  it("keeps the active item while a longer buffer still matches it", () => {
    const a = typeahead(fruit, null, emptyTypeahead, "a", 1000);
    expect(a.match).toBe("apple");
    const ap = typeahead(fruit, a.match, a.state, "p", 1100);
    expect(ap.match).toBe("apple");
    const apr = typeahead(fruit, ap.match, ap.state, "r", 1200);
    expect(apr.match).toBe("apricot");
  });

  it("matches disabled items under the menu policy", () => {
    expect(typeahead(fruit, null, emptyTypeahead, "b", 1000, MENU_NAVIGATION).match).toBe("banana");
  });

  it("cycles through the items a repeated character starts", () => {
    const a = typeahead(fruit, "apple", emptyTypeahead, "a", 1000);
    expect(a.match).toBe("apricot");
    const aa = typeahead(fruit, a.match, a.state, "a", 1100);
    expect(aa.match).toBe("apple");
  });

  it("forgets typed characters after 500 ms", () => {
    const c = typeahead(fruit, null, emptyTypeahead, "c", 1000);
    expect(isTyping(c.state, 1499)).toBe(true);
    expect(isTyping(c.state, 1500)).toBe(false);
    const late = typeahead(fruit, c.match, c.state, "a", 1500);
    expect(late.state.buffer).toBe("a");
    expect(late.match).toBe("apple");
  });

  it("reports no match and keeps typing", () => {
    const z = typeahead(fruit, "apple", emptyTypeahead, "z", 1000);
    expect(z).toEqual({ state: { buffer: "z", at: 1000 }, match: null });
  });
});
