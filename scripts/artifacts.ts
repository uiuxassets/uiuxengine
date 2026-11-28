import { readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { componentArtifacts } from "@uiuxengine/components";
import { collections, emitDtcgFiles, emitTokensCSS } from "@uiuxengine/tokens";

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Every generated file in the repository, keyed by absolute path. */
export function generateArtifacts(): Map<string, string> {
  const files = new Map<string, string>();
  const tokens = join(repoRoot, "packages/tokens/generated");
  files.set(join(tokens, "tokens.css"), emitTokensCSS(collections));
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
