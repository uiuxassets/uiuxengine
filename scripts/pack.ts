import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { repoRoot } from "./artifacts.ts";

export function readJson(path: string): Record<string, Record<string, string>> {
  return JSON.parse(readFileSync(join(repoRoot, path), "utf8"));
}

export function version(deps: Record<string, string> | undefined, name: string): string {
  const found = deps?.[name];
  if (!found) throw new Error(`No version for ${name}`);
  return found;
}

export function run(command: string, args: string[], cwd: string): string {
  return execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

export function assertIncludes(label: string, text: string, expected: string[]): void {
  const missing = expected.filter((part) => !text.includes(part));
  if (missing.length > 0) throw new Error(`${label} is missing: ${missing.join(", ")}`);
}

/** Set by `release.ts publish`, so the checks install the tarballs it is about to publish. */
export const TARBALLS_VARIABLE = "UIUXENGINE_TARBALLS";

/** Packs one workspace package into `folder` and returns the tarball's file name. */
export function packPackage(name: string, folder: string): string {
  run("pnpm", ["pack", "--pack-destination", folder], join(repoRoot, "packages", name));
  const tarball = readdirSync(folder).find((file) => file.startsWith(`uiuxengine-${name}-`));
  if (!tarball) throw new Error(`pnpm pack produced no tarball for ${name}`);
  return tarball;
}

/**
 * Packs workspace packages into `<project>/tarballs`, or copies them from the folder in
 * `UIUXENGINE_TARBALLS`, and returns `file:` specifiers by package name, for both `dependencies`
 * and `overrides`: the packs depend on each other by version, which no registry has yet.
 */
export function packPackages(names: readonly string[], project: string): Record<string, string> {
  const tarballs = join(project, "tarballs");
  mkdirSync(tarballs, { recursive: true });
  const packed = process.env[TARBALLS_VARIABLE];
  const files: Record<string, string> = {};
  for (const name of names) {
    let tarball: string;
    if (packed) {
      const found = readdirSync(packed).find((file) => file.startsWith(`uiuxengine-${name}-`));
      if (!found) throw new Error(`${packed} has no tarball for ${name}`);
      copyFileSync(join(packed, found), join(tarballs, found));
      tarball = found;
    } else tarball = packPackage(name, tarballs);
    files[`@uiuxengine/${name}`] = `file:./tarballs/${tarball}`;
  }
  return files;
}
