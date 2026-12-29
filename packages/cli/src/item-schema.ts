import { COMPONENT_ID_PATTERN, ICON_ID_PATTERN, type JsonSchema } from "@uiuxengine/core";
import {
  HASH_PATTERN,
  ITEM_FIELDS,
  ITEM_NAME_PATTERN,
  PACKAGE_PATTERN,
  VERSION_PATTERN,
} from "./item-check.ts";
import { MAX_PATH_LENGTH, PLAIN_PATH_PATTERN } from "./paths.ts";
import { INDEX_SCHEMA_URL, ITEM_FORMAT, ITEM_SCHEMA_URL } from "./registry-item.ts";

/*
 * The published JSON Schemas of the item format (ADR 0022). They check structure: fields, types,
 * values and patterns. The CLI also checks what a schema can't: the hash, that `definition` names
 * shipped files, distinct destinations and that `engineRange` parses as a range.
 */

const DIALECT = "https://json-schema.org/draft/2020-12/schema";

const plainPath = (description: string): JsonSchema => ({
  type: "string",
  pattern: PLAIN_PATH_PATTERN.source,
  maxLength: MAX_PATH_LENGTH,
  description,
});

const matching = (pattern: RegExp, description: string): JsonSchema => ({
  type: "string",
  pattern: pattern.source,
  description,
});

const distinct = (pattern: RegExp, description: string): JsonSchema => ({
  type: "array",
  uniqueItems: true,
  items: { type: "string", pattern: pattern.source },
  description,
});

function itemProperties(files: JsonSchema): Record<string, JsonSchema> {
  return {
    $schema: {
      const: ITEM_SCHEMA_URL,
      description: "This schema. Optional: itemFormat identifies the format.",
    },
    itemFormat: {
      const: ITEM_FORMAT,
      description:
        "The format of this file. It goes up when a reader of the previous format would misread the new one.",
    },
    kind: { enum: ["block"], description: "What the item installs." },
    name: matching(ITEM_NAME_PATTERN, "The item's folder name, kebab-case."),
    id: matching(COMPONENT_ID_PATTERN, "The definition's full id: namespace.name."),
    version: matching(
      VERSION_PATTERN,
      "The item's version, its contract's. It goes up when the content, and so the hash, changes.",
    ),
    title: { type: "string", description: "A human-readable name." },
    description: { type: "string", description: "What the item is for." },
    engineRange: {
      type: "string",
      minLength: 1,
      description:
        "The Engine versions the content was made and checked for: ^x.y.z, or comparators (>=, >, <=, <, =) separated by spaces. Declare only versions the item has been run with.",
    },
    license: { type: "string", minLength: 1, description: "The license the files are under." },
    access: {
      enum: ["free", "pro"],
      description: "Who may download the item. Metadata for registries; not part of the hash.",
    },
    hash: matching(
      HASH_PATTERN,
      "SHA-256 of the installable content, as lowercase hex. See the registry format guide for what it covers.",
    ),
    dependencies: distinct(PACKAGE_PATTERN, "npm packages the files import."),
    requires: distinct(ITEM_NAME_PATTERN, "Other items, by name, to install first."),
    icons: distinct(ICON_ID_PATTERN, "UI/UX Icons ids the design uses."),
    definition: {
      type: "object",
      required: ["contract", "design"],
      additionalProperties: false,
      properties: {
        contract: plainPath("The file, among files, that exports the contract."),
        design: plainPath("The file, among files, that exports the design."),
      },
      description: "The files that export the item's definition.",
    },
    files,
  };
}

/** The JSON Schema of a registry item, served at `ITEM_SCHEMA_URL`. */
export const registryItemSchema: JsonSchema = {
  $schema: DIALECT,
  $id: ITEM_SCHEMA_URL,
  title: `UI/UX Engine registry item, format ${ITEM_FORMAT}`,
  description:
    "One installable item: its files with their content, and what a project and a registry need to know about it.",
  type: "object",
  required: ITEM_FIELDS,
  additionalProperties: false,
  properties: itemProperties({
    type: "array",
    minItems: 1,
    items: { $ref: "#/$defs/file" },
    description:
      "The files the CLI copies into the item's folder in the project's blocks folder. No two may share a path, compared without case.",
  }),
  $defs: {
    file: {
      type: "object",
      required: ["path", "content"],
      additionalProperties: false,
      properties: {
        path: plainPath("Relative to the item's folder, with / separators."),
        content: { type: "string", description: "The file's text, as written to disk." },
      },
    },
  },
};

/** The JSON Schema of a registry index, `registry.json`, served at `INDEX_SCHEMA_URL`. */
export const registryIndexSchema: JsonSchema = {
  $schema: DIALECT,
  $id: INDEX_SCHEMA_URL,
  title: `UI/UX Engine registry index, format ${ITEM_FORMAT}`,
  description: "Every item of a registry, without file contents.",
  type: "object",
  required: ["name", "items"],
  additionalProperties: false,
  properties: {
    $schema: {
      const: INDEX_SCHEMA_URL,
      description: "This schema. Optional: each entry's itemFormat identifies the format.",
    },
    name: { type: "string", description: "The registry's name." },
    homepage: { type: "string", description: "Where people learn about the registry." },
    items: {
      type: "array",
      items: { $ref: "#/$defs/entry" },
      description: "Each item as in its own file, without $schema and file contents.",
    },
  },
  $defs: {
    entry: {
      type: "object",
      required: ITEM_FIELDS,
      additionalProperties: false,
      properties: {
        ...itemProperties({
          type: "array",
          minItems: 1,
          items: { $ref: "#/$defs/entryFile" },
          description: "The item's files, without content.",
        }),
        $schema: { const: ITEM_SCHEMA_URL, description: "Entries usually leave it out." },
      },
    },
    entryFile: {
      type: "object",
      required: ["path"],
      additionalProperties: false,
      properties: { path: plainPath("Relative to the item's folder, with / separators.") },
    },
  },
};
