import { components } from "@uiuxengine/components";
import type { DesignDefinition } from "@uiuxengine/core";
import { defineReactComponent, type RegisteredComponent, reactComponents } from "@uiuxengine/react";
import { emptyStateContract } from "./blocks/empty-state/empty-state.contract.ts";
import { emptyStateDesign } from "./blocks/empty-state/empty-state.design.ts";
import { EmptyState } from "./blocks/empty-state/empty-state.tsx";

/** Blocks the site installed with `uiuxengine add`, as a project would. */
export const blockComponents: readonly RegisteredComponent[] = [
  defineReactComponent({ contract: emptyStateContract, component: EmptyState }),
];

/** Every component the site renders: the Engine's from npm and its installed blocks. */
export const siteComponents: readonly RegisteredComponent[] = [
  ...reactComponents,
  ...blockComponents,
];

export const designs: ReadonlyMap<string, DesignDefinition> = new Map<string, DesignDefinition>([
  ...components.map(({ contract, design }) => [contract.id, design] as const),
  [emptyStateContract.id, emptyStateDesign],
]);

const pascal = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

/** A definition's name as a title: `empty-state` is "Empty State". */
export const words = (name: string) =>
  pascal(name)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/-(\w)/g, (_, letter: string) => ` ${letter.toUpperCase()}`);
