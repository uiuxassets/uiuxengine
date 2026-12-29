import { createCollection } from "./behavior/collection.ts";
import type { ComponentContract, ContentSlotDef, KeyOfConstraint, PayloadDef } from "./contract.ts";
import type { IconRef } from "./icon.ts";
import { type IdentityRecord, resolveRename } from "./identity.ts";
import { componentAlias, resolveComponentId } from "./ids.ts";
import { type Issue, joinPath, type Result } from "./issues.ts";
import {
  iconRefSchema,
  type JsonSchema,
  propSchema,
  requireOneOfConstraints,
  requiresConstraints,
  stateSchema,
} from "./json-schema.ts";
import { initialStateValue, payloadFitProblem, validateProps, validateState } from "./validate.ts";

export const SPEC_VERSION = 6;

/** The longest key a spec node may have. */
const MAX_KEY_LENGTH = 200;

/**
 * A declarative description of one component instance, as an agent writes it:
 * `{ component: "uiux.button", props: { label: "Run" }, slots: { icon: { type: "icon", id: "play" } },
 *    events: { press: { action: "analysis.run" } } }`. Content slots take a node, or a list of
 * nodes when they take several. `component` is an id; an Engine component may be named by its
 * alias, `button`.
 */
export interface SpecNode {
  component: string;
  /** The node's identity among its siblings. Without one, its identity is its position. */
  key?: string;
  props?: Record<string, unknown>;
  /** Initial values for the component's controllable state, which the runtime then holds. */
  state?: Record<string, unknown>;
  slots?: Record<string, IconRef | SpecNode | SpecNode[]>;
  events?: Record<string, { action: string }>;
}

/** A spec node that passed validation. Contains only declared, checked values. */
export interface ValidatedSpecNode {
  /** The component's id, also when the spec used an alias. */
  component: string;
  contract: ComponentContract;
  key?: string;
  props: Record<string, unknown>;
  /** The initial values the spec gives, without the contract's defaults. */
  state: Record<string, unknown>;
  slots: Record<string, IconRef | ValidatedSpecNode | ValidatedSpecNode[]>;
  events: Record<string, { action: string }>;
}

/**
 * Who wrote a spec, as the host that renders it says. A spec can't state its own author, and one
 * an agent contributed to is the agent's (ADR 0031).
 */
export type SpecAuthor = "agent" | "host";

/** A registered action, as specs see it. */
export interface SpecAction {
  /** What it takes, in the prop vocabulary. Absent when it takes no payload. */
  payload?: PayloadDef;
  /** Whether an agent may cause it, by dispatching it or by binding it in a spec it wrote. */
  allowAgent?: boolean;
}

/** A registered destination, as specs see it (ADR 0050). */
export interface SpecDestination {
  /** Whether an agent's spec may name it. */
  allowAgent?: boolean;
}

/** What a spec may use, and who wrote it. Anything else is rejected. Built by `specRegistry`. */
export interface SpecRegistry {
  /** Components with `specs: false` are rejected even when they are here. */
  components: readonly ComponentContract[];
  hasIcon: (id: string) => boolean;
  /** A registered action, or undefined. */
  action: (name: string) => SpecAction | undefined;
  /** A registered destination, or undefined. */
  destination: (name: string) => SpecDestination | undefined;
  /** Who wrote the spec. An agent's spec may bind only `allowAgent` actions. */
  author: SpecAuthor;
  /** Rejects specs with more nodes than this, counting nested ones. Defaults to 500. */
  maxNodes?: number;
  /** Rejects specs that nest deeper than this. Top-level nodes are at depth 1. Defaults to 8. */
  maxDepth?: number;
  /** Rename records, so that former names are reported as renamed rather than unknown. */
  records?: readonly IdentityRecord[];
}

export interface SpecRegistryOptions {
  /** The contracts of the components the host renders. */
  components: readonly ComponentContract[];
  /** Approved icon ids, or a check. */
  icons: readonly string[] | ((id: string) => boolean);
  /** The registered actions by name, or a lookup. Any other action is unknown. */
  actions: Readonly<Record<string, SpecAction>> | ((name: string) => SpecAction | undefined);
  /** The registered destinations by name, or a lookup. Without them, a spec can't name one. */
  destinations?:
    | Readonly<Record<string, SpecDestination>>
    | ((name: string) => SpecDestination | undefined);
  /** Who wrote the specs this registry checks. Defaults to `"agent"`, so a spec is untrusted. */
  author?: SpecAuthor;
  maxNodes?: number;
  maxDepth?: number;
  records?: readonly IdentityRecord[];
}

