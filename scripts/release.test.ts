import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ENGINE_VERSION } from "@uiuxengine/components";
import { describe, expect, it } from "vitest";
import { repoRoot } from "./artifacts.ts";
import { changelogEntry, PUBLISHED } from "./release.ts";

describe("release", () => {
  it("reads a version's changelog entry and nothing past it", () => {
    const changelog =
      "# Changelog\n\n## 0.2.0 (2027-01-04)\n\n- Two\n\n## 0.1.0\n\n- One\n\n## 0.0.9\n";
    expect(changelogEntry(changelog, "0.2.0")).toBe("- Two");
    expect(changelogEntry(changelog, "0.1.0")).toBe("- One");
    expect(changelogEntry(changelog, "0.0.9")).toBeUndefined();
    expect(changelogEntry(changelog, "0.1.1")).toBeUndefined();
  });

  it("has a changelog entry for the current version", () => {
    const changelog = readFileSync(join(repoRoot, "CHANGELOG.md"), "utf8");
    expect(changelogEntry(changelog, ENGINE_VERSION)).toBeTruthy();
  });

  it("publishes every package after the packages it depends on", () => {
    for (const [index, name] of PUBLISHED.entries()) {
      const manifest = JSON.parse(
        readFileSync(join(repoRoot, "packages", name, "package.json"), "utf8"),
      ) as { dependencies?: Record<string, string>; peerDependencies?: Record<string, string> };
      const engine = Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies })
        .filter((dependency) => dependency.startsWith("@uiuxengine/"))
        .map((dependency) => dependency.slice("@uiuxengine/".length));
      for (const dependency of engine) {
        expect(PUBLISHED.indexOf(dependency as (typeof PUBLISHED)[number])).toBeLessThan(index);
      }
    }
  });
});
