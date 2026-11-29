import {
  applyDefaults,
  ariaAttributes,
  type ComponentContract,
  componentClass,
  type DesignDefinition,
  dataAttributes,
  type InferProps,
  validateProps,
} from "@uiuxengine/core";
import { useEffect } from "react";
import { isDev } from "./dev.ts";

function definedEntries(record: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined));
}

function displayName(contract: ComponentContract): string {
  return contract.name.charAt(0).toUpperCase() + contract.name.slice(1);
}

export interface ComponentRoot<C extends ComponentContract> {
  /** Contract props and slots with defaults applied. */
  props: InferProps<C>;
  /**
   * Spread on the root element: the component class, the data attributes the CSS needs and the
   * contract's role and ARIA states.
   */
  rootProps: Record<string, string>;
}

/**
 * The wiring every Engine component shares: applies contract defaults, reports contract violations
 * in development, and computes the root element's class and data attributes from the design.
 * `state` is the component's current state, for the dimensions and ARIA states that follow it.
 */
export function useComponent<C extends ComponentContract>(
  contract: C,
  design: DesignDefinition,
  input: { [K in keyof InferProps<C>]?: InferProps<C>[K] | undefined },
  className?: string,
  state: Readonly<Record<string, unknown>> = {},
): ComponentRoot<C> {
  const props = applyDefaults(contract, definedEntries(input));
  const message = isDev
    ? validateProps(contract, props)
        .issues.map((issue) => `<${displayName(contract)}> ${issue.path}: ${issue.message}`)
        .join("\n")
    : "";
  useEffect(() => {
    if (message) console.error(`[uiuxengine] ${message}`);
  }, [message]);

  const base = componentClass(contract);
  return {
    props,
    rootProps: {
      ...dataAttributes(design, props, state),
      ...ariaAttributes(contract, props, state),
      className: className ? `${base} ${className}` : base,
    },
  };
}
