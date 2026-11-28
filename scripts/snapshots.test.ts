import { execFileSync } from "node:child_process";
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readItem, readRegistryIndex, satisfies } from "@uiuxengine/cli";
import { ENGINE_VERSION } from "@uiuxengine/components";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { repoRoot } from "./artifacts.ts";
import {
  compareVersions,
  HASHES_FILE,
  readSnapshot,
  releasedVersions,
  releasesFolder,
  snapshotFiles,
  snapshotProblems,
  unreleasedChanges,
  writeSnapshot,
} from "./snapshots.ts";

const versions = releasedVersions();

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

  it.each(versions)("%s has free MIT items that need that Engine", async (version) => {
    const folder = join(releasesFolder, version);
    const index = await readRegistryIndex(repoRoot, folder);
    expect(index.items.length).toBeGreaterThan(0);
    for (const { name } of index.items) {
      const item = await readItem(join(folder, `${name}.json`));
      expect(item.meta).toMatchObject({ access: "free", license: "MIT" });
      expect(satisfies(version, item.meta.engine)).toBe(true);
    }
  });

  it.each(versions)("%s tells agents to install from the default registry", (version) => {
    const llms = readSnapshot(version).get("llms.txt") ?? "";
    expect(llms).not.toContain("--registry");
  });
});
