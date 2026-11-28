import { COMPONENT_ID_PATTERN, ICON_ID_PATTERN } from "@uiuxengine/core";
import { isPlainPath } from "./paths.ts";
import { ITEM_FORMAT, itemHash, type RegistryIndex, type RegistryItem } from "./registry-item.ts";
import { satisfies } from "./semver.ts";

/** Item and block folder names. */
export const ITEM_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PACKAGE_PATTERN = /^(?:@[a-z0-9][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*$/;
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;
const HASH_PATTERN = /^[0-9a-f]{64}$/;
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === "string";
const isStringArray = (value: unknown, pattern: RegExp): boolean =>
  Array.isArray(value) && value.every((entry) => isString(entry) && pattern.test(entry));

function isRange(value: unknown): boolean {
  if (!isString(value)) return false;
  try {
    satisfies("0.0.0", value);
    return true;
  } catch {
    return false;
  }
}

/** What is wrong with an item, or with an index entry when `content` is false. */
function itemProblems(value: unknown, content: boolean): string[] {
  if (!isObject(value)) return ["it isn't an object"];
  const problems: string[] = [];
  const meta = isObject(value.meta) ? value.meta : undefined;
  if (meta?.itemFormat !== ITEM_FORMAT) {
    return [`itemFormat ${String(meta?.itemFormat)}, expected ${ITEM_FORMAT}`];
  }
  const name = value.name;
  if (!isString(name) || !ITEM_NAME_PATTERN.test(name))
    problems.push("name isn't a kebab-case name");
  if (value.type !== "registry:block") problems.push('type isn\'t "registry:block"');
  if (!isString(value.title) || !isString(value.description)) {
    problems.push("title and description must be strings");
  }
  if (!isStringArray(value.dependencies, PACKAGE_PATTERN)) {
    problems.push("dependencies must be npm package names");
  }
  if (!isStringArray(value.registryDependencies, ITEM_NAME_PATTERN)) {
    problems.push("registryDependencies must be item names");
  }
  const files: string[] = [];
  if (!Array.isArray(value.files) || value.files.length === 0) {
    problems.push("files must be a non-empty list");
  } else {
    for (const [index, file] of value.files.entries()) {
      const prefix = `blocks/${String(name)}/`;
      if (
        !isObject(file) ||
        !isString(file.path) ||
        !file.path.startsWith(prefix) ||
        !isPlainPath(file.path) ||
        file.type !== "registry:file" ||
        !isString(file.target) ||
        !isPlainPath(file.target) ||
        (content && !isString(file.content))
      ) {
        problems.push(
          `files.${index} must have a plain path under ${prefix}, a plain target${content ? " and string content" : ""}`,
        );
      } else {
        files.push(file.path.slice(prefix.length));
      }
    }
    if (new Set(files).size !== files.length) problems.push("files has duplicate paths");
  }
  if (!isString(meta.id) || !COMPONENT_ID_PATTERN.test(meta.id))
    problems.push("meta.id isn't a full id");
  if (!isString(meta.version) || !VERSION_PATTERN.test(meta.version)) {
    problems.push("meta.version isn't a version");
  }
  if (!isString(meta.hash) || !HASH_PATTERN.test(meta.hash))
    problems.push("meta.hash isn't a SHA-256");
  if (!isRange(meta.engine)) problems.push("meta.engine isn't a version range");
  if (!isStringArray(meta.icons, ICON_ID_PATTERN)) problems.push("meta.icons must be icon ids");
  for (const field of ["contract", "design"] as const) {
    if (!isString(meta[field]) || !files.includes(meta[field])) {
      problems.push(`meta.${field} must name one of the item's files`);
    }
  }
  if (!isString(meta.license)) problems.push("meta.license must be a string");
  if (meta.access !== "free" && meta.access !== "pro")
    problems.push('meta.access must be "free" or "pro"');
  if (
    content &&
    problems.length === 0 &&
    itemHash(value as unknown as RegistryItem) !== meta.hash
  ) {
    problems.push("meta.hash doesn't match the item's content");
  }
  return problems;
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
  const problems = value.items.flatMap((item, index) =>
    itemProblems(item, false).map((problem) => `items.${index}: ${problem}`),
  );
  if (problems.length > 0) fail(location, "a registry index", problems);
  return value as unknown as RegistryIndex;
}
