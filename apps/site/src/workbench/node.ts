import {
  type ComponentContract,
  type ContentItem,
  type DesignDefinition,
  type Issue,
  initialStateValue,
  isContentItem,
  previewCases,
  type StateValues,
  slotItems,
  stableStringify,
  stateDimensions,
  validateProps,
  validateState,
} from "@uiuxengine/core";
import { dataAttribute } from "@uiuxengine/tokens";

/** A spec node, as an agent writes one and the workbench shows it. */
export interface SpecNode {
  component: string;
  props?: Record<string, unknown>;
  slots?: Record<string, unknown>;
  state?: Record<string, unknown>;
  shared?: Record<string, unknown>;
  events?: Record<string, unknown>;
}

/**
 * What the workbench edits: one component's props, its slots and its controllable state. Content
 * slots hold content items, as designs give their placeholders.
 */
export interface WorkbenchNode {
  component: string;
  props: Record<string, unknown>;
  slots: Record<string, unknown>;
  state: Record<string, unknown>;
}

/** Contracts by id, for the components a node and its items use. */
export type Contracts = ReadonlyMap<string, ComponentContract>;

/** The placeholders of a preview case: its text props and slots, without its axes and states. */
function placeholders(contract: ComponentContract, values: Readonly<Record<string, unknown>>) {
  const props: Record<string, unknown> = {};
  const slots: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(values)) {
    if (contract.slots?.[name]) slots[name] = value;
    else if (contract.props[name]?.kind === "text") props[name] = value;
  }
  return { props, slots };
}

/**
 * Where the workbench starts: the definition's example, or else the design's placeholders as the
 * preview matrix and Figma show them, with the initial controllable state. Props left out have
 * their defaults. A definition whose design the site doesn't have needs an example.
 */
export function startNode(
  contract: ComponentContract,
  design: DesignDefinition | undefined,
  example?: SpecNode,
): WorkbenchNode {
  const start = example
    ? fromSpec(nodeIn(example, contract.id) ?? example)
    : {
        ...placeholders(contract, (design && previewCases(contract, design)[0]?.props) ?? {}),
        state: {},
      };
  const state: Record<string, unknown> = {};
  for (const [name, def] of Object.entries(contract.state ?? {})) {
    if (def.event) state[name] = initialStateValue(def);
  }
  return {
    component: contract.id,
    props: start.props,
    slots: start.slots,
    state: { ...state, ...start.state },
  };
}

/** A node with a scenario's props, slots and state over it. */
export function withScenario(
  node: WorkbenchNode,
  scenario: Partial<Omit<WorkbenchNode, "component">>,
): WorkbenchNode {
  return {
    component: node.component,
    props: { ...node.props, ...scenario.props },
    slots: { ...node.slots, ...scenario.slots },
    state: { ...node.state, ...scenario.state },
  };
}

const isSpecNode = (value: unknown): value is SpecNode =>
  typeof value === "object" && value !== null && typeof (value as SpecNode).component === "string";

/** A spec node as a content item, its slots among its props as in design placeholders. */
function specItem(node: SpecNode): ContentItem {
  return { component: node.component, props: { ...node.props, ...specSlots(node.slots) } };
}

function specSlots(slots: SpecNode["slots"]): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(slots ?? {})) {
    if (Array.isArray(value)) {
      result[name] = value.map((item) => (isSpecNode(item) ? specItem(item) : item));
    } else result[name] = isSpecNode(value) ? specItem(value) : value;
  }
  return result;
}

/**
 * The node of a component in an example. The example of a modal component starts with what opens it,
 * so the component isn't always at its root.
 */
function nodeIn(spec: SpecNode, id: string): SpecNode | undefined {
  if (spec.component === id) return spec;
  for (const value of Object.values(spec.slots ?? {})) {
    for (const item of slotItems(value)) {
      const found = isSpecNode(item) ? nodeIn(item, id) : undefined;
      if (found) return found;
    }
  }
  return undefined;
}

/** An example with one node replaced. */
function replaced(spec: SpecNode, target: SpecNode, by: SpecNode): SpecNode {
  if (spec === target) return by;
  if (!spec.slots) return spec;
  const swap = (item: unknown) => (isSpecNode(item) ? replaced(item, target, by) : item);
  const slots = Object.entries(spec.slots).map(([name, value]) => [
    name,
    Array.isArray(value) ? value.map(swap) : swap(value),
  ]);
  return { ...spec, slots: Object.fromEntries(slots) };
}

/**
 * A spec, such as a definition's example, as what the workbench starts from. The workbench holds the
 * state itself, so state that follows shared state starts from the contract.
 */
export function fromSpec(spec: SpecNode): Omit<WorkbenchNode, "component"> {
  const state = Object.entries(spec.state ?? {}).filter(
    ([, value]) => typeof value !== "object" || value === null || Array.isArray(value),
  );
  return {
    props: { ...spec.props },
    slots: specSlots(spec.slots),
    state: Object.fromEntries(state),
  };
}

