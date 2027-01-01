import {
  type ComponentContract,
  type ContentItem,
  isContentItem,
  slotItems,
} from "@uiuxengine/core";
import type { ReactNode } from "react";
import { siteComponents } from "../definitions.ts";
import { withURLs } from "../destinations.ts";

const byId = new Map(siteComponents.map((entry) => [entry.contract.id, entry]));

/**
 * Props with content slot items rendered as components, items within items included. `url` gives
 * the URL of a destination an item names.
 */
export function withElements(
  contract: ComponentContract,
  props: Readonly<Record<string, unknown>>,
  url: (name: string) => string | undefined,
): Record<string, unknown> {
  const element = (item: ContentItem, index: number): ReactNode => {
    const entry = byId.get(item.component);
    if (!entry) return null;
    const { component: Component, contract: own } = entry;
    const itemProps = item.props ?? {};
    const key = own.item ? String(itemProps[own.item.key]) : index;
    return <Component key={key} {...withElements(own, withURLs(own, itemProps, url), url)} />;
  };
  const result: Record<string, unknown> = { ...props };
  for (const [name, slot] of Object.entries(contract.slots ?? {})) {
    if (slot.kind !== "content" || props[name] === undefined) continue;
    const items = slotItems(props[name]).map((item, index) =>
      isContentItem(item) ? element(item, index) : (item as ReactNode),
    );
    result[name] = slot.multiple ? items : items[0];
  }
  return result;
}
