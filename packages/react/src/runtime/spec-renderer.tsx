import { buttonContract } from "@uiuxengine/components";
import { type Issue, type ValidatedSpecNode, validateSpec } from "@uiuxengine/core";
import { type ReactNode, useEffect, useMemo } from "react";
import { Button, type ButtonProps } from "../button.tsx";
import { useCatalogHasIcon } from "../icons.tsx";
import type { ActionRegistry } from "./actions.ts";

type Renderer = (
  node: ValidatedSpecNode,
  press: (() => void) | undefined,
  key: number,
) => ReactNode;

const renderers: Record<string, Renderer> = {
  button: (node, press, key) => {
    const props = { ...node.props, ...node.slots } as ButtonProps;
    return <Button key={key} {...props} {...(press ? { onPress: press } : {})} />;
  },
};

/** Contracts the spec renderer can render. */
export const specComponents = [buttonContract] as const;

export interface SpecRendererProps {
  /** An untrusted spec: one node or an array of nodes. */
  spec: unknown;
  actions: ActionRegistry;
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
export function SpecRenderer({ spec, actions, hasIcon, fallback, onIssues }: SpecRendererProps) {
  const catalogHasIcon = useCatalogHasIcon();
  const isApprovedIcon = hasIcon ?? catalogHasIcon;
  const result = useMemo(
    () =>
      validateSpec(spec, {
        components: specComponents,
        hasIcon: isApprovedIcon,
        hasAction: (name) => actions.has(name),
      }),
    [spec, actions, isApprovedIcon],
  );

  const issues = result.ok ? undefined : result.issues;
  useEffect(() => {
    if (issues) onIssues?.(issues);
  }, [issues, onIssues]);

  if (!result.ok) return fallback ? fallback(result.issues) : null;
  return result.value.map((node, index) => {
    const binding = node.events.press;
    const press = binding
      ? () => void actions.dispatch(binding.action, { source: "human" })
      : undefined;
    const render = renderers[node.component];
    return render ? render(node, press, index) : null;
  });
}
