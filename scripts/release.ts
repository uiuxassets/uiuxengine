/**
 * Makes and publishes releases (ADR 0019, docs/RELEASING.md).
 *
 *   pnpm release version <x.y.z>     sets the version, regenerates, writes the registry snapshot
 *   pnpm release gate                in the publish workflow: CI on main passed for the tagged commit
 *   pnpm release publish             publishes the tagged release; versions on npm are skipped
 *   pnpm release publish --dry-run   checks and packs everything, publishes nothing
 *   pnpm release publish --only <p>  publishes one package, for a new package's first version
 *   pnpm release verify [x.y.z]      after a release: npm and uiuxengine.com serve it, and it works
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { components } from "@uiuxengine/components";
import { identityEntries } from "@uiuxengine/core";
import { collections } from "@uiuxengine/tokens";
import { identityBaseline, repoRoot, staleArtifacts } from "./artifacts.ts";
import { packPackage, run, TARBALLS_VARIABLE } from "./pack.ts";
import {
  compareVersions,
  releasedVersions,
  snapshotProblems,
  unreleasedChanges,
  VERSION_PATTERN,
  writeSnapshot,
} from "./snapshots.ts";

/** The published packages, in the order they depend on each other. */
export const PUBLISHED = ["tokens", "core", "figma", "components", "react", "cli", "mcp"] as const;

/** The jobs of `ci.yml` that must have passed on the exact commit a release tag points at. */
export const REQUIRED_CI_JOBS = ["check", "visual"] as const;

/** Trusted publishing needs this npm or later. */
const NPM_FOR_OIDC = "11.5.1";

const manifestPath = (name: string) => join(repoRoot, "packages", name, "package.json");

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

/** Runs a command with its output on the terminal, so prompts such as npm's one-time password work. */
function step(command: string, args: string[], env: NodeJS.ProcessEnv = process.env): void {
  const result = spawnSync(command, args, { cwd: repoRoot, stdio: "inherit", env });
  if (result.status !== 0) fail(`${command} ${args.join(" ")} failed.`);
}

/** The one version all published packages share. */
function currentVersion(): string {
  const versions = new Set(
    PUBLISHED.map(
      (name) =>
        (JSON.parse(readFileSync(manifestPath(name), "utf8")) as { version: string }).version,
    ),
  );
  if (versions.size !== 1)
    fail(`The packages have different versions: ${[...versions].join(", ")}.`);
  return [...versions][0] as string;
}

/** The changelog's entry for a version: the text under `## <version>`. */
export function changelogEntry(changelog: string, version: string): string | undefined {
  const lines = changelog.split("\n");
  const start = lines.findIndex(
    (line) => line === `## ${version}` || line.startsWith(`## ${version} `),
  );
  if (start === -1) return undefined;
  const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
  const body = lines
    .slice(start + 1, end === -1 ? undefined : end)
    .join("\n")
    .trim();
  return body || undefined;
}

function checkChangelog(version: string): void {
  const changelog = readFileSync(join(repoRoot, "CHANGELOG.md"), "utf8");
  if (!changelogEntry(changelog, version)) fail(`CHANGELOG.md has no entry under "## ${version}".`);
}

