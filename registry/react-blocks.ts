import { defineReactComponent, type RegisteredComponent } from "@uiuxengine/react";
import { emptyStateContract } from "./blocks/empty-state/empty-state.contract.ts";
import { EmptyState } from "./blocks/empty-state/empty-state.tsx";

export { EmptyState, type EmptyStateProps } from "./blocks/empty-state/empty-state.tsx";

/** Every block's React component, for `SpecRenderer` and `describeRuntime`. */
export const blockComponents: readonly RegisteredComponent[] = [
  defineReactComponent({ contract: emptyStateContract, component: EmptyState }),
];
