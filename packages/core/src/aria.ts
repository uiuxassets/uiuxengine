import type { AriaState, ComponentContract, Semantics } from "./contract.ts";

type ElementSemantics = Omit<Semantics, "parts">;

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
  "aria-invalid": [
    "application",
    "checkbox",
    "columnheader",
    "combobox",
    "gridcell",
    "listbox",
    "radiogroup",
    "rowheader",
    "searchbox",
    "slider",
    "spinbutton",
    "switch",
    "textbox",
    "tree",
    "treegrid",
  ],
  "aria-required": [
    "checkbox",
    "columnheader",
    "combobox",
    "gridcell",
    "listbox",
    "radiogroup",
    "rowheader",
    "searchbox",
    "spinbutton",
    "textbox",
    "tree",
    "treegrid",
  ],
};

/** The roles `aria-multiselectable` is allowed on. */
const MULTISELECTABLE_ROLES: readonly string[] = ["grid", "listbox", "tablist", "tree", "treegrid"];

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

/** Why `aria-multiselectable` can't be used on a role, or undefined if it can. */
export function multiselectableProblem(role: string): string | undefined {
  return MULTISELECTABLE_ROLES.includes(role)
    ? undefined
    : `"aria-multiselectable" isn't allowed on role "${role}".`;
}

/**
 * The roles native elements already expose, so the root doesn't repeat them. An `input` is one of
 * the text types, which are textboxes. A `label` has no role, and ARIA in HTML allows it none.
 */
const IMPLICIT_ROLES: Readonly<Record<string, string>> = {
  a: "link",
  article: "article",
  button: "button",
  dialog: "dialog",
  div: "generic",
  h2: "heading",
  input: "textbox",
  label: "generic",
  li: "listitem",
  span: "generic",
  ul: "list",
};

function elementAttributes(
  semantics: ElementSemantics,
  props: Readonly<Record<string, unknown>>,
  state: Readonly<Record<string, unknown>>,
  activeId: string | undefined,
): Record<string, string> {
  const { role, nativeElement = "div" } = semantics;
  const attributes: Record<string, string> = {};
  if (IMPLICIT_ROLES[nativeElement] !== role) attributes.role = role;
  const name = semantics.label && props[semantics.label];
  if (typeof name === "string" && name.trim() !== "") attributes["aria-label"] = name;
  if (semantics.multiselectable) attributes["aria-multiselectable"] = "true";
  if (semantics.activeDescendant && activeId) attributes["aria-activedescendant"] = activeId;
  for (const [source, attribute] of Object.entries(semantics.states ?? {})) {
    const on = (Object.hasOwn(props, source) ? props[source] : state[source]) === true;
    if (on || STATED_WHEN_FALSE.has(attribute)) attributes[attribute] = String(on);
  }
  return attributes;
}

/**
 * The role, when the native element doesn't already expose it, the label, and the ARIA state
 * attributes for a contract's props and state, as strings for the root element. Renderers apply
 * them next to the data attributes. `activeId` is the element id of the active item, for a root
 * that points at it.
 */
export function ariaAttributes(
  contract: Pick<ComponentContract, "semantics">,
  props: Readonly<Record<string, unknown>>,
  state: Readonly<Record<string, unknown>> = {},
  activeId?: string,
): Record<string, string> {
  const { parts: _parts, ...root } = contract.semantics;
  return elementAttributes(root, props, state, activeId);
}

export interface RelationContext {
  /** The element id of a part, which the renderer generates. */
  id: (part: string) => string;
  /** Whether a part is shown. Hidden parts name and describe nothing. Defaults to every part. */
  shown?: (part: string) => boolean;
}

export interface PartAriaContext extends RelationContext {
  props: Readonly<Record<string, unknown>>;
  state?: Readonly<Record<string, unknown>>;
  /** The element id of the active item, when there is one and its list is shown. */
  activeId?: string | undefined;
}

function relationAttributes(
  semantics: Pick<ElementSemantics, "labelledBy" | "describedBy">,
  context: RelationContext,
): Record<string, string> {
  const shown = context.shown ?? (() => true);
  const attributes: Record<string, string> = {};
  if (semantics.labelledBy !== undefined && shown(semantics.labelledBy)) {
    attributes["aria-labelledby"] = context.id(semantics.labelledBy);
  }
  const described = (semantics.describedBy ?? []).filter(shown).map(context.id);
  if (described.length > 0) attributes["aria-describedby"] = described.join(" ");
  return attributes;
}

