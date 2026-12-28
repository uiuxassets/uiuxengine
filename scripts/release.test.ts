import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ENGINE_VERSION } from "@uiuxengine/components";
import { describe, expect, it } from "vitest";
import { repoRoot } from "./artifacts.ts";
import {
  type CiRun,
  changelogEntry,
  ciVerdict,
  newPackages,
  PUBLISHED,
  REQUIRED_CI_JOBS,
} from "./release.ts";

const SHA = "a".repeat(40);

function ciRun(overrides: Partial<CiRun> = {}): CiRun {
  return {
    id: 1,
    head_sha: SHA,
    head_branch: "main",
    event: "push",
    status: "completed",
    conclusion: "success",
    jobs: REQUIRED_CI_JOBS.map((name) => ({ name, status: "completed", conclusion: "success" })),
    ...overrides,
  };
}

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

  describe("the gate", () => {
    it("passes when a push run on main passed every required job on the tagged commit", () => {
      expect(ciVerdict(SHA, [ciRun({ id: 7 })])).toEqual({ state: "passed", run: 7 });
    });

    it("doesn't count a pull request's run, another branch or another commit", () => {
      for (const run of [
        ciRun({ event: "pull_request" }),
        ciRun({ head_branch: "release" }),
        ciRun({ head_sha: "b".repeat(40) }),
      ]) {
        expect(ciVerdict(SHA, [run]).state).toBe("failed");
      }
    });

    it("fails a run whose required job failed, was skipped or didn't run", () => {
      const passed = { status: "completed", conclusion: "success" };
      for (const jobs of [
        [
          { name: "check", status: "completed", conclusion: "failure" },
          { name: "visual", ...passed },
        ],
        [
          { name: "check", ...passed },
          { name: "visual", status: "completed", conclusion: "skipped" },
        ],
        [{ name: "check", ...passed }],
        [],
      ]) {
        const verdict = ciVerdict(SHA, [ciRun({ conclusion: "failure", jobs })]);
        expect(verdict.state).toBe("failed");
      }
    });

    it("waits while CI on main is still running, and passes on a later successful attempt", () => {
      const running = ciRun({ status: "in_progress", conclusion: null, jobs: [] });
      expect(ciVerdict(SHA, [running]).state).toBe("waiting");
      expect(ciVerdict(SHA, [running, ciRun({ id: 2 })])).toEqual({ state: "passed", run: 2 });
    });

    it("requires only jobs that ci.yml defines", () => {
      const ci = readFileSync(join(repoRoot, ".github/workflows/ci.yml"), "utf8");
      for (const name of REQUIRED_CI_JOBS) expect(ci).toMatch(new RegExp(`^ {2}${name}:$`, "m"));
    });

    it("runs in the publish workflow before anything is published", () => {
      const publish = readFileSync(join(repoRoot, ".github/workflows/publish.yml"), "utf8");
      const gate = publish.indexOf("pnpm release gate");
      expect(gate).toBeGreaterThan(-1);
      expect(gate).toBeLessThan(publish.indexOf("pnpm release publish"));
      expect(publish).toMatch(/actions: read/);
    });
  });

  it("verifies a release after its packages are published", () => {
    const publish = readFileSync(join(repoRoot, ".github/workflows/publish.yml"), "utf8");
    expect(publish).toMatch(/verify:\n\s+needs: publish\n/);
    expect(publish).toMatch(/pnpm release verify/);
  });

  it("finds the packages npm has never seen, which the workflow can't publish", () => {
    const latest = (name: string) => (name === "core" ? "0.7.0" : undefined);
    expect(newPackages(["core", "figma"], latest)).toEqual(["figma"]);
    expect(newPackages(["core"], latest)).toEqual([]);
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
