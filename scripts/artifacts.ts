import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { componentArtifacts, components, records } from "@uiuxengine/components";
import { checkIdentity, type IdentityEntry, identityEntries } from "@uiuxengine/core";
import { collections, emitDtcgFiles, emitTokensCSS, tokenRecords } from "@uiuxengine/tokens";

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Identities of the last published version. It doesn't exist until the first publish, which
 * writes it with `identityEntries` and resets the records (ADR 0012).
 */
export const identityBaseline = join(repoRoot, "packages/components/identity.baseline.json");

/** Every generated file in the repository, keyed by absolute path. */
export function generateArtifacts(): Map<string, string> {
  const files = new Map<string, string>();
  const tokens = join(repoRoot, "packages/tokens/generated");
  files.set(join(tokens, "tokens.css"), emitTokensCSS(collections, { records: tokenRecords }));
  for (const [name, content] of Object.entries(emitDtcgFiles(collections))) {
    files.set(join(tokens, "dtcg", name), content);
  }
  const { version } = JSON.parse(
    readFileSync(join(repoRoot, "packages/components/package.json"), "utf8"),
  ) as { version: string };
  files.set(
    join(repoRoot, "packages/components/src/generated/version.ts"),
    `// Generated from package.json by pnpm generate. Do not edit.\nexport const ENGINE_VERSION = ${JSON.stringify(version)};\n`,
  );
  const components = join(repoRoot, "packages/components/generated");
  for (const [name, content] of Object.entries(componentArtifacts(version))) {
    files.set(join(components, name), content);
  }
  return files;
}

/** Keys that disappeared and names that changed without a record, against the baseline. */
export function identityProblems(): string[] {
  if (!existsSync(identityBaseline)) return [];
  const baseline = JSON.parse(readFileSync(identityBaseline, "utf8")) as IdentityEntry[];
  const current = identityEntries({ collections, components });
  return checkIdentity(baseline, current, records).map((issue) => issue.message);
}

/** Generated files whose content on disk differs from what the definitions produce. */
export function staleArtifacts(): string[] {
  const stale: string[] = [];
  for (const [path, content] of generateArtifacts()) {
    let current: string | undefined;
    try {
      current = readFileSync(path, "utf8");
    } catch {
      current = undefined;
    }
    if (current !== content) stale.push(relative(repoRoot, path));
  }
  return stale;
}
