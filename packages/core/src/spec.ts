import type { ComponentContract, ContentSlotDef } from "./contract.ts";
import type { IconRef } from "./icon.ts";
import { type IdentityRecord, resolveRename } from "./identity.ts";
import { resolveComponentId } from "./ids.ts";
import { type Issue, joinPath, type Result } from "./issues.ts";
import { iconRefSchema, type JsonSchema, propSchema } from "./json-schema.ts";
import { validateProps } from "./validate.ts";

export const SPEC_VERSION = 1;

/**
 * A declarative description of one component instance, as an agent writes it:
 * `{ component: "engine.button", props: { label: "Run" }, slots: { leadingIcon: { type: "icon", id: "play" } },
 *    events: { press: { action: "analysis.run" } } }`. Content slots take a node, or a list of
 * nodes when they take several. `component` is an id; an Engine component may be named by its
 * alias, `button`.
 */
export interface SpecNode {
  component: string;
  props?: Record<string, unknown>;
  slots?: Record<string, IconRef | SpecNode | SpecNode[]>;
  events?: Record<string, { action: string }>;
}

/** A spec node that passed validation. Contains only declared, checked values. */
export interface ValidatedSpecNode {
  /** The component's id, also when the spec used an alias. */
  component: string;
  contract: ComponentContract;
  props: Record<string, unknown>;
  slots: Record<string, IconRef | ValidatedSpecNode | ValidatedSpecNode[]>;
  events: Record<string, { action: string }>;
}

/** What a spec may use. Anything else is rejected. */
export interface SpecRegistry {
  components: readonly ComponentContract[];
  hasIcon: (id: string) => boolean;
  hasAction: (name: string) => boolean;
  /** Rejects specs with more nodes than this, counting nested ones. Defaults to 100. */
  maxNodes?: number;
  /** Rejects specs that nest deeper than this. Top-level nodes are at depth 1. Defaults to 8. */
  maxDepth?: number;
  /** Rename records, so that former names are reported as renamed rather than unknown. */
  records?: readonly IdentityRecord[];
}

const NODE_KEYS = new Set(["component", "props", "slots", "events"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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
    if (!registry.hasAction(binding.action)) {
      issues.push({
        code: "unknown_action",
        path: joinPath(at, "action"),
        message: `"${binding.action}" is not a registered action.`,
      });
      continue;
    }
    events[name] = { action: binding.action };
  }
  return events;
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
        message: `Unknown key "${key}". A spec node has component, props, slots and events.`,
      });
    }
  }

  const id = typeof input.component === "string" ? resolveComponentId(input.component) : undefined;
  const contract = registry.components.find((candidate) => candidate.id === id);
  if (!contract) {
    const current = id ? resolveRename(registry.records ?? [], "component", id) : undefined;
    issues.push({
      code: "unknown_component",
      path: joinPath(path, "component"),
      message: current
        ? `"${input.component}" was renamed to "${current}".`
        : `Unknown component. Available: ${registry.components.map((c) => `"${c.id}"`).join(", ")}.`,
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
        const content = validateContent(value, def, joinPath(path, `slots.${key}`), walk, depth);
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

  const events = validateEvents(contract, input.events, joinPath(path, "events"), registry, issues);
  if (issues.length > before) return undefined;
  return { component: contract.id, contract, props, slots, events };
}

function validateContent(
  value: unknown,
  def: ContentSlotDef,
  path: string,
  walk: Walk,
  depth: number,
): ValidatedSpecNode | ValidatedSpecNode[] | undefined {
  if (Array.isArray(value) && !def.multiple) {
    walk.issues.push({ code: "invalid_type", path, message: "Expected one node, not a list." });
    return undefined;
  }
  const items = Array.isArray(value) ? value : [value];
  const validated = items.map((item, index) =>
    validateNode(
      item,
      Array.isArray(value) ? joinPath(path, String(index)) : path,
      walk,
      depth + 1,
      def.accepts,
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
  const maxNodes = registry.maxNodes ?? 100;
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
  const validated: ValidatedSpecNode[] = [];
  nodes.forEach((node, index) => {
    const result = validateNode(node, Array.isArray(input) ? String(index) : "", walk, 1);
    if (result) validated.push(result);
  });
  return issues.length === 0 ? { ok: true, value: validated, issues } : { ok: false, issues };
}

export interface SpecSchemaOptions {
  components: readonly ComponentContract[];
  /** Approved icon ids. Restricts icon references to these ids. */
  icons?: readonly string[];
  /** Registered action names. Restricts event bindings to these actions. */
  actions?: readonly string[];
}

function nodeSchema(contract: ComponentContract, options: SpecSchemaOptions): JsonSchema {
  const props: Record<string, JsonSchema> = {};
  const slots: Record<string, JsonSchema> = {};
  const requiredProps: string[] = [];
  const requiredSlots: string[] = [];
  for (const [name, def] of Object.entries(contract.props)) {
    props[name] = propSchema(def);
    if (def.required) requiredProps.push(name);
  }
  for (const [name, def] of Object.entries(contract.slots ?? {})) {
    const description = def.description ? { description: def.description } : {};
    if (def.kind === "content") {
      const names = options.components
        .filter((candidate) => def.accepts.includes(candidate.id))
        .map((candidate) => candidate.id);
      const item = {
        allOf: [{ $ref: "#/$defs/node" }, { properties: { component: { enum: names } } }],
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
  const constraints = (contract.constraints ?? []).map((constraint) => ({
    anyOf: constraint.props.map((name) => {
      const group = Object.hasOwn(contract.slots ?? {}, name) ? "slots" : "props";
      return { required: [group], properties: { [group]: { required: [name] } } };
    }),
  }));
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
      component: { const: contract.id },
      props: object(props, requiredProps),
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
  const node: JsonSchema = { oneOf: options.components.map((c) => nodeSchema(c, options)) };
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
