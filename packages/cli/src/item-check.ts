import { COMPONENT_ID_PATTERN, ICON_ID_PATTERN } from "@uiuxengine/core";
import { isPlainPath } from "./paths.ts";
import {
  INDEX_SCHEMA_URL,
  ITEM_FORMAT,
  ITEM_SCHEMA_URL,
  itemHash,
  type RegistryIndex,
  type RegistryItem,
} from "./registry-item.ts";
import { satisfies } from "./semver.ts";

/** Item and block folder names. */
export const ITEM_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** A registry's own files, beside its items: the index, the agent index and how to sign in. */
const RESERVED_NAMES = new Set(["registry", "agents", "auth"]);
export const PACKAGE_PATTERN = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/;
export const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;
export const HASH_PATTERN = /^[0-9a-f]{64}$/;
/** An item's fields, all required. `$schema` is optional, and any other field is refused (ADR 0022). */
export const ITEM_FIELDS = [
  "itemFormat",
  "kind",
  "name",
  "id",
  "version",
  "title",
  "description",
  "engineRange",
  "license",
  "access",
  "hash",
  "dependencies",
  "requires",
  "icons",
  "definition",
  "files",
];
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === "string";
const isFilled = (value: unknown): value is string => isString(value) && value !== "";

function isUniqueList(value: unknown, pattern: RegExp): boolean {
  return (
    Array.isArray(value) &&
    value.every((entry) => isString(entry) && pattern.test(entry)) &&
    new Set(value).size === value.length
  );
}

function isRange(value: string): boolean {
  try {
    satisfies("0.0.0", value);
    return true;
  } catch {
    return false;
  }
}

/** The fields a reader of this format doesn't know, each as a problem. */
function unknownFields(
  value: Record<string, unknown>,
  known: readonly string[],
  at = "",
): string[] {
  return Object.keys(value)
    .filter((key) => !known.includes(key))
    .map((key) => `${at}${key} isn't a field of item format ${ITEM_FORMAT}`);
}

/** The item's format, from `itemFormat`, or from `meta` where format 1 kept it. */
function formatOf(value: Record<string, unknown>): unknown {
  return value.itemFormat ?? (isObject(value.meta) ? value.meta.itemFormat : undefined);
}

/**
 * What the item's JSON Schema also checks: fields, types, values and patterns. `content` is false
 * for index entries, whose files have no content.
 */
function structuralProblems(value: Record<string, unknown>, content: boolean): string[] {
  const problems = unknownFields(value, ["$schema", ...ITEM_FIELDS]);
  if (value.$schema !== undefined && value.$schema !== ITEM_SCHEMA_URL) {
    problems.push(`$schema isn't ${ITEM_SCHEMA_URL}`);
  }
  if (value.kind !== "block") problems.push('kind isn\'t "block"');
  if (!isString(value.name) || !ITEM_NAME_PATTERN.test(value.name)) {
    problems.push("name isn't a kebab-case name");
  }
  if (!isString(value.id) || !COMPONENT_ID_PATTERN.test(value.id)) {
    problems.push("id isn't a full id");
  }
  if (!isString(value.version) || !VERSION_PATTERN.test(value.version)) {
    problems.push("version isn't a version");
  }
  if (!isString(value.title) || !isString(value.description)) {
    problems.push("title and description must be strings");
  }
  if (!isFilled(value.engineRange)) problems.push("engineRange must be a version range");
  if (!isFilled(value.license)) problems.push("license must be a string");
  if (value.access !== "free" && value.access !== "pro") {
    problems.push('access must be "free" or "pro"');
  }
  if (!isString(value.hash) || !HASH_PATTERN.test(value.hash))
    problems.push("hash isn't a SHA-256");
  if (!isUniqueList(value.dependencies, PACKAGE_PATTERN)) {
    problems.push("dependencies must be distinct npm package names");
  }
  if (!isUniqueList(value.requires, ITEM_NAME_PATTERN)) {
    problems.push("requires must be distinct item names");
  }
  if (!isUniqueList(value.icons, ICON_ID_PATTERN)) problems.push("icons must be distinct icon ids");
  const definition = value.definition;
  if (
    !isObject(definition) ||
    !isString(definition.contract) ||
    !isPlainPath(definition.contract) ||
    !isString(definition.design) ||
    !isPlainPath(definition.design)
  ) {
    problems.push("definition must name a contract and a design file by plain path");
  } else {
    problems.push(...unknownFields(definition, ["contract", "design"], "definition."));
  }
  if (!Array.isArray(value.files) || value.files.length === 0) {
    problems.push("files must be a non-empty list");
  } else {
    for (const [index, file] of value.files.entries()) {
      if (
        !isObject(file) ||
        !isString(file.path) ||
        !isPlainPath(file.path) ||
        (content && !isString(file.content))
      ) {
        problems.push(
          `files.${index} must have a plain relative path${content ? " and string content" : ""}`,
        );
      } else {
        const known = content ? ["path", "content"] : ["path"];
        problems.push(...unknownFields(file, known, `files.${index}.`));
      }
    }
  }
  return problems;
}