/**
 * The root's relationships to its own parts by their element ids, such as a dialog named by its
 * title and described by its description (ADR 0034). Renderers apply them next to
 * `ariaAttributes`, which has no ids.
 */
export function rootRelationAttributes(
  contract: Pick<ComponentContract, "semantics">,
  context: RelationContext,
): Record<string, string> {
  return relationAttributes(contract.semantics, context);
}

/** Elements a `<label for>` names, and focuses or clicks. */
const LABELABLE_ELEMENTS: ReadonlySet<string> = new Set([
  "button",
  "input",
  "meter",
  "output",
  "progress",
  "select",
  "textarea",
]);

export interface SlotAriaContext {
  /** The owner's props. */
  props: Readonly<Record<string, unknown>>;
  /** The element id of one of the owner's parts, which the renderer generates. */
  id: (part: string) => string;
  /** Whether one of the owner's parts is shown. Hidden parts describe nothing. */
  shown: (part: string) => boolean;
}

/** What an owner puts on its slot's item, and on its own label (ADR 0033). */
export interface SlotAria {
  /** Attributes for the item's labelable element. */
  item: Record<string, string>;
  /** Whether the owner's label part points at the item with `for`, instead of the item using `aria-labelledby`. */
  labelFor: boolean;
}

/**
 * The relationships and states an owner gives the item of one of its content slots, by its
 * `semantics.slots` entry. A label rendered as `<label>` names a native labelable element with
 * `for`, so a click on it focuses or clicks the item; any other label is `aria-labelledby`.
 */
export function slotAriaAttributes(
  owner: Pick<ComponentContract, "semantics">,
  slot: string,
  item: Pick<ComponentContract, "semantics">,
  context: SlotAriaContext,
): SlotAria {
  const semantics = owner.semantics.slots?.[slot];
  if (!semantics) throw new Error(`"${slot}" has no slot semantics.`);
  const target = item.semantics.labelable;
  if (target === undefined) throw new Error(`The item of "${slot}" has no labelable element.`);
  const element =
    target === "root" ? item.semantics : (item.semantics.parts?.[target] ?? item.semantics);
  const label = semantics.labelledBy;
  const labelFor =
    label !== undefined &&
    owner.semantics.parts?.[label]?.nativeElement === "label" &&
    LABELABLE_ELEMENTS.has(element.nativeElement ?? "div");
  const attributes: Record<string, string> = {};
  if (label !== undefined && !labelFor && context.shown(label)) {
    attributes["aria-labelledby"] = context.id(label);
  }
  const described = (semantics.describedBy ?? []).filter(context.shown).map(context.id);
  if (described.length > 0) attributes["aria-describedby"] = described.join(" ");
  for (const [source, attribute] of Object.entries(semantics.states ?? {})) {
    if (context.props[source] === true) attributes[attribute] = "true";
  }
  return { item: attributes, labelFor };
}

/** The roles a part can pop up, which `aria-haspopup` names. */
const POPUP_ROLES: ReadonlySet<string> = new Set(["menu", "listbox", "tree", "grid", "dialog"]);

/**
 * The ARIA attributes of a semantic part: its role, label and states, and its relationships to
 * other parts by their element ids. A combobox or button that controls a popup part says which
 * kind it opens with `aria-haspopup`.
 */
export function partAriaAttributes(
  contract: Pick<ComponentContract, "semantics">,
  part: string,
  context: PartAriaContext,
): Record<string, string> {
  const semantics = contract.semantics.parts?.[part];
  if (!semantics) throw new Error(`"${part}" isn't a semantic part.`);
  const attributes = elementAttributes(
    semantics,
    context.props,
    context.state ?? {},
    context.activeId,
  );
  Object.assign(attributes, relationAttributes(semantics, context));
  if (semantics.controls) {
    attributes["aria-controls"] = context.id(semantics.controls);
    const controlled = contract.semantics.parts?.[semantics.controls]?.role;
    const opener = semantics.role === "combobox" || semantics.role === "button";
    if (opener && controlled && POPUP_ROLES.has(controlled)) {
      attributes["aria-haspopup"] = controlled;
    }
  }
  return attributes;
}
