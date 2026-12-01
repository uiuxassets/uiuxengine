import type { ComponentContract, ContentItem, Issue } from "@uiuxengine/core";
import {
  type Collection,
  createCollection,
  LISTBOX_NAVIGATION,
  type NavigationPolicy,
  repairActive,
} from "@uiuxengine/core/behavior";
import { Children, isValidElement, type ReactNode, useMemo, useRef, useState } from "react";

/** The element types a collection accepts as items, with their contracts. */
export type ItemTypes = ReadonlyMap<unknown, ComponentContract>;

export interface ReadItems {
  collection: Collection;
  issues: Issue[];
  /** The children in order, each with the key it has in the collection, if any. */
  children: { node: ReactNode; key: string | undefined }[];
  /** How many children aren't items the collection can read. */
  unread: number;
}

/**
 * Reads a collection from direct children during render, so server rendering and the first client
 * render agree (ADR 0025). Children of other types are kept but aren't items.
 */
export function useItems(children: ReactNode, types: ItemTypes): ReadItems {
  const nodes = Children.toArray(children);
  const items: ContentItem[] = [];
  const keyed: { node: ReactNode; key: string | undefined }[] = [];
  const seen = new Set<string>();
  let unread = 0;
  for (const node of nodes) {
    const contract = isValidElement(node) ? types.get(node.type) : undefined;
    if (!contract?.item || !isValidElement(node)) {
      unread++;
      keyed.push({ node, key: undefined });
      continue;
    }
    const props = node.props as Record<string, unknown>;
    items.push({ component: contract.id, props });
    const key = props[contract.item.key];
    // A duplicate key is reported as an issue and its item is keyed by position.
    const usable = typeof key === "string" && key !== "" && !seen.has(key);
    if (usable) seen.add(key);
    keyed.push({ node, key: usable ? key : undefined });
  }
  const contracts = [...new Set(types.values())];
  const signature = JSON.stringify(
    items.map(({ component, props = {} }) => {
      const item = contracts.find((contract) => contract.id === component)?.item;
      return item ? [props[item.key], props[item.text], item.disabled && props[item.disabled]] : [];
    }),
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: the signature covers what the collection reads
  const { collection, issues } = useMemo(() => createCollection(items, contracts), [signature]);
  return { collection, issues, children: keyed, unread };
}

/**
 * The active key of a collection, kept on the same item when the collection changes and handed
 * over when it is removed, or disabled where the policy skips disabled items (ADR 0025).
 */
export function useActiveKey(
  collection: Collection,
  policy: NavigationPolicy = LISTBOX_NAVIGATION,
): [active: string | null, setActive: (key: string | null) => void] {
  const [state, setState] = useState<{ active: string | null; collection: Collection }>({
    active: null,
    collection,
  });
  let { active } = state;
  if (state.collection !== collection) {
    active = repairActive(collection, state.active, state.collection, policy);
    setState({ active, collection });
  }
  const current = useRef(collection);
  current.current = collection;
  const setActive = (key: string | null) => setState({ active: key, collection: current.current });
  return [active, setActive];
}
