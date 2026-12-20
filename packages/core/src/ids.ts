import { CSS_PREFIX } from "@uiuxengine/tokens";
import type { ComponentContract } from "./contract.ts";

/** The namespace of the Engine's own definitions. Its ids have short aliases and `uiux-` classes. */
export const ENGINE_NAMESPACE = "engine";

/** Component ids: a one-word namespace, a dot, and a kebab-case name (ADR 0053). */
export const COMPONENT_ID_PATTERN = /^[a-z][a-z0-9]*\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** Namespaces: one word of lowercase letters and digits, so a class parses back to its id. */
export const NAMESPACE_PATTERN = /^[a-z][a-z0-9]*$/;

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
 * The CSS class of a component's root element, one-to-one with its id. Every name starts with its
 * owner's prefix: `engine.button` is `uiux-button`, and `acme.data-grid` is `acme-data-grid`.
 * Namespaces are one word and can't be `uiux`, so a class splits back into exactly one id.
 */
export function componentClass(contract: Pick<ComponentContract, "id">): string {
  const alias = componentAlias(contract.id);
  return alias ? `${CSS_PREFIX}-${alias}` : contract.id.replace(".", "-");
}

/**
 * The first words of a name inside `uiux-` that belong to other UI/UX products, matched as whole
 * words: `uiux-icon-*` is UI/UX Icons' and `uiux-chart-*` is UI/UX Charts' (ADR 0053).
 */
const RESERVED_WORDS: Readonly<Record<string, string>> = {
  icon: "UI/UX Icons",
  chart: "UI/UX Charts",
};

/** Why an Engine component can't have a name, or undefined when it can. */
export function reservedWordProblem(name: string): string | undefined {
  const word = name.split("-")[0] as string;
  const owner = RESERVED_WORDS[word];
  return owner
    ? `"${word}" as a first word belongs to ${owner}, whose classes are ${CSS_PREFIX}-${word}-*. Choose a name that starts with another word.`
    : undefined;
}