/**
 * The registry every spec validator shares: the renderer, the MCP server and the agent index.
 * Throws when two components have the same id.
 */
export function specRegistry(options: SpecRegistryOptions): SpecRegistry {
  const ids = new Set<string>();
  for (const { id } of options.components) {
    if (ids.has(id)) throw new Error(`${id} is registered twice.`);
    ids.add(id);
  }
  const { icons, actions, destinations = {} } = options;
  const approved = typeof icons === "function" ? undefined : new Set(icons);
  const lookup = <T>(entries: Readonly<Record<string, T>> | ((name: string) => T | undefined)) =>
    typeof entries === "function"
      ? entries
      : (name: string) => (Object.hasOwn(entries, name) ? entries[name] : undefined);
  return {
    components: options.components,
    hasIcon: typeof icons === "function" ? icons : (id) => approved?.has(id) ?? false,
    action: lookup(actions),
    destination: lookup(destinations),
    author: options.author ?? "agent",
    ...(options.maxNodes !== undefined ? { maxNodes: options.maxNodes } : {}),
    ...(options.maxDepth !== undefined ? { maxDepth: options.maxDepth } : {}),
    ...(options.records ? { records: options.records } : {}),
  };
}

/** Whether specs may use a component (ADR 0036). */
export function inSpecs(contract: ComponentContract): boolean {
  return contract.specs !== false;
}

