import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { generateArtifacts, repoRoot } from "./artifacts.ts";

export const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;

export function compareVersions(a: string, b: string): number {
  const [x, y] = [a, b].map((version) => version.split(".").map(Number));
  for (let index = 0; index < 3; index++) {
    const difference = (x?.[index] ?? 0) - (y?.[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/** The registry each release served, one folder per version. Never edited (ADR 0020). */
export const releasesFolder = join(repoRoot, "registry/releases");

/** Lists every file of a snapshot but itself. */
export const HASHES_FILE = "hashes.json";

export interface SnapshotHashes {
  version: string;
  /** SHA-256 of each file, by file name. */
  files: Record<string, string>;
}

const sha256 = (content: string) => createHash("sha256").update(content).digest("hex");

/**
 * What a registry snapshot holds: the index, the items and the agent files, as `pnpm generate`
 * writes them now. The manifest and the block CSS are for this repository's own checks.
 */
export function snapshotFiles(): Map<string, string> {
  const generated = join(repoRoot, "registry/generated");
  const files = new Map<string, string>();
  for (const [path, content] of generateArtifacts()) {
    if (dirname(path) !== generated) continue;
    const name = basename(path);
    if (name === "uiuxengine.manifest.json" || name === "blocks.css") continue;
    files.set(name, content);
  }
  return files;
}

/** Released versions with a snapshot, oldest first. */
export function releasedVersions(releases = releasesFolder): string[] {
  if (!existsSync(releases)) return [];
  return readdirSync(releases, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && VERSION_PATTERN.test(entry.name))
    .map((entry) => entry.name)
    .sort(compareVersions);
}

/** The files of a written snapshot, by name. */
export function readSnapshot(version: string, releases = releasesFolder): Map<string, string> {
  const folder = join(releases, version);
  return new Map(
    readdirSync(folder).map((name) => [name, readFileSync(join(folder, name), "utf8")] as const),
  );
}

/** Writes the snapshot of `version` from the current definitions. An existing one is never replaced. */
export function writeSnapshot(version: string, releases = releasesFolder): string {
  const folder = join(releases, version);
  if (existsSync(folder)) throw new Error(`The snapshot of ${version} exists already.`);
  const files = snapshotFiles();
  const hashes: SnapshotHashes = { version, files: {} };
  mkdirSync(folder, { recursive: true });
  for (const [name, content] of files) {
    writeFileSync(join(folder, name), content);
    hashes.files[name] = sha256(content);
  }
  writeFileSync(join(folder, HASHES_FILE), `${JSON.stringify(hashes, null, 2)}\n`);
  return folder;
}

/** Ways a written snapshot disagrees with its own hashes file. */
export function snapshotProblems(version: string, releases = releasesFolder): string[] {
  const files = readSnapshot(version, releases);
  const hashes = JSON.parse(files.get(HASHES_FILE) ?? "{}") as Partial<SnapshotHashes>;
  files.delete(HASHES_FILE);
  const problems: string[] = [];
  if (hashes.version !== version) problems.push(`${HASHES_FILE} says ${String(hashes.version)}`);
  const listed = hashes.files ?? {};
  for (const [name, content] of files) {
    if (!(name in listed)) problems.push(`${name} isn't in ${HASHES_FILE}`);
    else if (listed[name] !== sha256(content)) problems.push(`${name} changed`);
  }
  for (const name of Object.keys(listed)) {
    if (!files.has(name)) problems.push(`${name} is missing`);
  }
  return problems;
}

/** Files whose snapshot of `version` differs from what the definitions produce now. */
export function unreleasedChanges(version: string, releases = releasesFolder): string[] {
  const written = readSnapshot(version, releases);
  return [...snapshotFiles()]
    .filter(([name, content]) => written.get(name) !== content)
    .map(([name]) => name);
}
