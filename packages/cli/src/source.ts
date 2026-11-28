import { readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { ITEM_FORMAT, type RegistryIndex, type RegistryItem } from "./registry-item.ts";

const isUrl = (location: string) => /^https?:\/\//.test(location);

/**
 * Where an item is: `ref` itself when it is a URL or a `.json` path, or else `<registry>/<ref>.json`.
 * Relative paths are relative to the project.
 */
export function itemLocation(root: string, ref: string, registry: string | undefined): string {
  if (isUrl(ref) || ref.endsWith(".json")) return isUrl(ref) ? ref : resolve(root, ref);
  if (!registry) {
    throw new Error(
      `Where is "${ref}"? Pass --registry with a folder or URL, or set registry in engine.config.ts.`,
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
  const response = await fetch(location);
  if (!response.ok) throw new Error(`${location} answered ${response.status}.`);
  return response.text();
}

/** Reads a registry's `registry.json` from its folder, relative to the project, or URL. */
export async function readRegistryIndex(root: string, registry: string): Promise<RegistryIndex> {
  const location = isUrl(registry)
    ? `${registry.replace(/\/$/, "")}/registry.json`
    : join(resolve(root, registry), "registry.json");
  const index = JSON.parse(await readText(location)) as Partial<RegistryIndex>;
  if (
    !Array.isArray(index.items) ||
    index.items.some((item) => item.meta?.itemFormat !== ITEM_FORMAT)
  ) {
    throw new Error(`${location} isn't a registry index of Engine items this CLI reads.`);
  }
  return index as RegistryIndex;
}

/** Reads and checks an item from a path or an HTTP URL. */
export async function readItem(location: string): Promise<RegistryItem> {
  const text = await readText(location);
  const item = JSON.parse(text) as Partial<RegistryItem>;
  if (item.meta?.itemFormat !== ITEM_FORMAT) {
    throw new Error(
      `${location} isn't an Engine item this CLI reads (itemFormat ${String(item.meta?.itemFormat)}, expected ${ITEM_FORMAT}).`,
    );
  }
  return item as RegistryItem;
}