const NODE_KEYS = new Set(["component", "key", "props", "state", "slots", "events"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reports a key that an earlier sibling already has, at the later node. */
function checkSiblingKeys(nodes: readonly unknown[], path: (index: number) => string, walk: Walk) {
  const seen = new Set<string>();
  nodes.forEach((node, index) => {
    const key = isRecord(node) ? node.key : undefined;
    if (typeof key !== "string") return;
    if (seen.has(key)) {
      walk.issues.push({
        code: "duplicate_key",
        path: joinPath(path(index), "key"),
        message: `Key "${key}" is used by an earlier node.`,
      });
    }
    seen.add(key);
  });
}

/**
 * Checks that a state names items of its slot, and that the slot's item keys are unique. The
 * items' issues are reported at their key props.
 */
function checkKeyOf(
  constraint: KeyOfConstraint,
  contract: ComponentContract,
  state: Record<string, unknown>,
  slots: ValidatedSpecNode["slots"],
  path: string,
  walk: Walk,
) {
  const content = slots[constraint.slot];
  const nodes = content === undefined ? [] : Array.isArray(content) ? content : [content];
  const items = nodes.filter((node): node is ValidatedSpecNode => "component" in node);
  const { collection, issues } = createCollection(
    items.map((node) => ({ component: node.component, props: node.props })),
    walk.registry.components,
  );
  const slotPath = joinPath(path, `slots.${constraint.slot}`);
  for (const issue of issues) {
    const [index = "", ...rest] = issue.path.split(".");
    const at = Array.isArray(content) ? joinPath(slotPath, index) : slotPath;
    walk.issues.push({
      ...issue,
      path: rest.length > 0 ? joinPath(at, `props.${rest.join(".")}`) : at,
    });
  }
  const def = contract.state?.[constraint.state];
  if (!def) return;
  const value = Object.hasOwn(state, constraint.state)
    ? state[constraint.state]
    : initialStateValue(def);
  const values = Array.isArray(value) ? value : value === null ? [] : [value];
  for (const key of values) {
    if (typeof key === "string" && !collection.items.has(key)) {
      walk.issues.push({
        code: "constraint",
        path: joinPath(path, `state.${constraint.state}`),
        message: constraint.message ?? `"${key}" isn't the key of an item in "${constraint.slot}".`,
      });
    }
  }
}

/**
 * Props that name a semantic part, such as a Select's `accessibleLabel`. A spec has no ids, so it
 * can't point at a label outside the component, and these props are the only way to name a part,
 * unless the node is the item of a slot its owner labels, such as a Field's control.
 */
function partLabelProps(contract: ComponentContract): string[] {
  const labels = Object.values(contract.semantics.parts ?? {}).map((part) => part.label);
  return [...new Set(labels.filter((label): label is string => label !== undefined))];
}

function validateEvents(
  contract: ComponentContract,
  input: unknown,
  path: string,
  registry: SpecRegistry,
  issues: Issue[],
): Record<string, { action: string }> {
  const events: Record<string, { action: string }> = {};
  if (input === undefined) return events;
  if (!isRecord(input)) {
    issues.push({ code: "not_object", path, message: "Expected an object." });
    return events;
  }
  for (const [name, binding] of Object.entries(input)) {
    const at = joinPath(path, name);
    if (!Object.hasOwn(contract.events ?? {}, name)) {
      issues.push({
        code: "unknown_event",
        path: at,
        message: `"${contract.id}" has no event "${name}".`,
      });
      continue;
    }
    if (
      !isRecord(binding) ||
      Object.keys(binding).some((key) => key !== "action") ||
      typeof binding.action !== "string"
    ) {
      issues.push({ code: "invalid_type", path: at, message: 'Expected { "action": string }.' });
      continue;
    }
    const action = registry.action(binding.action);
    // An action an agent may not cause looks unregistered, so a spec can't probe for names.
    if (!action || (registry.author !== "host" && action.allowAgent !== true)) {
      issues.push({
        code: "unknown_action",
        path: joinPath(at, "action"),
        message: `"${binding.action}" is not a registered action.`,
      });
      continue;
    }
    const problem =
      action.payload && payloadFitProblem(contract.events?.[name]?.payload, action.payload);
    if (problem) {
      issues.push({
        code: "invalid_payload",
        path: joinPath(at, "action"),
        message: `"${name}" doesn't report what "${binding.action}" takes: ${problem}`,
      });
      continue;
    }
    events[name] = { action: binding.action };
  }
  return events;
}

/**
 * Checks that every destination prop names a destination the spec's author may use. One an agent
 * may not use looks unregistered, as an action does.
 */
function checkDestinations(
  contract: ComponentContract,
  props: Record<string, unknown>,
  path: string,
  walk: Walk,
) {
  const { registry, issues } = walk;
  for (const [name, def] of Object.entries(contract.props)) {
    const value = props[name];
    if (def.kind !== "destination" || typeof value !== "string") continue;
    const destination = registry.destination(value);
    if (destination && (registry.author === "host" || destination.allowAgent === true)) continue;
    issues.push({
      code: "unknown_destination",
      path: joinPath(path, `props.${name}`),
      message: `"${value}" is not a registered destination.`,
    });
  }
}

/** What nested validation shares: the limits, and how many nodes have been seen. */
interface Walk {
  registry: SpecRegistry;
  issues: Issue[];
  maxNodes: number;
  maxDepth: number;
  nodes: number;
}

function validateNode(
  input: unknown,
  path: string,
  walk: Walk,
  depth: number,
  accepts?: readonly string[],
  labelled = false,
): ValidatedSpecNode | undefined {
  const { registry, issues } = walk;
  if (depth > walk.maxDepth) {
    issues.push({
      code: "out_of_range",
      path,
      message: `A spec may nest at most ${walk.maxDepth} levels.`,
    });
    return undefined;
  }
  walk.nodes += 1;
  if (walk.nodes === walk.maxNodes + 1) {
    issues.push({
      code: "out_of_range",
      path,
      message: `A spec may have at most ${walk.maxNodes} nodes.`,
    });
  }
  if (walk.nodes > walk.maxNodes) return undefined;
  if (!isRecord(input)) {
    issues.push({ code: "not_object", path, message: "Expected a spec node object." });
    return undefined;
  }
  for (const key of Object.keys(input)) {
    if (!NODE_KEYS.has(key)) {
      issues.push({
        code: "unknown_prop",
        path: joinPath(path, key),
        message: `Unknown key "${key}". A spec node has component, key, props, state, slots and events.`,
      });
    }
  }
  const { key } = input;
  if (key !== undefined && (typeof key !== "string" || key === "")) {
    issues.push({
      code: "invalid_type",
      path: joinPath(path, "key"),
      message: "Expected a non-empty string.",
    });
  } else if (typeof key === "string" && key.length > MAX_KEY_LENGTH) {
    issues.push({
      code: "too_long",
      path: joinPath(path, "key"),
      message: `A key may have at most ${MAX_KEY_LENGTH} characters.`,
    });
  }

  const id = typeof input.component === "string" ? resolveComponentId(input.component) : undefined;
  const contract = registry.components.find((candidate) => candidate.id === id);
  if (!contract || !inSpecs(contract)) {
    const current = id ? resolveRename(registry.records ?? [], "component", id) : undefined;
    const available = registry.components.filter(inSpecs).map((c) => `"${c.id}"`);
    issues.push({
      code: "unknown_component",
      path: joinPath(path, "component"),
      message: contract
        ? `"${contract.id}" can't be used in specs.`
        : current
          ? `"${input.component}" was renamed to "${current}".`
          : `Unknown component. Available: ${available.join(", ")}.`,
    });
    return undefined;
  }
  if (accepts && !accepts.includes(contract.id)) {
    issues.push({
      code: "unknown_component",
      path: joinPath(path, "component"),
      message: `The slot doesn't take "${contract.id}".`,
    });
    return undefined;
  }

  const declaredSlots = contract.slots ?? {};
  const merged: Record<string, unknown> = Object.create(null);
  const before = issues.length;

  for (const [group, value] of [
    ["props", input.props],
    ["slots", input.slots],
  ] as const) {
    if (value === undefined) continue;
    if (!isRecord(value)) {
      issues.push({
        code: "not_object",
        path: joinPath(path, group),
        message: "Expected an object.",
      });
      continue;
    }
    for (const [key, entry] of Object.entries(value)) {
      const isSlot = Object.hasOwn(declaredSlots, key);
      if (group === "props" && isSlot) {
        issues.push({
          code: "unknown_prop",
          path: joinPath(path, `props.${key}`),
          message: `"${key}" is a slot. Put it in slots.`,
        });
      } else if (group === "slots" && !isSlot) {
        const current = resolveRename(registry.records ?? [], "slot", key, {
          component: contract.id,
        });
        issues.push({
          code: "unknown_slot",
          path: joinPath(path, `slots.${key}`),
          message: current
            ? `"${key}" was renamed to "${current}".`
            : `"${contract.id}" has no slot "${key}".`,
        });
      } else {
        merged[key] = entry;
      }
    }
  }

  const result = validateProps(
    contract,
    merged,
    registry.records ? { records: registry.records } : {},
  );
  for (const issue of result.issues) {
    const key = issue.path.split(".")[0] ?? "";
    const group = Object.hasOwn(declaredSlots, key) ? "slots" : "props";
    issues.push({ ...issue, path: issue.path ? joinPath(path, `${group}.${issue.path}`) : path });
  }
  if (result.ok) checkDestinations(contract, result.value, path, walk);
  for (const label of labelled ? [] : partLabelProps(contract)) {
    if (merged[label] !== undefined || contract.props[label]?.required) continue;
    issues.push({
      code: "missing_required",
      path: joinPath(path, `props.${label}`),
      message: `Required in a spec: a spec can't point at a label, so "${label}" names the component.`,
    });
  }

  let state: Record<string, unknown> = {};
  if (input.state !== undefined) {
    const checked = validateState(contract, input.state, { path: joinPath(path, "state") });
    if (checked.ok) state = checked.value;
    else issues.push(...checked.issues);
  }

  const props: Record<string, unknown> = {};
  const slots: ValidatedSpecNode["slots"] = {};
  if (result.ok) {
    for (const [key, value] of Object.entries(result.value)) {
      const def = declaredSlots[key];
      if (!def) {
        props[key] = value;
        continue;
      }
      if (def.kind === "content") {
        const labelled = contract.semantics.slots?.[key]?.labelledBy !== undefined;
        const at = joinPath(path, `slots.${key}`);
        const content = validateContent(value, def, at, walk, depth, labelled);
        if (content) slots[key] = content;
        continue;
      }
      const ref = value as unknown as IconRef;
      if (registry.hasIcon(ref.id)) slots[key] = ref;
      else {
        issues.push({
          code: "unknown_icon",
          path: joinPath(path, `slots.${key}.id`),
          message: `"${ref.id}" is not in the approved icon catalog.`,
        });
      }
    }
  }

  if (issues.length === before) {
    for (const constraint of contract.constraints ?? []) {
      if (constraint.kind === "keyOf") checkKeyOf(constraint, contract, state, slots, path, walk);
    }
  }

  const events = validateEvents(contract, input.events, joinPath(path, "events"), registry, issues);
  if (issues.length > before) return undefined;
  return {
    component: contract.id,
    contract,
    ...(typeof key === "string" ? { key } : {}),
    props,
    state,
    slots,
    events,
  };
}

function validateContent(
  value: unknown,
  def: ContentSlotDef,
  path: string,
  walk: Walk,
  depth: number,
  labelled: boolean,
): ValidatedSpecNode | ValidatedSpecNode[] | undefined {
  if (Array.isArray(value) && !def.multiple) {
    walk.issues.push({ code: "invalid_type", path, message: "Expected one node, not a list." });
    return undefined;
  }
  const items = Array.isArray(value) ? value : [value];
  checkSiblingKeys(items, (index) => joinPath(path, String(index)), walk);
  const validated = items.map((item, index) =>
    validateNode(
      item,
      Array.isArray(value) ? joinPath(path, String(index)) : path,
      walk,
      depth + 1,
      def.accepts,
      labelled,
    ),
  );
  if (validated.some((node) => node === undefined)) return undefined;
  const nodes = validated as ValidatedSpecNode[];
  return Array.isArray(value) ? nodes : nodes[0];
}

/**
 * Validates an untrusted spec, a node or an array of nodes, against a registry. Never throws, and
 * fails closed: unknown components, props, slots, events, icons and actions are all rejected, and
 * so are specs with too many nodes or too deep nesting.
 */
export function validateSpec(input: unknown, registry: SpecRegistry): Result<ValidatedSpecNode[]> {
  const nodes = Array.isArray(input) ? input : [input];
  const maxNodes = registry.maxNodes ?? 500;
  if (nodes.length > maxNodes) {
    return {
      ok: false,
      issues: [
        { code: "out_of_range", path: "", message: `A spec may have at most ${maxNodes} nodes.` },
      ],
    };
  }
  const issues: Issue[] = [];
  const walk: Walk = { registry, issues, maxNodes, maxDepth: registry.maxDepth ?? 8, nodes: 0 };
  if (Array.isArray(input)) checkSiblingKeys(nodes, String, walk);
  const validated: ValidatedSpecNode[] = [];
  nodes.forEach((node, index) => {
    const result = validateNode(node, Array.isArray(input) ? String(index) : "", walk, 1);
    if (result) validated.push(result);
  });
  return issues.length === 0 ? { ok: true, value: validated, issues } : { ok: false, issues };
}

export interface SpecSchemaOptions {
  /** Components with `specs: false` are left out. */
  components: readonly ComponentContract[];
  /** Approved icon ids. Restricts icon references to these ids. */
  icons?: readonly string[];
  /** The action names the spec's author may bind. Restricts event bindings to these actions. */
  actions?: readonly string[];
  /** The destination names the spec's author may use. Restricts destination props to these. */
  destinations?: readonly string[];
}

/** What a spec's `component` may say for these components: their ids, and Engine aliases. */
function componentNames(contracts: readonly ComponentContract[]): string[] {
  return contracts.flatMap(({ id }) => {
    const alias = componentAlias(id);
    return alias ? [id, alias] : [id];
  });
}

function nodeSchema(
  contract: ComponentContract,
  options: SpecSchemaOptions,
  labelled = false,
): JsonSchema {
  const props: Record<string, JsonSchema> = {};
  const slots: Record<string, JsonSchema> = {};
  const requiredProps: string[] = [];
  const requiredSlots: string[] = [];
  const labels = labelled ? [] : partLabelProps(contract);
  for (const [name, def] of Object.entries(contract.props)) {
    props[name] =
      def.kind === "destination"
        ? {
            ...(def.description ? { description: def.description } : {}),
            type: "string",
            ...(options.destinations ? { enum: [...options.destinations] } : { minLength: 1 }),
          }
        : propSchema(def);
    if (def.required || labels.includes(name)) requiredProps.push(name);
  }
  for (const [name, def] of Object.entries(contract.slots ?? {})) {
    const description = def.description ? { description: def.description } : {};
    if (def.kind === "content") {
      const accepted = options.components.filter((candidate) => def.accepts.includes(candidate.id));
      const labelled = contract.semantics.slots?.[name]?.labelledBy !== undefined;
      const item =
        labelled && accepted.length > 0
          ? { oneOf: accepted.map((candidate) => nodeSchema(candidate, options, true)) }
          : {
              allOf: [
                { $ref: "#/$defs/node" },
                { properties: { component: { enum: componentNames(accepted) } } },
              ],
            };
      slots[name] = def.multiple
        ? { ...description, type: "array", items: item, ...(def.required ? { minItems: 1 } : {}) }
        : { ...description, ...item };
    } else {
      slots[name] = { $ref: "#/$defs/iconRef", ...description };
    }
    if (def.required) requiredSlots.push(name);
  }
  const events: Record<string, JsonSchema> = {};
  for (const [name, def] of Object.entries(contract.events ?? {})) {
    events[name] = {
      ...(def.description ? { description: def.description } : {}),
      type: "object",
      properties: {
        action: options.actions ? { enum: [...options.actions] } : { type: "string" },
      },
      required: ["action"],
      additionalProperties: false,
    };
  }
  const has = (name: string): JsonSchema => {
    const group = Object.hasOwn(contract.slots ?? {}, name) ? "slots" : "props";
    return { required: [group], properties: { [group]: { required: [name] } } };
  };
  const constraints: JsonSchema[] = [
    ...requireOneOfConstraints(contract).map(({ props }) => ({ anyOf: props.map(has) })),
    ...requiresConstraints(contract).map(({ prop, requires }) => ({
      if: has(prop),
      // biome-ignore lint/suspicious/noThenProperty: a JSON Schema keyword
      then: has(requires),
    })),
  ];
  const object = (properties: Record<string, JsonSchema>, required: string[]): JsonSchema => ({
    type: "object",
    properties,
    ...(required.length > 0 ? { required } : {}),
    additionalProperties: false,
  });

  return {
    title: contract.name,
    ...(contract.description ? { description: contract.description } : {}),
    type: "object",
    properties: {
      component: { enum: componentNames([contract]) },
      key: {
        description: "The node's identity among its siblings. Defaults to its position.",
        type: "string",
        minLength: 1,
        maxLength: MAX_KEY_LENGTH,
      },
      props: object(props, requiredProps),
      ...(Object.values(contract.state ?? {}).some((def) => def.event !== undefined)
        ? { state: stateSchema(contract) }
        : {}),
      slots: object(slots, requiredSlots),
      events: object(events, []),
    },
    required: [
      "component",
      ...(requiredProps.length > 0 ? ["props"] : []),
      ...(requiredSlots.length > 0 ? ["slots"] : []),
    ],
    additionalProperties: false,
    ...(constraints.length > 0 ? { allOf: constraints } : {}),
  };
}

/**
 * A JSON Schema (draft 2020-12) for specs, suitable for structured output from a model. JSON
 * Schema can't limit nesting depth or count nodes across a tree, so `validateSpec` checks
 * `maxDepth` and `maxNodes`.
 */
export function toSpecSchema(options: SpecSchemaOptions): JsonSchema {
  const usable = { ...options, components: options.components.filter(inSpecs) };
  const node: JsonSchema = { oneOf: usable.components.map((c) => nodeSchema(c, usable)) };
  const iconRef = options.icons
    ? {
        ...iconRefSchema,
        properties: {
          ...(iconRefSchema.properties as JsonSchema),
          id: { enum: [...options.icons] },
        },
      }
    : iconRefSchema;
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: `urn:uiuxengine:spec@${SPEC_VERSION}`,
    title: "UI/UX Engine spec",
    description: "One component instance or an array of them.",
    oneOf: [{ $ref: "#/$defs/node" }, { type: "array", items: { $ref: "#/$defs/node" } }],
    $defs: { node, iconRef },
  };
}
