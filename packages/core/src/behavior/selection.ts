import { type Collection, isEnabled } from "./collection.ts";

/**
 * Selects one item. A disabled key, or one the collection doesn't have, leaves the selection
 * unchanged.
 */
export function selectItem(
  collection: Collection,
  current: string | null,
  key: string,
): string | null {
  return isEnabled(collection, key) ? key : current;
}

/**
 * Adds an item to a multiple selection or removes it, keeping the keys in collection order. Keys
 * that name no item stay, after the others, because the Engine never rewrites application state.
 */
export function toggleItem(
  collection: Collection,
  current: readonly string[],
  key: string,
): readonly string[] {
  if (!isEnabled(collection, key)) return current;
  const chosen = new Set(current);
  if (chosen.has(key)) chosen.delete(key);
  else chosen.add(key);
  const known = collection.keys.filter((candidate) => chosen.has(candidate));
  const stale = current.filter((candidate) => !collection.items.has(candidate));
  return [...known, ...stale];
}

/** An empty selection of the same kind. */
export function clearSelection(current: string | null): null;
export function clearSelection(current: readonly string[]): readonly string[];
export function clearSelection(
  current: string | null | readonly string[],
): null | readonly string[] {
  return Array.isArray(current) ? [] : null;
}
