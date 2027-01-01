import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fileHash, generate, loadConfig, readItem, readLockfile } from "@uiuxengine/cli";
import { components } from "@uiuxengine/components";
import { describe, expect, it } from "vitest";
import { icons } from "./src/icons.ts";

const site = dirname(fileURLToPath(import.meta.url));

describe("the site as an Engine project", () => {
  const lock = readLockfile(site);
  const installed = Object.entries(lock.items);

  it("has its blocks installed by the CLI", () => {
    expect(installed.map(([id]) => id)).toEqual(["uiux.empty-state"]);
  });

  it.each(installed)("has %s as the registry publishes it, unedited", async (_id, locked) => {
    const item = await readItem(join(site, locked.source));
    expect(locked.hash).toBe(item.hash);
    for (const file of item.files) {
      const target = `src/blocks/${item.name}/${file.path}`;
      expect(locked.files[target]).toBe(fileHash(file.content));
      expect(fileHash(readFileSync(join(site, target), "utf8"))).toBe(locked.files[target]);
    }
  });

  it("has its generated files up to date", async () => {
    const { stale } = await generate(site, await loadConfig(site), { check: true });
    expect(stale).toEqual([]);
  });
});

describe("the site's icon catalog", () => {
  // The stage shows nothing for an icon the catalog lacks.
  it("has every icon the components' designs place", () => {
    const used = new Set<string>();
    const collect = (value: unknown): void => {
      if (typeof value !== "object" || value === null) return;
      const { type, id } = value as { type?: unknown; id?: unknown };
      if (type === "icon" && typeof id === "string") used.add(id);
      for (const child of Object.values(value)) collect(child);
    };
    collect(components.map(({ design }) => design));
    expect(used.size).toBeGreaterThan(0);
    expect([...used].filter((id) => !(id in icons))).toEqual([]);
  });
});