/** What only the CLI checks, on an item that is structurally valid. */
function semanticProblems(item: RegistryItem, content: boolean): string[] {
  const problems: string[] = [];
  if (RESERVED_NAMES.has(item.name)) {
    problems.push(`name "${item.name}" is taken by the registry's own ${item.name}.json`);
  }
  if (!isRange(item.engineRange)) {
    problems.push(`engineRange "${item.engineRange}" isn't a version range`);
  }
  const paths = item.files.map(({ path }) => path);
  const destinations = new Set(paths.map((path) => path.toLowerCase()));
  if (destinations.size !== paths.length) {
    problems.push("files has two paths with the same destination");
  }
  for (const field of ["contract", "design"] as const) {
    if (!paths.includes(item.definition[field])) {
      problems.push(`definition.${field} must name one of the item's files`);
    }
  }
  if (content && problems.length === 0 && itemHash(item) !== item.hash) {
    problems.push("hash doesn't match the item's content");
  }
  return problems;
}

/** What is wrong with an item, or with an index entry when `content` is false. */
function itemProblems(value: unknown, content: boolean): string[] {
  if (!isObject(value)) return ["it isn't an object"];
  const format = formatOf(value);
  if (format !== ITEM_FORMAT) {
    return [
      format === undefined
        ? `it has no itemFormat; this CLI reads item format ${ITEM_FORMAT}`
        : `it is in item format ${String(format)}; this CLI reads item format ${ITEM_FORMAT}`,
    ];
  }
  const structural = structuralProblems(value, content);
  if (structural.length > 0) return structural;
  return semanticProblems(value as unknown as RegistryItem, content);
}

function fail(location: string, what: string, problems: readonly string[]): never {
  throw new Error(`${location} isn't ${what} this CLI reads: ${problems.join("; ")}.`);
}

/** Checks an item read from a registry, which may be anyone's, before the CLI uses any of it. */
export function checkItem(value: unknown, location: string): RegistryItem {
  const problems = itemProblems(value, true);
  if (problems.length > 0) fail(location, "an Engine item", problems);
  return value as RegistryItem;
}

/** Checks a registry index, whose entries are items without file contents. */
export function checkIndex(value: unknown, location: string): RegistryIndex {
  if (!isObject(value) || !isString(value.name) || !Array.isArray(value.items)) {
    fail(location, "a registry index", ["it needs a name and a list of items"]);
  }
  const problems = unknownFields(value, ["$schema", "name", "homepage", "items"]);
  if (value.$schema !== undefined && value.$schema !== INDEX_SCHEMA_URL) {
    problems.push(`$schema isn't ${INDEX_SCHEMA_URL}`);
  }
  if (value.homepage !== undefined && !isString(value.homepage)) {
    problems.push("homepage must be a string");
  }
  problems.push(
    ...value.items.flatMap((item, index) =>
      itemProblems(item, false).map((problem) => `items.${index}: ${problem}`),
    ),
  );
  const names = value.items.map((item) => (isObject(item) ? item.name : undefined));
  if (problems.length === 0 && new Set(names).size !== names.length) {
    problems.push("two items have the same name");
  }
  if (problems.length > 0) fail(location, "a registry index", problems);
  return value as unknown as RegistryIndex;
}
