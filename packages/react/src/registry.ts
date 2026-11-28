import { buttonContract } from "@uiuxengine/components";
import type { ComponentContract, EventName, InferProps } from "@uiuxengine/core";
import type { ComponentType, ReactNode } from "react";
import { Button } from "./button.tsx";

/** The React prop that receives a contract event: `press` is `onPress`. */
export function eventProp(event: string): string {
  return `on${event.charAt(0).toUpperCase()}${event.slice(1)}`;
}

type EventProps<C extends ComponentContract> = {
  [E in EventName<C> as `on${Capitalize<E>}`]?: () => void;
};

type ContentSlotName<C extends ComponentContract> = {
  [K in keyof C["slots"]]: C["slots"][K] extends { kind: "content" } ? K : never;
}[keyof C["slots"]] &
  string;

/**
 * What the spec renderer passes to a component: validated props and slots, with content slots as
 * rendered nodes, and event handlers.
 */
export type SpecProps<C extends ComponentContract> = Omit<InferProps<C>, ContentSlotName<C>> & {
  [K in ContentSlotName<C>]?: ReactNode;
} & EventProps<C>;

export interface RegisteredComponent {
  contract: ComponentContract;
  component: ComponentType<Record<string, unknown>>;
}

/**
 * Pairs a contract with its React component. The component must accept everything a validated
 * spec can contain, which TypeScript checks here.
 */
export function defineReactComponent<C extends ComponentContract>(entry: {
  contract: C;
  component: ComponentType<SpecProps<C>>;
}): RegisteredComponent {
  return entry as unknown as RegisteredComponent;
}

/** Every React component, one per Engine definition. */
export const reactComponents: readonly RegisteredComponent[] = [
  defineReactComponent({ contract: buttonContract, component: Button }),
];

/**
 * The Engine's components and a host's own, by id. Host components are blocks, other packages and
 * the project's components. Throws when two have the same id.
 */
export function componentsById(
  host: readonly RegisteredComponent[] = [],
): ReadonlyMap<string, RegisteredComponent> {
  const byId = new Map<string, RegisteredComponent>();
  for (const entry of [...reactComponents, ...host]) {
    if (byId.has(entry.contract.id)) {
      throw new Error(`${entry.contract.id} is registered twice.`);
    }
    byId.set(entry.contract.id, entry);
  }
  return byId;
}
