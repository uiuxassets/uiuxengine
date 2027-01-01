import { ownerProps } from "./composition.ts";
import type {
  ComponentContract,
  PayloadDef,
  PayloadFieldDef,
  PropDef,
  RequireOneOfConstraint,
  RequiresConstraint,
  StateDef,
} from "./contract.ts";
import { ICON_ID_PATTERN } from "./icon.ts";
import { SHARED_NAME } from "./spec-shared.ts";

export type JsonSchema = { [key: string]: unknown };

export const iconRefSchema: JsonSchema = {
  type: "object",
  description: "A reference to an icon in the host's approved catalog.",
  properties: {
    type: { const: "icon" },
    id: { type: "string", pattern: ICON_ID_PATTERN.source },
    variant: { type: "string", pattern: ICON_ID_PATTERN.source },
    weight: { type: "string", pattern: ICON_ID_PATTERN.source },
  },
  required: ["type", "id"],
  additionalProperties: false,
};

export function propSchema(def: PropDef): JsonSchema {
  const base: JsonSchema = def.description ? { description: def.description } : {};
  switch (def.kind) {
    case "enum":
      return { ...base, type: "string", enum: [...def.values], ...withDefault(def.default) };
    case "boolean":
      return { ...base, type: "boolean", ...withDefault(def.default) };
    case "text":
      return {
        ...base,
        type: def.nullable ? ["string", "null"] : "string",
        ...(def.maxLength === undefined ? {} : { maxLength: def.maxLength }),
        ...withDefault(def.default),
      };
    case "number":
      return {
        ...base,
        type: def.integer ? "integer" : "number",
        ...(def.min === undefined ? {} : { minimum: def.min }),
        ...(def.max === undefined ? {} : { maximum: def.max }),
        ...withDefault(def.default),
      };
    case "destination":
      return { ...base, type: "string", minLength: 1 };
  }
}

function withDefault(value: unknown): JsonSchema {
  return value === undefined ? {} : { default: value };
}

function fieldSchema(def: PayloadFieldDef): JsonSchema {
  if (def.kind !== "list") return propSchema(def);
  return {
    ...(def.description ? { description: def.description } : {}),
    type: "array",
    items: { type: "string" },
  };
}

/** A JSON Schema for a payload, or for its absence when there's no definition. */
export function payloadSchema(def: PayloadDef | undefined): JsonSchema {
  if (def === undefined) return { not: {} };
  const properties: Record<string, JsonSchema> = {};
  const required: string[] = [];
  for (const [name, field] of Object.entries(def)) {
    properties[name] = fieldSchema(field);
    if (field.required !== false) required.push(name);
  }
  return {
    type: "object",
    properties,
    ...(required.length > 0 ? { required } : {}),
    additionalProperties: false,
  };
}

export function stateValueSchema(def: StateDef): JsonSchema {
  const description = def.description ? { description: def.description } : {};
  switch (def.kind) {
    case "boolean":
      return { ...description, type: "boolean" };
    case "text":
      return { ...description, type: ["string", "null"] };
    case "list":
      return { ...description, type: "array", items: { type: "string" } };
    case "number":
      return { ...description, type: "number" };
  }
}

/** A JSON Schema for a reference to shared state (ADR 0063). */
export const sharedRefSchema: JsonSchema = {
  type: "object",
  properties: { shared: { type: "string", pattern: SHARED_NAME.source } },
  required: ["shared"],
  additionalProperties: false,
};

/**
 * A JSON Schema for a contract's controllable state, as a spec sets it: a first value, or the name
 * of the shared state it follows.
 */
export function stateSchema(contract: ComponentContract): JsonSchema {
  const properties: Record<string, JsonSchema> = {};
  for (const [name, def] of Object.entries(contract.state ?? {})) {
    if (def.event === undefined) continue;
    const { description, ...value } = stateValueSchema(def);
    properties[name] = {
      ...(description ? { description } : {}),
      anyOf: [value, sharedRefSchema],
    };
  }
  return { type: "object", properties, additionalProperties: false };
}

/** The constraints that say at least one of some props is present. */
export function requireOneOfConstraints(contract: ComponentContract): RequireOneOfConstraint[] {
  return (contract.constraints ?? []).filter(
    (constraint): constraint is RequireOneOfConstraint => constraint.kind === "requireOneOf",
  );
}

/** The constraints that say one prop needs another. */
export function requiresConstraints(contract: ComponentContract): RequiresConstraint[] {
  return (contract.constraints ?? []).filter(
    (constraint): constraint is RequiresConstraint => constraint.kind === "requires",
  );
}

/**
 * A JSON Schema (draft 2020-12) for a component's props and slots. It can't tell a blank string
 * from a filled one, so `validateProps` checks that what a constraint needs isn't blank.
 */
export function toJSONSchema(contract: ComponentContract): JsonSchema {
  const properties: Record<string, JsonSchema> = {};
  const required: string[] = [];

  const owned = ownerProps(contract);
  for (const [name, def] of Object.entries(contract.props)) {
    if (owned.includes(name)) continue;
    properties[name] = propSchema(def);
    if (def.required) required.push(name);
  }
  for (const [name, def] of Object.entries(contract.slots ?? {})) {
    const description = def.description ? { description: def.description } : {};
    if (def.kind === "content") {
      const item: JsonSchema = {
        type: "object",
        properties: {
          component: def.accepts === "any" ? { type: "string" } : { enum: [...def.accepts] },
          props: { type: "object" },
        },
        required: ["component"],
        additionalProperties: false,
      };
      properties[name] = def.multiple
        ? { ...description, type: "array", items: item, ...(def.required ? { minItems: 1 } : {}) }
        : { ...description, ...item };
    } else {
      properties[name] = { $ref: "#/$defs/iconRef", ...description };
    }
    if (def.required) required.push(name);
  }

  const constraints = requireOneOfConstraints(contract).map((constraint) => ({
    anyOf: constraint.props.map((name) => ({ required: [name] })),
  }));

  const dependent: Record<string, string[]> = {};
  for (const { prop, requires } of requiresConstraints(contract)) {
    dependent[prop] = [...(dependent[prop] ?? []), requires];
  }

  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: `urn:uiuxengine:component:${contract.id}@${contract.version}`,
    title: contract.name,
    ...(contract.description ? { description: contract.description } : {}),
    type: "object",
    properties,
    ...(required.length > 0 ? { required } : {}),
    additionalProperties: false,
    ...(Object.keys(dependent).length > 0 ? { dependentRequired: dependent } : {}),
    ...(constraints.length > 0 ? { allOf: constraints } : {}),
    $defs: { iconRef: iconRefSchema },
  };
}
