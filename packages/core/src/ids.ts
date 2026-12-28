import { UIUX_NAMESPACE } from "@uiuxengine/tokens";
import type { ComponentContract } from "./contract.ts";

/** Component ids: a one-word namespace, a dot, and a kebab-case name (ADR 0053). */
export const COMPONENT_ID_PATTERN = /^[a-z][a-z0-9]*\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** Namespaces: one word of lowercase letters and digits, so a class parses back to its id. */
export const NAMESPACE_PATTERN = /^[a-z][a-z0-9]*$/;

/** The publisher part of an id: `uiux` for `uiux.button`. */
export function namespaceOf(id: string): string {
  return id.slice(0, Math.max(0, id.indexOf(".")));
}

/**
 * The short name a spec may use instead of an id. Only `uiux.<name>` ids have one, so adding a
 * definition set can never make an existing spec ambiguous.
 */
export function componentAlias(id: string): string | undefined {
  const rest = id.slice(UIUX_NAMESPACE.length + 1);
  return id.startsWith(`${UIUX_NAMESPACE}.`) && !rest.includes(".") ? rest : undefined;
}

/** The id a spec's `component` names: the id itself, or the `uiux` id a short name stands for. */
export function resolveComponentId(name: string): string {
  return name.includes(".") ? name : `${UIUX_NAMESPACE}.${name}`;
}

/**
 * The CSS class of a component's root element: `uiux.button` is `uiux-button`, and
 * `acme.data-grid` is `acme-data-grid`. Namespaces are one word, so a class splits back into
 * exactly one id.
 */
export function componentClass(contract: Pick<ComponentContract, "id">): string {
  return contract.id.replace(".", "-");
}
