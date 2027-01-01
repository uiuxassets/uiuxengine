import type { ComponentContract, ContentSlotDef } from "./contract.ts";
import {
  type ContentItem,
  type DesignDefinition,
  type InstanceNode,
  isPropBinding,
  type SlotNode,
  walkDesign,
} from "./design.ts";

export function isContentItem(value: unknown): value is ContentItem {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as ContentItem).component === "string"
  );
}

/**
 * The contract ids a content slot names. None for a slot that takes any component, so it places no
 * dependency: a container can hold itself (ADR 0062).
 */
export function acceptedIds(slot: Pick<ContentSlotDef, "accepts">): readonly string[] {
  return slot.accepts === "any" ? [] : slot.accepts;
}

/** Whether a content slot takes a component. */
export function acceptsComponent(
  slot: Pick<ContentSlotDef, "accepts">,
  contract: Pick<ComponentContract, "id" | "item">,
): boolean {
  return slot.accepts === "any" ? contract.item === undefined : slot.accepts.includes(contract.id);
}

/** The items of a content slot's value, in order: none, the one item, or the list. */
export function slotItems(value: unknown): unknown[] {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

/**
 * The props of an owned instance for its parent's props: the literals, and the parent's value for
 * each binding. With `placeholders`, a binding whose parent prop has no value uses its placeholder,
 * as design tools and previews show it.
 */
export function instanceProps(
  node: InstanceNode,
  props: Readonly<Record<string, unknown>>,
  options: { placeholders?: boolean } = {},
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(node.props)) {
    if (!isPropBinding(value)) {
      result[name] = value;
      continue;
    }
    const bound = props[value.prop];
    if (bound !== undefined) result[name] = bound;
    else if (options.placeholders && value.placeholder !== undefined) {
      result[name] = value.placeholder;
    }
  }
  return result;
}

/** An item's props in its owner's slot: its own, and those the owner sets from its props. */
export function itemProps(
  slot: Pick<SlotNode, "itemProps">,
  item: ContentItem,
  owner: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const set = Object.entries(slot.itemProps ?? {}).map(([name, from]) => [name, owner[from]]);
  return { ...item.props, ...Object.fromEntries(set.filter(([, value]) => value !== undefined)) };
}

/** The props of a component that the one holding it sets, by name. */
export function ownerProps(contract: Pick<ComponentContract, "props">): string[] {
  return Object.entries(contract.props).flatMap(([name, def]) =>
    (def.kind === "enum" || def.kind === "boolean") && def.setBy === "owner" ? [name] : [],
  );
}

/** The components a design places, as owned instances or as accepted slot content, by contract id. */
export function dependencies(
  contract: Pick<ComponentContract, "slots">,
  design: DesignDefinition,
): string[] {
  const ids = new Set<string>();
  walkDesign(design.root, (node) => {
    if (node.kind === "instance") ids.add(node.component);
    if (node.kind === "slot") {
      const slot = contract.slots?.[node.source.slot];
      for (const id of slot?.kind === "content" ? acceptedIds(slot) : []) ids.add(id);
      for (const item of node.placeholder ?? []) ids.add(item.component);
    }
  });
  return [...ids];
}

/**
 * Orders components so each comes after the components it places, keeping the given order
 * otherwise. Returns the cycles it finds, as lists of ids, instead of an order.
 */
export function orderByDependency<T extends { contract: ComponentContract }>(
  components: readonly T[],
  dependenciesOf: (component: T) => readonly string[],
): { ordered: T[]; cycles: string[][] } {
  const byId = new Map(components.map((component) => [component.contract.id, component]));
  const ordered: T[] = [];
  const cycles: string[][] = [];
  const done = new Set<string>();
  const visiting: string[] = [];
  const visit = (component: T) => {
    const id = component.contract.id;
    if (done.has(id)) return;
    const start = visiting.indexOf(id);
    if (start >= 0) {
      cycles.push([...visiting.slice(start), id]);
      return;
    }
    visiting.push(id);
    for (const dependency of dependenciesOf(component)) {
      const next = byId.get(dependency);
      if (next) visit(next);
    }
    visiting.pop();
    done.add(id);
    ordered.push(component);
  };
  for (const component of components) visit(component);
  return { ordered, cycles };
}
