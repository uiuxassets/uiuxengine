/**
 * Writes every generated artifact from the definitions.
 *
 *   node --conditions=@uiuxengine/source scripts/generate.ts           write files
 *   node --conditions=@uiuxengine/source scripts/generate.ts --check   fail if files are stale
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative } from "node:path";
import { generateArtifacts, identityProblems, repoRoot, staleArtifacts } from "./artifacts.ts";

const identity = identityProblems();
if (identity.length > 0) {
  console.error(`Identities changed since the last release:\n  ${identity.join("\n  ")}`);
  process.exit(1);
}

if (process.argv.includes("--check")) {
  const stale = staleArtifacts();
  if (stale.length > 0) {
    console.error(`Generated files are out of date. Run pnpm generate.\n  ${stale.join("\n  ")}`);
    process.exit(1);
  }
} else {
  const written: string[] = [];
  for (const [path, content] of generateArtifacts()) {
    let current: string | undefined;
    try {
      current = readFileSync(path, "utf8");
    } catch {
      current = undefined;
    }
    if (current === content) continue;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    written.push(relative(repoRoot, path));
  }
  if (!process.argv.includes("--quiet")) {
    console.log(
      written.length > 0
        ? `Updated:\n  ${written.join("\n  ")}`
        : "Generated files are up to date.",
    );
  }
}
