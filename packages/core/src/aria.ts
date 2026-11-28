import type { AriaState, ComponentContract } from "./contract.ts";

/**
 * The roles each state attribute is allowed on, from WAI-ARIA 1.2, including roles that inherit
 * it. `aria-busy` is global. Only the attributes contracts can name are listed.
 */
const ROLES: Readonly<Record<AriaState, readonly string[] | "global">> = {
  "aria-disabled": [
    "application",
    "button",
    "checkbox",
    "columnheader",
    "combobox",
    "composite",
    "grid",
    "gridcell",
    "group",
    "input",
    "link",
    "listbox",
    "menu",
    "menubar",
    "menuitem",
    "menuitemcheckbox",
    "menuitemradio",
    "option",
    "radio",
    "radiogroup",
    "row",
    "rowheader",
    "scrollbar",
    "searchbox",
    "separator",
    "slider",
    "spinbutton",
    "switch",
    "tab",
    "tablist",
    "textbox",
    "toolbar",
    "tree",
    "treegrid",
    "treeitem",
  ],
  "aria-selected": ["columnheader", "gridcell", "option", "row", "rowheader", "tab", "treeitem"],
  "aria-checked": [
    "checkbox",
    "menuitemcheckbox",
    "menuitemradio",
    "option",
    "radio",
    "switch",
    "treeitem",
  ],
  "aria-pressed": ["button"],
  "aria-expanded": [
    "application",
    "button",
    "checkbox",
    "combobox",
    "gridcell",
    "link",
    "listbox",
    "menuitem",
    "row",
    "rowheader",
    "tab",
    "treeitem",
  ],
  "aria-busy": "global",
};

/** States whose `false` is information, so it's stated rather than left out. */
const STATED_WHEN_FALSE: ReadonlySet<AriaState> = new Set([
  "aria-selected",
  "aria-checked",
  "aria-pressed",
  "aria-expanded",
]);

export const ARIA_STATES = Object.keys(ROLES) as AriaState[];

/** Why an attribute can't be used on a role, or undefined if it can. */
export function ariaStateProblem(attribute: string, role: string): string | undefined {
  const roles = ROLES[attribute as AriaState];
  if (!roles) return `"${attribute}" isn't one of ${ARIA_STATES.join(", ")}.`;
  if (roles !== "global" && !roles.includes(role)) {
    return `"${attribute}" isn't allowed on role "${role}".`;
  }
  return undefined;
}

/** The roles native elements already expose, so the root doesn't repeat them. */
const IMPLICIT_ROLES: Readonly<Record<string, string>> = {
  a: "link",
  article: "article",
  button: "button",
  div: "generic",
  li: "listitem",
  span: "generic",
  ul: "list",
};

/**
 * The role, when the native element doesn't already expose it, the label, and the ARIA state
 * attributes for a contract's props, as strings for the root element. Renderers apply them next to the data
 * attributes.
 */
export function ariaAttributes(
  contract: Pick<ComponentContract, "semantics">,
  props: Readonly<Record<string, unknown>>,
): Record<string, string> {
  const { role, nativeElement = "div" } = contract.semantics;
  const attributes: Record<string, string> = {};
  if (IMPLICIT_ROLES[nativeElement] !== role) attributes.role = role;
  const name = contract.semantics.label && props[contract.semantics.label];
  if (typeof name === "string" && name.trim() !== "") attributes["aria-label"] = name;
  for (const [prop, attribute] of Object.entries(contract.semantics.states ?? {})) {
    const on = props[prop] === true;
    if (on || STATED_WHEN_FALSE.has(attribute)) attributes[attribute] = String(on);
  }
  return attributes;
}
