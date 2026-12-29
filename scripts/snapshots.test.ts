import { execFileSync } from "node:child_process";
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ITEM_FORMAT,
  type RegistryItem,
  readItem,
  readRegistryIndex,
  satisfies,
} from "@uiuxengine/cli";
import { ENGINE_VERSION } from "@uiuxengine/components";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { repoRoot } from "./artifacts.ts";
import {
  compareVersions,
  HASHES_FILE,
  readSnapshot,
  releasedVersions,
  snapshotFiles,
  snapshotProblems,
  unreleasedChanges,
  writeSnapshot,
} from "./snapshots.ts";

const versions = releasedVersions();
/**
 * The formats whose hash covers the same fields as the current one's, so hashes compare across
 * them. A format that hashes other fields starts a new list.
 */
const hashed: readonly number[] = [2, 3];
const generatedFolder = join(repoRoot, "registry/generated");

interface ReleasedItem {
  name: string;
  format: number | undefined;
  /** `engine` up to format 2, `engineRange` from format 3. */
  range: string | undefined;
  fields: Partial<Pick<RegistryItem, "version" | "license" | "access" | "hash">>;
}

/**
 * A snapshot's items as released, read without the CLI, which reads only the current format.
 * Item format 1 kept these fields in `meta`.
 */
function releasedItems(version: string): ReleasedItem[] {
  const snapshot = readSnapshot(version);
  const index = JSON.parse(snapshot.get("registry.json") ?? "{}") as { items?: { name: string }[] };
  return (index.items ?? []).map(({ name }) => {
    const item = JSON.parse(snapshot.get(`${name}.json`) ?? "{}") as Record<string, unknown> & {
      meta?: ReleasedItem["fields"] & { itemFormat?: number };
    };
    const format = item.meta?.itemFormat ?? (item.itemFormat as number | undefined);
    const fields = (item.meta ?? item) as ReleasedItem["fields"] & Record<string, unknown>;
    const range = fields[format !== undefined && format >= 3 ? "engineRange" : "engine"];
    return { name, format, range: range as string | undefined, fields };
  });
}

/** A file as the release tag recorded it, or undefined when the tag isn't in this checkout. */
function atTag(version: string, name: string): string | undefined {
  try {
    return execFileSync("git", ["show", `v${version}:registry/releases/${version}/${name}`], {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return undefined;
  }
}

function hasTag(version: string): boolean {
  try {
    execFileSync("git", ["rev-parse", "--verify", "--quiet", `refs/tags/v${version}`], {
      cwd: repoRoot,
      stdio: "ignore",
    });
    return true;
  } catch {
    return false;
  }
}

describe("writing a snapshot", () => {
  let releases: string;
  beforeEach(() => {
    releases = mkdtempSync(join(tmpdir(), "engine-releases-"));
  });
  afterEach(() => rmSync(releases, { recursive: true, force: true }));

  it("records hashes that catch edited, added and removed files", () => {
    writeSnapshot("9.9.9", releases);
    expect(releasedVersions(releases)).toEqual(["9.9.9"]);
    expect(snapshotProblems("9.9.9", releases)).toEqual([]);
    expect(unreleasedChanges("9.9.9", releases)).toEqual([]);

    const folder = join(releases, "9.9.9");
    appendFileSync(join(folder, "llms.txt"), "\n");
    writeFileSync(join(folder, "extra.json"), "{}");
    rmSync(join(folder, "agents.json"));
    expect(snapshotProblems("9.9.9", releases).sort()).toEqual([
      "agents.json is missing",
      "extra.json isn't in hashes.json",
      "llms.txt changed",
    ]);
  });

  it("never replaces a snapshot", () => {
    writeSnapshot("9.9.9", releases);
    expect(() => writeSnapshot("9.9.9", releases)).toThrow("exists already");
  });

  it("orders versions numerically", () => {
    for (const version of ["0.10.0", "0.2.0", "0.2.1"]) writeSnapshot(version, releases);
    expect(releasedVersions(releases)).toEqual(["0.2.0", "0.2.1", "0.10.0"]);
  });
});

describe("registry snapshots", () => {
  it("are versions at or below the Engine's", () => {
    for (const version of versions) {
      expect(compareVersions(version, ENGINE_VERSION)).toBeLessThanOrEqual(0);
    }
  });

  it("take the index, the items and the agent files and nothing else", () => {
    expect([...snapshotFiles().keys()].sort()).toEqual([
      "agents.json",
      "empty-state.json",
      "llms.txt",
      "registry.json",
    ]);
  });

  it.each(versions)("%s holds the index and the agent files", (version) => {
    const names = [...readSnapshot(version).keys()];
    expect(names).toEqual(
      expect.arrayContaining(["registry.json", "agents.json", "llms.txt", HASHES_FILE]),
    );
  });

  it.each(versions)("%s matches its hashes file", (version) => {
    expect(snapshotProblems(version)).toEqual([]);
  });

  it.each(versions)("%s is what its release tag recorded", (version) => {
    if (!hasTag(version)) {
      // CI fetches tags, so only the release being made may be untagged there.
      if (process.env.CI) expect(version).toBe(ENGINE_VERSION);
      return;
    }
    for (const [name, content] of readSnapshot(version)) {
      expect(content, `${version}/${name}`).toBe(atTag(version, name));
    }
  });

  it("include the release being made as the definitions make it now", () => {
    // Once tagged, the definitions move on and the tag holds the snapshot.
    if (!versions.includes(ENGINE_VERSION) || hasTag(ENGINE_VERSION)) return;
    expect(unreleasedChanges(ENGINE_VERSION)).toEqual([]);
  });

  it.each(versions)("%s has free MIT items that need that Engine", (version) => {
    const items = releasedItems(version);
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.fields, item.name).toMatchObject({ access: "free", license: "MIT" });
      expect(satisfies(version, item.range ?? "")).toBe(true);
    }
  });

  it("raise an item's version exactly when its content changes", async () => {
    const latest = versions.findLast((version) =>
      releasedItems(version).every(({ format }) => format !== undefined && hashed.includes(format)),
    );
    if (!latest) throw new Error(`No snapshot has items hashed as item format ${ITEM_FORMAT} is.`);
    const released = new Map(releasedItems(latest).map((item) => [item.name, item.fields]));
    const index = await readRegistryIndex(repoRoot, generatedFolder);
    for (const { name } of index.items) {
      const item = await readItem(join(generatedFolder, `${name}.json`));
      const before = released.get(name);
      if (!before?.version) continue;
      const order = compareVersions(item.version, before.version);
      if (item.hash === before.hash) expect(order, name).toBe(0);
      else expect(order, name).toBeGreaterThan(0);
    }
  });

  it.each(versions)("%s tells agents to install from the default registry", (version) => {
    const llms = readSnapshot(version).get("llms.txt") ?? "";
    expect(llms).not.toContain("--registry");
  });
});