function setVersion(version: string): void {
  if (!VERSION_PATTERN.test(version)) fail(`"${version}" isn't a major.minor.patch version.`);
  const released = releasedVersions();
  const latest = released.at(-1);
  if (released.includes(version)) fail(`${version} is released already.`);
  if (latest && compareVersions(version, latest) <= 0) fail(`${version} isn't after ${latest}.`);
  checkChangelog(version);

  for (const name of PUBLISHED) {
    const path = manifestPath(name);
    const text = readFileSync(path, "utf8");
    writeFileSync(path, text.replace(/"version": "[^"]*"/, `"version": "${version}"`));
  }
  step("pnpm", ["--silent", "generate"]);
  writeFileSync(
    identityBaseline,
    `${JSON.stringify(identityEntries({ collections, components }), null, 2)}\n`,
  );
  writeSnapshot(version);
  console.log(`Version ${version} is ready. Review the changes, then follow docs/RELEASING.md:
  commit on a branch, merge it once CI passes, wait for CI on main, then tag v${version}.`);
}

function git(...args: string[]): string {
  return run("git", args, repoRoot).trim();
}

/**
 * The version `npm view <spec> version` prints, empty when npm has the package but not the
 * version, or undefined when npm has no such package. Fails on anything else.
 */
function npmVersion(spec: string): string | undefined {
  const result = spawnSync("npm", ["view", spec, "version"], { cwd: repoRoot, encoding: "utf8" });
  if (result.status === 0) return result.stdout.trim();
  if (/E404|404 Not Found/.test(result.stderr)) return undefined;
  fail(`npm view ${spec} failed:\n${result.stderr}`);
}

/** Whether npm has the version already. */
function onNpm(name: string, version: string): boolean {
  return npmVersion(`${name}@${version}`) === version;
}

/**
 * The packages to publish that npm has never seen. Trusted publishing can't create a package,
 * so the workflow refuses to start while there are any, rather than stopping halfway.
 */
export function newPackages(
  pending: readonly string[],
  latest: (name: string) => string | undefined,
): string[] {
  return pending.filter((name) => latest(name) === undefined);
}

function publish(dryRun: boolean, only: string | undefined): void {
  const version = currentVersion();
  if (only !== undefined && !(PUBLISHED as readonly string[]).includes(only)) {
    fail(`"${only}" isn't one of the published packages: ${PUBLISHED.join(", ")}.`);
  }
  if (git("status", "--porcelain"))
    fail("The working tree has changes. Publish from the tagged commit.");
  const tags = git("tag", "--points-at", "HEAD").split("\n");
  if (!tags.includes(`v${version}`)) {
    fail(`HEAD isn't tagged v${version}. Run git tag v${version} on the release commit.`);
  }
  checkChangelog(version);
  const stale = staleArtifacts();
  if (stale.length > 0) fail(`Generated files are out of date:\n  ${stale.join("\n  ")}`);
  if (!releasedVersions().includes(version)) fail(`registry/releases/${version} doesn't exist.`);
  const problems = [...snapshotProblems(version), ...unreleasedChanges(version)];
  if (problems.length > 0)
    fail(`The ${version} snapshot doesn't match:\n  ${problems.join("\n  ")}`);
  if (process.env.GITHUB_ACTIONS) {
    const npm = run("npm", ["--version"], repoRoot).trim();
    if (compareVersions(npm, NPM_FOR_OIDC) < 0)
      fail(`Trusted publishing needs npm ${NPM_FOR_OIDC}; this is ${npm}.`);
  }

  const chosen = only === undefined ? PUBLISHED : PUBLISHED.filter((name) => name === only);
  const pending = chosen.filter((name) => !onNpm(`@uiuxengine/${name}`, version));
  for (const name of chosen) {
    if (!pending.includes(name)) console.log(`@uiuxengine/${name}@${version} is on npm already.`);
  }
  if (pending.length === 0) {
    console.log(`Every package of ${version} to publish is on npm.`);
    return;
  }
  if (process.env.GITHUB_ACTIONS) {
    const first = newPackages(pending, (name) => npmVersion(`@uiuxengine/${name}`));
    if (first.length > 0) {
      fail(`npm has no ${first.map((name) => `@uiuxengine/${name}`).join(", ")} yet, so trusted publishing can't publish ${first.length === 1 ? "it" : "them"}. Nothing was published.
Publish the first version by hand and add the trusted publisher, as docs/RELEASING.md says under "A new package", then run the failed job again.`);
    }
  }

  step("pnpm", ["build"]);
  const folder = mkdtempSync(join(tmpdir(), "uiuxengine-release-"));
  try {
    const tarballs = new Map(PUBLISHED.map((name) => [name, packPackage(name, folder)]));
    const env = { ...process.env, [TARBALLS_VARIABLE]: folder };
    step("pnpm", ["pack:check"], env);
    step("pnpm", ["block:check"], env);
    for (const name of pending) {
      const args = ["publish", join(folder, tarballs.get(name) ?? ""), "--access", "public"];
      step("npm", dryRun ? [...args, "--dry-run"] : args);
    }
    console.log(dryRun ? `Checked ${version}; published nothing.` : `Published ${version}.`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** A workflow run of `ci.yml`, with its jobs, as the GitHub REST API describes them. */
export interface CiRun {
  id: number;
  head_sha: string;
  head_branch: string | null;
  event: string;
  status: string;
  conclusion: string | null;
  jobs: readonly { name: string; status: string; conclusion: string | null }[];
}

export type CiVerdict =
  | { state: "passed"; run: number }
  | { state: "waiting"; reason: string }
  | { state: "failed"; reason: string };

/**
 * Whether CI passed on the commit a tag points at. Only a run from a push to `main` counts, on
 * exactly that commit, with every required job successful: a pull request's run tested another
 * commit whenever merging made a new one.
 */
export function ciVerdict(sha: string, runs: readonly CiRun[]): CiVerdict {
  const candidates = runs.filter(
    (run) => run.head_sha === sha && run.event === "push" && run.head_branch === "main",
  );
  if (candidates.length === 0) {
    return {
      state: "failed",
      reason: `No CI run from a push to main has tested ${sha}. Merge the release commit to main, wait for CI to pass, then tag it.`,
    };
  }
  for (const run of candidates) {
    const passed = REQUIRED_CI_JOBS.every((name) =>
      run.jobs.some((job) => job.name === name && job.conclusion === "success"),
    );
    if (passed) return { state: "passed", run: run.id };
  }
  if (candidates.some((run) => run.status !== "completed")) {
    return { state: "waiting", reason: `CI on main is still running for ${sha}.` };
  }
  const outcomes = candidates.flatMap((run) =>
    REQUIRED_CI_JOBS.map((name) => {
      const job = run.jobs.find((candidate) => candidate.name === name);
      return `run ${run.id}: ${name} ${job ? (job.conclusion ?? job.status) : "didn't run"}`;
    }),
  );
  return {
    state: "failed",
    reason: `CI on main didn't pass for ${sha} (${outcomes.join("; ")}).`,
  };
}

/** The `ci.yml` runs for a commit, with their jobs, from the GitHub REST API. */
async function ciRuns(repository: string, sha: string, token: string): Promise<CiRun[]> {
  const api = async (path: string) => {
    const response = await fetch(`https://api.github.com/repos/${repository}/${path}`, {
      headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" },
    });
    if (!response.ok) fail(`GitHub answered ${response.status} for ${path}.`);
    return response.json();
  };
  const { workflow_runs: runs } = (await api(
    `actions/workflows/ci.yml/runs?head_sha=${sha}&per_page=50`,
  )) as { workflow_runs: Omit<CiRun, "jobs">[] };
  return Promise.all(
    runs.map(async (run) => {
      const { jobs } = (await api(`actions/runs/${run.id}/jobs`)) as { jobs: CiRun["jobs"] };
      return { ...run, jobs };
    }),
  );
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Refuses to publish a commit CI on main hasn't passed; waits while that CI is still running. */
async function gate(): Promise<void> {
  const { GITHUB_REPOSITORY: repository, GITHUB_SHA: sha, GITHUB_TOKEN: token } = process.env;
  if (!repository || !sha || !token) {
    fail("The gate runs in GitHub Actions, with GITHUB_REPOSITORY, GITHUB_SHA and GITHUB_TOKEN.");
  }
  for (let attempt = 1; ; attempt++) {
    const verdict = ciVerdict(sha, await ciRuns(repository, sha, token));
    if (verdict.state === "passed") {
      console.log(`CI run ${verdict.run} passed on main for ${sha}.`);
      return;
    }
    if (verdict.state === "failed" || attempt === 40) fail(verdict.reason);
    console.log(`${verdict.reason} Checking again in 30 seconds.`);
    await sleep(30_000);
  }
}

/**
 * Checks a release from outside, retrying while npm and the site catch up: npm has every package
 * at the version, uiuxengine.com serves its snapshot as the latest, and the published packages
 * install, generate and render with the hosted Empty State. Run `pnpm build` first.
 */
async function verify(version: string): Promise<void> {
  if (releasedVersions().at(-1) !== version) {
    fail(`${version} isn't the latest snapshot in registry/releases. Verify from its tag.`);
  }
  for (let attempt = 1; ; attempt++) {
    const missing = PUBLISHED.filter((name) => !onNpm(`@uiuxengine/${name}`, version));
    const site =
      missing.length === 0
        ? spawnSync("pnpm", ["--silent", "site:live-check", "--deployed"], {
            cwd: repoRoot,
            encoding: "utf8",
          })
        : undefined;
    if (site?.status === 0) break;
    const reason =
      missing.length > 0
        ? `npm doesn't have ${missing.map((name) => `@uiuxengine/${name}@${version}`).join(", ")} yet.`
        : `uiuxengine.com doesn't serve ${version} yet:\n${site?.stderr.trim() ?? ""}`;
    if (attempt === 20) fail(reason);
    console.log(`${reason}\nChecking again in 30 seconds.`);
    await sleep(30_000);
  }
  console.log(`npm has every package at ${version}, and uiuxengine.com serves its snapshot.`);
  step("node", ["scripts/block-check.ts", "--published", version]);
  console.log(`${version} is published, deployed and works from outside the repository.`);
}

if (import.meta.main) {
  const [command, argument] = process.argv.slice(2);
  if (command === "version" && argument) setVersion(argument);
  else if (command === "gate") await gate();
  else if (command === "publish") {
    const flag = process.argv.indexOf("--only");
    const only =
      flag === -1 ? undefined : (process.argv[flag + 1] ?? fail("--only needs a package."));
    publish(process.argv.includes("--dry-run"), only);
  } else if (command === "verify") await verify(argument ?? currentVersion());
  else {
    fail(
      "Usage: pnpm release version <x.y.z> | gate | publish [--dry-run] [--only <package>] | verify [<x.y.z>]",
    );
  }
}