/** Issues with a node's props, slots and state, as a spec would get them. */
export function nodeIssues(contract: ComponentContract, node: WorkbenchNode): Issue[] {
  const props = validateProps(contract, { ...node.props, ...node.slots });
  const state = validateState(contract, node.state, { path: "state" });
  return [...props.issues, ...state.issues];
}

/**
 * The attributes that show a combination of visual states, from the preview matrix. Prop
 * dimensions follow the props, and a dimension a prop suppresses stays at rest. A state the design's
 * previews hold on, such as a dialog's `open`, is shown only while the component doesn't hold it.
 */
export function forcedAttributes(
  contract: ComponentContract,
  design: DesignDefinition,
  props: Readonly<Record<string, unknown>>,
  forced: StateValues,
  state: Readonly<Record<string, unknown>>,
): Record<string, string> {
  const wanted: Record<string, string | boolean> = {};
  const dimensions = stateDimensions(design);
  for (const [name, dimension] of dimensions) {
    if (dimension.kind === "prop") wanted[name] = props[dimension.prop] === true;
    else if (dimension.kind === "pointer") wanted[name] = forced[name] ?? "rest";
    else wanted[name] = forced[name] ?? false;
  }
  for (const [name, dimension] of dimensions) {
    if (dimension.kind !== "prop" || wanted[name] !== true) continue;
    for (const suppressed of dimension.suppresses ?? []) {
      wanted[suppressed] = design.states[suppressed]?.kind === "pointer" ? "rest" : false;
    }
  }
  const match = previewCases(contract, design).find((preview) =>
    dimensions.every(([name]) => preview.states[name] === wanted[name]),
  );
  const attributes = { ...match?.forced };
  for (const name of Object.keys(design.previewState ?? {})) {
    if (state[name] === true) delete attributes[dataAttribute(name)];
  }
  return attributes;
}

/** A content item as a spec node, with its props and slots apart. */
export function itemSpec(item: ContentItem, contracts: Contracts): SpecNode {
  const contract = contracts.get(item.component);
  const props: Record<string, unknown> = {};
  const slots: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(item.props ?? {})) {
    const slot = contract?.slots?.[name];
    if (slot?.kind === "content") slots[name] = slotSpec(value, slot.multiple === true, contracts);
    else if (slot) slots[name] = value;
    else props[name] = value;
  }
  return compact({ component: item.component, props, slots });
}

function slotSpec(value: unknown, multiple: boolean, contracts: Contracts): unknown {
  const items = slotItems(value).map((item) =>
    isContentItem(item) ? itemSpec(item, contracts) : item,
  );
  return multiple ? items : items[0];
}

function compact(node: SpecNode): SpecNode {
  const result: SpecNode = { component: node.component };
  for (const key of ["props", "slots", "state"] as const) {
    const value = node[key];
    if (value && Object.keys(value).length > 0) result[key] = value;
  }
  return result;
}

/**
 * The node as a spec. State is a spec's initial value, so only state that differs from the
 * contract's initial value is written.
 */
export function nodeSpec(node: WorkbenchNode, contracts: Contracts): SpecNode {
  const contract = contracts.get(node.component);
  const slots: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(node.slots)) {
    if (value === undefined) continue;
    const slot = contract?.slots?.[name];
    slots[name] =
      slot?.kind === "content" ? slotSpec(value, slot.multiple === true, contracts) : value;
  }
  const state: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(node.state)) {
    const def = contract?.state?.[name];
    if (def && stableStringify(value) !== stableStringify(initialStateValue(def))) {
      state[name] = value;
    }
  }
  const props = Object.fromEntries(
    Object.entries(node.props).filter(([, value]) => value !== undefined),
  );
  return compact({ component: node.component, props, slots, state });
}

/**
 * The spec to show for a node: the node itself, or the whole example around it when the component
 * needs one, as a dialog needs a Button that opens it. Items a person hasn't changed keep the events
 * the example gives them.
 */
export function shownSpec(
  node: WorkbenchNode,
  contracts: Contracts,
  start: WorkbenchNode,
  example?: SpecNode,
): SpecNode {
  const spec = nodeSpec(node, contracts);
  const own = example && nodeIn(example, node.component);
  if (!example || !own || own === example) return spec;
  const unchanged =
    stableStringify(spec.slots ?? {}) === stableStringify(nodeSpec(start, contracts).slots ?? {});
  const slots = unchanged ? own.slots : spec.slots;
  return replaced(example, own, {
    component: spec.component,
    ...(spec.props ? { props: spec.props } : {}),
    ...(own.state ? { state: own.state } : {}),
    ...(slots ? { slots } : {}),
  });
}
