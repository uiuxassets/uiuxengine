import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { RegistryItem } from "@uiuxengine/cli";
import { blocks } from "@uiuxengine/registry";
import { describe, expect, it } from "vitest";
import { repoRoot } from "./artifacts.ts";

const tracked = execFileSync("git", ["ls-files"], { cwd: repoRoot, encoding: "utf8" })
  .split("\n")
  .filter(Boolean);

describe("the public repository", () => {
  it("tracks no secrets, keys or Figma library keys", () => {
    const secret = /(^|\/)(\.env[^/]*|\.npmrc|icon-keys[^/]*\.json|[^/]*\.(pem|key|p12))$/;
    expect(tracked.filter((path) => secret.test(path))).toEqual([]);
  });

  it("publishes only free, MIT registry items", () => {
    const items = tracked.filter((path) =>
      /^registry\/(generated|releases\/[^/]+)\/(?!registry|agents|hashes)[^/]+\.json$/.test(path),
    );
    expect(items.length).toBeGreaterThan(0);
    for (const path of items) {
      const item = JSON.parse(readFileSync(join(repoRoot, path), "utf8")) as RegistryItem;
      if (!item.meta) continue;
      expect(item.meta, path).toMatchObject({ access: "free", license: "MIT" });
    }
  });

  it("has no Pro blocks", () => {
    for (const block of blocks) {
      expect(block, block.folder).toMatchObject({ access: "free", license: "MIT" });
    }
  });
});
