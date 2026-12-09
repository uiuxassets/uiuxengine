import type { Collection } from "./collection.ts";
import { isReachable, moveActive, type NavigationPolicy } from "./navigation.ts";

/**
 * Which item of a composite holds its one tab stop, with a roving `tabindex` (ADR 0048): the
 * selected item, as in tabs, or the item focused last, as in a toolbar.
 */
export interface FocusPolicy {
  tabStop: "selected" | "lastFocused";
}

/** Whether moving focus selects the item it lands on. */
export interface SelectionPolicy {
  followsFocus: boolean;
}

/**
 * Whether an item is activated when it's focused, or only by Enter or Space. Automatic suits items
 * whose effect is immediate and cheap, such as tabs whose panels are already rendered.
 */
export type ActivationPolicy = "automatic" | "manual";

/** The policies a composite combines. A composite without a selection has no selection policy. */
export interface CompositePolicy {
  navigation: NavigationPolicy;
  focus: FocusPolicy;
  selection?: SelectionPolicy;
  activation?: ActivationPolicy;
}

export const TABS_POLICY: CompositePolicy = {
  navigation: { disabled: "skip", wrap: true, orientation: "horizontal" },
  focus: { tabStop: "selected" },
  selection: { followsFocus: true },
  activation: "automatic",
};

export const TOOLBAR_POLICY: CompositePolicy = {
  navigation: { disabled: "skip", wrap: true, orientation: "horizontal" },
  focus: { tabStop: "lastFocused" },
};

/**
 * The key of the item that holds the composite's tab stop: the one the focus policy names while
 * navigation can reach it, else the first reachable item, else none.
 */
export function tabStop(
  collection: Collection,
  keys: { selected?: string | null; lastFocused?: string | null },
  focus: FocusPolicy,
  navigation: NavigationPolicy,
): string | null {
  const preferred = focus.tabStop === "selected" ? keys.selected : keys.lastFocused;
  if (isReachable(collection, preferred ?? null, navigation)) return preferred as string;
  return moveActive(collection, null, "first", navigation);
}
