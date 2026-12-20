import { readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { COMPONENT_ID_PATTERN } from "@uiuxengine/core";
import { AGENT_INDEX_VERSION, type AgentIndex } from "./agents.ts";
import { checkIndex, checkItem, ITEM_NAME_PATTERN } from "./item-check.ts";
import type { RegistryIndex, RegistryItem } from "./registry-item.ts";

const isUrl = (location: string) => /^https?:\/\//.test(location);

/** Registries answer within this time. */
const TIMEOUT_MS = 30_000;
/** The largest item or index the CLI reads. */
const MAX_BYTES = 5_000_000;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** The Engine's hosted registry. `/r/` serves the latest release. */
export const ENGINE_REGISTRY = "https://uiuxengine.com/r";

/**
 * The registry snapshot an Engine release made (ADR 0020). It never changes, so a project reads
 * the items made for the Engine it has installed.
 */
export function releaseRegistry(version: string): string {
  return `${ENGINE_REGISTRY}/v/${version}`;
}

/** Remote registries use HTTPS, except on this machine. */
function checkUrl(location: string): void {
  const url = new URL(location);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname))) {
    throw new Error(`${location} isn't HTTPS. Registries on other machines must use HTTPS.`);
  }
}

/**
 * Where an item is: `ref` itself when it is a URL or a `.json` path, or else `<registry>/<ref>.json`.
 * Relative paths are relative to the project.
 */
export function itemLocation(root: string, ref: string, registry: string | undefined): string {
  if (isUrl(ref) || ref.endsWith(".json")) return isUrl(ref) ? ref : resolve(root, ref);
  if (!ITEM_NAME_PATTERN.test(ref)) {
    throw new Error(`"${ref}" isn't an item name, a URL or a path to a .json file.`);
  }
  if (!registry) {
    throw new Error(
      `Where is "${ref}"? Pass --registry with a folder or URL, or set registry in uiuxengine.config.ts.`,
    );
  }
  if (isUrl(registry)) return `${registry.replace(/\/$/, "")}/${ref}.json`;
  return join(resolve(root, registry), `${ref}.json`);
}

/** How the lockfile records a location: URLs as they are, paths relative to the project. */
export function sourceOf(root: string, location: string): string {
  if (isUrl(location) || !isAbsolute(location)) return location;
  return relative(root, location).split(sep).join("/");
}

async function readText(location: string): Promise<string> {
  if (!isUrl(location)) return readFileSync(location, "utf8");
  checkUrl(location);
  let response: Response;
  try {
    response = await fetch(location, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error) {
    const reason = error instanceof Error && error.name === "TimeoutError" ? "timed out" : "failed";
    throw new Error(`Reading ${location} ${reason}.`);
  }
  if (response.url) checkUrl(response.url);
  if (!response.ok) throw new Error(`${location} answered ${response.status}.`);
  if (Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) {
    throw new Error(`${location} is larger than ${MAX_BYTES} bytes.`);
  }
  const text = await response.text();
  if (text.length > MAX_BYTES) throw new Error(`${location} is larger than ${MAX_BYTES} bytes.`);
  return text;
}

async function readJson(location: string): Promise<unknown> {
  const text = await readText(location);
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${location} isn't valid JSON.`);
  }
}

/** Reads a registry's `registry.json` from its folder, relative to the project, or URL. */
export async function readRegistryIndex(root: string, registry: string): Promise<RegistryIndex> {
  const location = isUrl(registry)
    ? `${registry.replace(/\/$/, "")}/registry.json`
    : join(resolve(root, registry), "registry.json");
  return checkIndex(await readJson(location), location);
}

/**
 * Reads the agent index a registry publishes next to its items, or undefined when it publishes
 * none. Definitions with ids that aren't full ids are dropped.
 */
export async function readRegistryAgents(
  root: string,
  registry: string,
): Promise<AgentIndex | undefined> {
  const location = isUrl(registry)
    ? `${registry.replace(/\/$/, "")}/agents.json`
    : join(resolve(root, registry), "agents.json");
  let value: unknown;
  try {
    value = await readJson(location);
  } catch {
    return undefined;
  }
  const index = value as Partial<AgentIndex> | null;
  if (index?.agentIndexVersion !== AGENT_INDEX_VERSION || !Array.isArray(index.definitions)) {
    return undefined;
  }
  return {
    ...(index as AgentIndex),
    definitions: index.definitions.filter(
      (definition) =>
        typeof definition?.id === "string" && COMPONENT_ID_PATTERN.test(definition.id),
    ),
  };
}

/** Reads an item from a path or an HTTP URL, and checks all of it before anything uses it. */
export async function readItem(location: string): Promise<RegistryItem> {
  return checkItem(await readJson(location), location);
}
