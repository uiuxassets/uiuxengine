import { type Issue, type ValidatedSpecNode, validateSpec } from "@uiuxengine/core";
import { type ReactNode, useEffect, useMemo } from "react";
import { useCatalogHasIcon } from "../icons.tsx";
import {
  componentsById,
  eventProp,
  type RegisteredComponent,
  reactComponents,
} from "../registry.ts";
import type { ActionRegistry } from "./actions.ts";

/** Contracts of the Engine components the spec renderer renders without host components. */
export const specComponents = reactComponents.map((entry) => entry.contract);

type ComponentsById = ReadonlyMap<string, RegisteredComponent>;

export interface SpecRendererProps {
  /** An untrusted spec: one node or an array of nodes. */
  spec: unknown;
  actions: ActionRegistry;
  /**
   * The host's own components, rendered next to the Engine's: blocks, other packages and the
   * project's components. Pass a stable array; a new one validates the spec again.
   */
  components?: readonly RegisteredComponent[];
  /** Approved icon ids. Defaults to the ids in the nearest `IconCatalogProvider`. */
  hasIcon?: (id: string) => boolean;
  /** Rendered instead of the spec when it is invalid. Defaults to nothing. */
  fallback?: (issues: Issue[]) => ReactNode;
  onIssues?: (issues: Issue[]) => void;
}

/**
 * Renders a spec with the production components after validating it. An invalid spec renders
 * nothing (or the fallback): no part of it is rendered.
 */
export function SpecRenderer({
  spec,
  actions,
  components,
  hasIcon,
  fallback,
  onIssues,
}: SpecRendererProps) {
  const catalogHasIcon = useCatalogHasIcon();
  const isApprovedIcon = hasIcon ?? catalogHasIcon;
  const byId = useMemo(() => componentsById(components), [components]);
  const result = useMemo(
    () =>
      validateSpec(spec, {
        components: [...byId.values()].map((entry) => entry.contract),
        hasIcon: isApprovedIcon,
        hasAction: (name) => actions.has(name),
      }),
    [spec, actions, isApprovedIcon, byId],
  );

  const issues = result.ok ? undefined : result.issues;
  useEffect(() => {
    if (issues) onIssues?.(issues);
  }, [issues, onIssues]);

  if (!result.ok) return fallback ? fallback(result.issues) : null;
  return result.value.map((node, index) => renderNode(node, index, actions, byId));
}

/**
 * Renders a validated node, with the nodes in its content slots as React elements. Keys are
 * positions: a spec is rendered whole, and its nodes have no identity.
 */
function renderNode(
  node: ValidatedSpecNode,
  key: number,
  actions: ActionRegistry,
  byId: ComponentsById,
): ReactNode {
  const Component = byId.get(node.component)?.component;
  if (!Component) return null;
  const handlers: Record<string, () => void> = {};
  for (const [event, binding] of Object.entries(node.events)) {
    handlers[eventProp(event)] = () => void actions.dispatch(binding.action, { source: "human" });
  }
  const slots: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(node.slots)) {
    slots[name] = Array.isArray(value)
      ? value.map((child, index) => renderNode(child, index, actions, byId))
      : "component" in value
        ? renderNode(value, 0, actions, byId)
        : value;
  }
  return <Component key={key} {...node.props} {...slots} {...handlers} />;
}
