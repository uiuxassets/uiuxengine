import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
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

/**
 * Packs workspace packages into `<project>/tarballs` and returns `file:` specifiers by package
 * name, for both `dependencies` and `overrides`: the packs depend on each other by version, which
 * no registry has yet.
 */
export function packPackages(names: readonly string[], project: string): Record<string, string> {
  const tarballs = join(project, "tarballs");
  mkdirSync(tarballs, { recursive: true });
  const files: Record<string, string> = {};
  for (const name of names) {
    run("pnpm", ["pack", "--pack-destination", tarballs], join(repoRoot, "packages", name));
    const tarball = readdirSync(tarballs).find((file) => file.startsWith(`uiuxengine-${name}-`));
    if (!tarball) throw new Error(`pnpm pack produced no tarball for ${name}`);
    files[`@uiuxengine/${name}`] = `file:./tarballs/${tarball}`;
  }
  return files;
}
