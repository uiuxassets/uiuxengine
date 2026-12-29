import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  agentIndex,
  buildRegistryItem,
  ITEM_FORMAT,
  llmsTxt,
  type RegistryItem,
  registryIndex,
  registryIndexSchema,
  registryItemSchema,
} from "@uiuxengine/cli";
import {
  buildManifest,
  componentArtifacts,
  components,
  ENGINE_VERSION,
  records,
} from "@uiuxengine/components";
import { checkIdentity, type IdentityEntry, identityEntries } from "@uiuxengine/core";
import { emitCSS } from "@uiuxengine/core/css";
import {
  FIXTURE_NAMESPACE,
  fixtureOverriddenPaths,
  fixtureRevisions,
  fixtureTokenFile,
  SCRATCH_COLLECTION,
} from "@uiuxengine/fixtures";
import { blockSets, blocks } from "@uiuxengine/registry";
import {
  collections,
  emitDtcgFiles,
  emitTokensCSS,
  TOKEN_OVERRIDES_VERSION,
  tokenOverridesSchema,
  tokenRecords,
} from "@uiuxengine/tokens";

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Identities of the last published version. It doesn't exist until the first publish, which
 * writes it with `identityEntries` and resets the records (ADR 0012).
 */
export const identityBaseline = join(repoRoot, "packages/components/identity.baseline.json");

/**
 * The published JSON Schemas, served at `/schema/`: one folder per item format (`v3`), and one
 * per token override file version (`tokens-v3`, ADR 0039). A released schema never changes (ADR 0022);
 * `pnpm generate` writes only the current formats'.
 */
export const schemaFolder = join(repoRoot, "registry/schema");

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
  files.set(join(repoRoot, "packages/figma/src/generated/fixtures.ts"), figmaFixtures());
  const componentFolder = join(repoRoot, "packages/components/generated");
  for (const [name, content] of Object.entries(componentArtifacts(version))) {
    files.set(join(componentFolder, name), content);
  }
  const registry = join(repoRoot, "registry/generated");
  const items = registryItems(version);
  for (const item of items) files.set(join(registry, `${item.name}.json`), json(item));
  files.set(
    join(registry, "registry.json"),
    json(registryIndex("uiuxengine", "https://uiuxengine.com", items)),
  );
  files.set(
    join(registry, "blocks.css"),
    `/* Generated from the block definitions. Do not edit. */\n\n${blocks
      .map(({ contract, design }) =>
        emitCSS(contract, design, collections, [...components, ...blocks]),
      )
      .join("\n")}`,
  );
  const manifest = buildManifest({ engineVersion: version, sets: blockSets });
  files.set(join(registry, "uiuxengine.manifest.json"), json(manifest));
  const agents = agentIndex(manifest, items);
  files.set(join(registry, "agents.json"), json(agents));
  files.set(join(registry, "llms.txt"), llmsTxt(agents));
  const schemas = join(schemaFolder, `v${ITEM_FORMAT}`);
  files.set(join(schemas, "registry-item.json"), json(registryItemSchema));
  files.set(join(schemas, "registry.json"), json(registryIndexSchema));
  files.set(
    join(schemaFolder, `tokens-v${TOKEN_OVERRIDES_VERSION}`, "token-overrides.json"),
    json(tokenOverridesSchema),
  );
  return files;
}

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

/**
 * The fixtures a plugin's self-test syncs, as data in `@uiuxengine/figma/testing`, so a plugin
 * outside this repository gets them from npm while the package still depends on core only.
 */
function figmaFixtures(): string {
  const constant = (doc: string, declaration: string, value: unknown) =>
    `\n/** ${doc} */\nexport const ${declaration} = ${JSON.stringify(value, null, 2)};\n`;
  return [
    "// Generated from @uiuxengine/fixtures by pnpm generate. Do not edit.\n",
    'import type { DefinitionSet } from "@uiuxengine/core";\n',
    constant("The namespace of the fixture components.", "FIXTURE_NAMESPACE", FIXTURE_NAMESPACE),
    constant(
      "The token collection only revisions use, which a self-test creates and removes.",
      "SCRATCH_COLLECTION",
      SCRATCH_COLLECTION,
    ),
    constant(
      "Successive versions of the fixture set: each renames things the one before defined.",
      "fixtureRevisions: readonly DefinitionSet[]",
      fixtureRevisions,
    ),
    constant(
      "A project's token override file. Check it with `checkTokenOverrides` before use.",
      "fixtureTokenFile: Readonly<Record<string, unknown>>",
      fixtureTokenFile,
    ),
    constant(
      "The paths `fixtureTokenFile` overrides, in any mode.",
      "fixtureOverriddenPaths: readonly string[]",
      fixtureOverriddenPaths,
    ),
  ].join("");
}

/**
 * The registry item of every block, from its definition and its folder's files, tests excluded.
 * Items work with the Engine's current minor version and later patches.
 */
export function registryItems(version = ENGINE_VERSION): RegistryItem[] {
  return blocks.map((block) => {
    const folder = join(repoRoot, "registry/blocks", block.folder);
    const files: Record<string, string> = {};
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (!entry.isFile() || /\.test\.tsx?$/.test(entry.name)) continue;
      files[entry.name] = readFileSync(join(folder, entry.name), "utf8");
    }
    return buildRegistryItem(block, { files, engineRange: `^${version}` });
  });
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
