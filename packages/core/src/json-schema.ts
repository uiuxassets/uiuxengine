import type { ComponentContract, PropDef } from "./contract.ts";
import { ICON_ID_PATTERN } from "./icon.ts";

export type JsonSchema = { [key: string]: unknown };

export const iconRefSchema: JsonSchema = {
  type: "object",
  description: "A reference to an icon in the host's approved catalog.",
  properties: {
    type: { const: "icon" },
    id: { type: "string", pattern: ICON_ID_PATTERN.source },
    style: { type: "string", pattern: ICON_ID_PATTERN.source },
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
        type: "string",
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
  }
}

function withDefault(value: unknown): JsonSchema {
  return value === undefined ? {} : { default: value };
}

/** A JSON Schema (draft 2020-12) for a component's props and slots. */
export function toJSONSchema(contract: ComponentContract): JsonSchema {
  const properties: Record<string, JsonSchema> = {};
  const required: string[] = [];

  for (const [name, def] of Object.entries(contract.props)) {
    properties[name] = propSchema(def);
    if (def.required) required.push(name);
  }
  for (const [name, def] of Object.entries(contract.slots ?? {})) {
    const description = def.description ? { description: def.description } : {};
    if (def.kind === "content") {
      const item: JsonSchema = {
        type: "object",
        properties: { component: { enum: [...def.accepts] }, props: { type: "object" } },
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

  const constraints = (contract.constraints ?? []).map((constraint) => ({
    anyOf: constraint.props.map((name) => ({ required: [name] })),
  }));

  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: `urn:uiuxengine:component:${contract.id}@${contract.version}`,
    title: contract.name,
    ...(contract.description ? { description: contract.description } : {}),
    type: "object",
    properties,
    ...(required.length > 0 ? { required } : {}),
    additionalProperties: false,
    ...(constraints.length > 0 ? { allOf: constraints } : {}),
    $defs: { iconRef: iconRefSchema },
  };
}
