import { type Collection, isEnabled } from "./collection.ts";

export type Move = "next" | "previous" | "first" | "last" | "pageNext" | "pagePrevious";

/** How many items Page Up and Page Down move. */
export const PAGE_SIZE = 10;

/**
 * How a component moves through its collection (ADR 0032). A listbox skips disabled items and
 * stops at the ends; a menu reaches disabled items, so they're announced, and wraps. Tabs and
 * toolbars are horizontal, so the arrow keys that move depend on the reading direction (ADR 0048).
 */
export interface NavigationPolicy {
  disabled: "skip" | "focusable";
  wrap: boolean;
  /** Which arrow keys move: ArrowUp and ArrowDown, or ArrowLeft and ArrowRight. Vertical by default. */
  orientation?: Orientation;
}

export type Orientation = "horizontal" | "vertical";

/** The reading direction, which decides whether ArrowRight moves to the next item or the previous. */
export type Direction = "ltr" | "rtl";

export const LISTBOX_NAVIGATION: NavigationPolicy = { disabled: "skip", wrap: false };
export const MENU_NAVIGATION: NavigationPolicy = { disabled: "focusable", wrap: true };

/**
 * The move an arrow key makes along an orientation: ArrowRight is the next item in left-to-right
 * text and the previous one in right-to-left text. Arrows across the orientation make none.
 */
export function arrowMove(
  orientation: Orientation,
  direction: Direction,
  key: string,
): "next" | "previous" | undefined {
  if (orientation === "vertical") {
    if (key === "ArrowDown") return "next";
    if (key === "ArrowUp") return "previous";
    return undefined;
  }
  if (key !== "ArrowRight" && key !== "ArrowLeft") return undefined;
  return (key === "ArrowRight") === (direction === "ltr") ? "next" : "previous";
}

/** Whether navigation can land on a key: any item when disabled ones are focusable. */
export function isReachable(
  collection: Collection,
  key: string | null,
  policy: NavigationPolicy = LISTBOX_NAVIGATION,
): key is string {
  if (key === null || !collection.items.has(key)) return false;
  return policy.disabled === "focusable" || isEnabled(collection, key);
}

function scan(
  collection: Collection,
  from: number,
  step: 1 | -1,
  policy: NavigationPolicy,
): string | null {
  for (let index = from; index >= 0 && index < collection.keys.length; index += step) {
    const key = collection.keys[index] ?? null;
    if (isReachable(collection, key, policy)) return key;
  }
  return null;
}

/**
 * The key a move makes active. By default it skips disabled items and doesn't wrap, so at an end
 * the active key stays; a policy may reach disabled items and wrap. With no active key, moving
 * forward starts at the first item and back at the last, and `first` and `last` give the first
 * and last reachable items. Page moves never wrap.
 */
export function moveActive(
  collection: Collection,
  active: string | null,
  move: Move,
  policy: NavigationPolicy = LISTBOX_NAVIGATION,
): string | null {
  const index = active === null ? -1 : (collection.items.get(active)?.index ?? -1);
  const first = () => scan(collection, 0, 1, policy);
  const last = () => scan(collection, collection.keys.length - 1, -1, policy);
  switch (move) {
    case "first":
      return first() ?? active;
    case "last":
      return last() ?? active;
    case "next":
      if (index === -1) return first() ?? active;
      return scan(collection, index + 1, 1, policy) ?? (policy.wrap ? first() : null) ?? active;
    case "previous":
      if (index === -1) return last() ?? active;
      return scan(collection, index - 1, -1, policy) ?? (policy.wrap ? last() : null) ?? active;
    case "pageNext":
    case "pagePrevious": {
      const step = move === "pageNext" ? "next" : "previous";
      const paging = { ...policy, wrap: false };
      let key = active;
      for (let count = 0; count < PAGE_SIZE; count++)
        key = moveActive(collection, key, step, paging);
      return key;
    }
  }
}

/**
 * The active key after the collection changed. An item that is still there and reachable stays
 * active wherever it moved. An active item that was removed, or disabled where disabled items are
 * skipped, hands over to the next reachable item after its old position, else the previous one,
 * else none.
 */
export function repairActive(
  collection: Collection,
  active: string | null,
  previous: Collection,
  policy: NavigationPolicy = LISTBOX_NAVIGATION,
): string | null {
  if (active === null || isReachable(collection, active, policy)) return active;
  const current = collection.items.get(active);
  const index = current?.index ?? previous.items.get(active)?.index;
  if (index === undefined) return null;
  const after = current ? index + 1 : index;
  return (
    scan(collection, after, 1, policy) ??
    scan(collection, Math.min(after, collection.keys.length) - 1, -1, policy)
  );
}
