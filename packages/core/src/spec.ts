import type { ComponentContract } from "./contract.ts";
import type { IconRef } from "./icon.ts";
import { type Issue, joinPath, type Result } from "./issues.ts";
import { iconRefSchema, type JsonSchema, propSchema } from "./json-schema.ts";
import { validateProps } from "./validate.ts";

export const SPEC_VERSION = 1;

/**
 * A declarative description of one component instance, as an agent writes it:
 * `{ component: "button", props: { label: "Run" }, slots: { leadingIcon: { type: "icon", id: "play" } },
 *    events: { press: { action: "analysis.run" } } }`.
 */
export interface SpecNode {
  component: string;
  props?: Record<string, unknown>;
  slots?: Record<string, IconRef>;
  events?: Record<string, { action: string }>;
}

/** A spec node that passed validation. Contains only declared, checked values. */
export interface ValidatedSpecNode {
  component: string;
  contract: ComponentContract;
  props: Record<string, unknown>;
  slots: Record<string, IconRef>;
  events: Record<string, { action: string }>;
}

/** What a spec may use. Anything else is rejected. */
export interface SpecRegistry {
  components: readonly ComponentContract[];
  hasIcon: (id: string) => boolean;
  hasAction: (name: string) => boolean;
  /** Rejects specs with more nodes than this. Defaults to 100. */
  maxNodes?: number;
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
        message: `"${contract.name}" has no event "${name}".`,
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

function validateNode(
  input: unknown,
  path: string,
  registry: SpecRegistry,
  issues: Issue[],
): ValidatedSpecNode | undefined {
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

  const contract = registry.components.find(
    (candidate) => candidate.name === input.component || candidate.id === input.component,
  );
  if (!contract) {
    issues.push({
      code: "unknown_component",
      path: joinPath(path, "component"),
      message: `Unknown component. Available: ${registry.components.map((c) => `"${c.name}"`).join(", ")}.`,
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
        issues.push({
          code: "unknown_slot",
          path: joinPath(path, `slots.${key}`),
          message: `"${contract.name}" has no slot "${key}".`,
        });
      } else {
        merged[key] = entry;
      }
    }
  }

  const result = validateProps(contract, merged);
  for (const issue of result.issues) {
    const key = issue.path.split(".")[0] ?? "";
    const group = Object.hasOwn(declaredSlots, key) ? "slots" : "props";
    issues.push({ ...issue, path: issue.path ? joinPath(path, `${group}.${issue.path}`) : path });
  }

  const props: Record<string, unknown> = {};
  const slots: Record<string, IconRef> = {};
  if (result.ok) {
    for (const [key, value] of Object.entries(result.value)) {
      if (!Object.hasOwn(declaredSlots, key)) {
        props[key] = value;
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
  return { component: contract.name, contract, props, slots, events };
}

/**
 * Validates an untrusted spec, a node or an array of nodes, against a registry. Never throws, and
 * fails closed: unknown components, props, slots, events, icons and actions are all rejected.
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
  const validated: ValidatedSpecNode[] = [];
  nodes.forEach((node, index) => {
    const result = validateNode(node, Array.isArray(input) ? String(index) : "", registry, issues);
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
    slots[name] = {
      $ref: "#/$defs/iconRef",
      ...(def.description ? { description: def.description } : {}),
    };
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
      component: { const: contract.name },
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

/** A JSON Schema (draft 2020-12) for specs, suitable for structured output from a model. */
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
