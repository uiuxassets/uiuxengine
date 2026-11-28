import { buttonContract } from "@uiuxengine/components";
import type { ComponentContract, EventName, InferProps } from "@uiuxengine/core";
import type { ComponentType } from "react";
import { Button } from "./button.tsx";

/** The React prop that receives a contract event: `press` is `onPress`. */
export function eventProp(event: string): string {
  return `on${event.charAt(0).toUpperCase()}${event.slice(1)}`;
}

type EventProps<C extends ComponentContract> = {
  [E in EventName<C> as `on${Capitalize<E>}`]?: () => void;
};

/** What the spec renderer passes to a component: validated props and slots, and event handlers. */
export type SpecProps<C extends ComponentContract> = InferProps<C> & EventProps<C>;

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
