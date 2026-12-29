import { TOKEN_OVERRIDES_SCHEMA_URL, TOKEN_OVERRIDES_VERSION } from "./overrides.ts";

const segment = { pattern: "^[a-z0-9][a-z0-9-]*$" };

/**
 * The JSON Schema of the token override file (ADR 0039), published at its `$id`. It checks the
 * shape. `checkTokenOverrides` also checks paths, references, types and the density minimum
 * against the installed Engine.
 */
export const tokenOverridesSchema = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: TOKEN_OVERRIDES_SCHEMA_URL,
  title: "UI/UX Engine token overrides",
  description:
    "A project's primitives, and the Engine color, theme and density tokens it points at them, per mode.",
  type: "object",
  required: ["tokenOverridesVersion", "engineVersion", "namespace"],
  additionalProperties: false,
  properties: {
    $schema: { type: "string", description: "This schema." },
    tokenOverridesVersion: {
      const: TOKEN_OVERRIDES_VERSION,
      description: "The version of this file's format.",
    },
    engineVersion: {
      type: "string",
      pattern: "^\\d+\\.\\d+\\.\\d+(-[0-9A-Za-z.-]+)?$",
      description: "The Engine version the file was written for.",
    },
    namespace: {
      type: "string",
      pattern: "^[a-z][a-z0-9]*$",
      description: "The project's namespace. Every project primitive's path starts with it.",
    },
    primitives: {
      type: "object",
      description: "One group, named after the namespace, of colors, dimensions and durations.",
      maxProperties: 1,
      additionalProperties: { $ref: "#/$defs/primitiveGroup" },
    },
    overrides: {
      type: "object",
      description: "Collection, then mode, then a DTCG group of aliases to primitives.",
      additionalProperties: false,
      properties: {
        "color-mode": { $ref: "#/$defs/modes" },
        theme: { $ref: "#/$defs/modes" },
        density: { $ref: "#/$defs/modes" },
      },
    },
  },
  $defs: {
    primitiveGroup: {
      type: "object",
      propertyNames: segment,
      minProperties: 1,
      additionalProperties: {
        anyOf: [{ $ref: "#/$defs/primitive" }, { $ref: "#/$defs/primitiveGroup" }],
      },
    },
    primitive: {
      anyOf: [
        {
          type: "object",
          required: ["$type", "$value"],
          additionalProperties: false,
          properties: {
            $type: { const: "color" },
            $value: { $ref: "#/$defs/color" },
            $description: { type: "string" },
            $extensions: { $ref: "#/$defs/extensions" },
          },
        },
        {
          type: "object",
          required: ["$type", "$value"],
          additionalProperties: false,
          properties: {
            $type: { const: "dimension" },
            $value: { $ref: "#/$defs/dimension" },
            $description: { type: "string" },
            $extensions: { $ref: "#/$defs/extensions" },
          },
        },
        {
          type: "object",
          required: ["$type", "$value"],
          additionalProperties: false,
          properties: {
            $type: { const: "duration" },
            $value: { $ref: "#/$defs/duration" },
            $description: { type: "string" },
            $extensions: { $ref: "#/$defs/extensions" },
          },
        },
      ],
    },
    color: {
      type: "object",
      required: ["colorSpace", "components", "alpha", "hex"],
      additionalProperties: false,
      properties: {
        colorSpace: { const: "srgb" },
        components: {
          type: "array",
          items: { type: "number", minimum: 0, maximum: 1 },
          minItems: 3,
          maxItems: 3,
        },
        alpha: { type: "number", minimum: 0, maximum: 1 },
        hex: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" },
      },
    },
    dimension: {
      type: "object",
      required: ["value", "unit"],
      additionalProperties: false,
      properties: {
        value: { type: "number", minimum: 0 },
        unit: { const: "px" },
      },
    },
    duration: {
      type: "object",
      required: ["value", "unit"],
      additionalProperties: false,
      properties: {
        value: { type: "number", minimum: 0 },
        unit: { const: "ms" },
      },
    },
    extensions: {
      type: "object",
      additionalProperties: false,
      properties: {
        uiuxengine: {
          type: "object",
          required: ["key"],
          additionalProperties: false,
          properties: {
            key: { type: "string", minLength: 1, description: "The path the token had." },
          },
        },
      },
    },
    modes: {
      type: "object",
      additionalProperties: { $ref: "#/$defs/overrideGroup" },
    },
    overrideGroup: {
      type: "object",
      propertyNames: segment,
      additionalProperties: {
        anyOf: [{ $ref: "#/$defs/override" }, { $ref: "#/$defs/overrideGroup" }],
      },
    },
    override: {
      type: "object",
      required: ["$type", "$value"],
      additionalProperties: false,
      properties: {
        $type: { type: "string" },
        $value: {
          type: "string",
          pattern: "^\\{[^{}]+\\}$",
          description: "An alias of a primitive.",
        },
      },
    },
  },
} as const;
