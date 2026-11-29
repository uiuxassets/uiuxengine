import type { ComponentContract } from "../contract.ts";
import type { ContentItem } from "../design.ts";
import { type Issue, joinPath } from "../issues.ts";

/** One item of a collection, read through its contract's item descriptor. */
export interface CollectionItem {
  key: string;
  index: number;
  component: string;
  /** The text typeahead matches and an owner shows for the item. */
  text: string;
  disabled: boolean;
  props: Readonly<Record<string, unknown>>;
}

/** Ordered, keyed items. Keys are looked up in a `Map`, so any string is an ordinary key. */
export interface Collection {
  keys: readonly string[];
  items: ReadonlyMap<string, CollectionItem>;
}

export const emptyCollection: Collection = { keys: [], items: new Map() };

/**
 * Builds a collection from slot items in order. An item whose key is empty or repeats, or whose
 * component has no item descriptor, is left out and reported. Never throws.
 */
export function createCollection(
  items: readonly ContentItem[],
  contracts: readonly Pick<ComponentContract, "id" | "item">[],
  options: { path?: string } = {},
): { collection: Collection; issues: Issue[] } {
  const descriptors = new Map(contracts.map((contract) => [contract.id, contract.item]));
  const issues: Issue[] = [];
  const keys: string[] = [];
  const byKey = new Map<string, CollectionItem>();
  for (const [position, item] of items.entries()) {
    const path = joinPath(options.path ?? "", String(position));
    const descriptor = descriptors.get(item.component);
    if (!descriptor) {
      issues.push({
        code: "invalid_definition",
        path,
        message: `"${item.component}" isn't an item of this collection.`,
      });
      continue;
    }
    const props = item.props ?? {};
    const key = props[descriptor.key];
    if (typeof key !== "string" || key === "") {
      issues.push({
        code: "missing_required",
        path: joinPath(path, descriptor.key),
        message: "An item needs a non-empty key.",
      });
      continue;
    }
    if (byKey.has(key)) {
      issues.push({
        code: "duplicate_key",
        path: joinPath(path, descriptor.key),
        message: `Key "${key}" is used by an earlier item.`,
      });
      continue;
    }
    const text = props[descriptor.text];
    byKey.set(key, {
      key,
      index: keys.length,
      component: item.component,
      text: typeof text === "string" ? text : "",
      disabled: descriptor.disabled !== undefined && props[descriptor.disabled] === true,
      props,
    });
    keys.push(key);
  }
  return { collection: { keys, items: byKey }, issues };
}

/** Whether a key names an item that can be chosen and navigated to. */
export function isEnabled(collection: Collection, key: string | null): key is string {
  if (key === null) return false;
  const item = collection.items.get(key);
  return item !== undefined && !item.disabled;
}

/** The text of the item a key names, or undefined when it names none. */
export function itemText(collection: Collection, key: string | null): string | undefined {
  return key === null ? undefined : collection.items.get(key)?.text;
}
