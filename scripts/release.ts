/**
 * Makes and publishes releases (ADR 0019, docs/RELEASING.md).
 *
 *   pnpm release version <x.y.z>     sets the version, regenerates, writes the registry snapshot
 *   pnpm release publish             publishes the tagged release; versions on npm are skipped
 *   pnpm release publish --dry-run   checks and packs everything, publishes nothing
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
export const PUBLISHED = ["tokens", "core", "components", "react", "cli", "mcp"] as const;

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
  step("node", ["--conditions=@uiuxengine/source", "scripts/generate.ts", "--quiet"]);
  writeFileSync(
    identityBaseline,
    `${JSON.stringify(identityEntries({ collections, components }), null, 2)}\n`,
  );
  writeSnapshot(version);
  console.log(`Version ${version} is ready. Review the changes, then:
  git add -A && git commit -m "Release ${version}"
  git tag v${version}
  pnpm release publish`);
}

function git(...args: string[]): string {
  return run("git", args, repoRoot).trim();
}

/** Whether npm has the version already. Fails on anything but "not found". */
function onNpm(name: string, version: string): boolean {
  const result = spawnSync("npm", ["view", `${name}@${version}`, "version"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  if (result.status === 0) return result.stdout.trim() === version;
  if (/E404|404 Not Found/.test(result.stderr)) return false;
  fail(`npm view ${name}@${version} failed:\n${result.stderr}`);
}

function publish(dryRun: boolean): void {
  const version = currentVersion();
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

  const pending = PUBLISHED.filter((name) => !onNpm(`@uiuxengine/${name}`, version));
  for (const name of PUBLISHED) {
    if (!pending.includes(name)) console.log(`@uiuxengine/${name}@${version} is on npm already.`);
  }
  if (pending.length === 0) {
    console.log(`Every package of ${version} is on npm.`);
    return;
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

if (import.meta.main) {
  const [command, argument] = process.argv.slice(2);
  if (command === "version" && argument) setVersion(argument);
  else if (command === "publish") publish(process.argv.includes("--dry-run"));
  else fail("Usage: pnpm release version <x.y.z> | pnpm release publish [--dry-run]");
}
