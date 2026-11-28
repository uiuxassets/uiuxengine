import type { ComponentContract } from "./contract.ts";

/** The namespace of the Engine's own definitions. Its ids have short aliases and short classes. */
export const ENGINE_NAMESPACE = "engine";

/** Component ids: dot-separated segments of lowercase letters, digits and hyphens. */
export const COMPONENT_ID_PATTERN = /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/;

/** Namespaces: one id segment. */
export const NAMESPACE_PATTERN = /^[a-z][a-z0-9-]*$/;

/** The publisher part of an id: `engine` for `engine.button`. */
export function namespaceOf(id: string): string {
  return id.slice(0, Math.max(0, id.indexOf(".")));
}

/**
 * The short name a spec may use instead of an id. Only `engine.<name>` ids have one, so adding a
 * definition set can never make an existing spec ambiguous.
 */
export function componentAlias(id: string): string | undefined {
  const rest = id.slice(ENGINE_NAMESPACE.length + 1);
  return id.startsWith(`${ENGINE_NAMESPACE}.`) && !rest.includes(".") ? rest : undefined;
}

/** The id a spec's `component` names: the id itself, or the id of an Engine alias. */
export function resolveComponentId(name: string): string {
  return name.includes(".") ? name : `${ENGINE_NAMESPACE}.${name}`;
}

/**
 * The CSS class of a component's root element, one-to-one with its id. `engine.button` is
 * `ue-button`. Any other id joins its segments with `_`, which ids can't contain, so
 * `acme.data-grid` is `ue-acme_data-grid` and never meets another id's class.
 */
export function componentClass(contract: Pick<ComponentContract, "id">): string {
  const alias = componentAlias(contract.id);
  return `ue-${alias ?? contract.id.split(".").join("_")}`;
}
