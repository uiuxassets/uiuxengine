import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { DefinitionSet } from "@uiuxengine/core";
import { projectPath } from "./paths.ts";

/** A project's `uiuxengine.config.ts`. Every field is optional. */
export interface EngineConfig {
  /** Where `add` puts blocks, inside the project. Defaults to `src/blocks`. */
  blocks?: string;
  /** Where `generate` writes the CSS and the manifest, inside the project. Defaults to `src/uiuxengine`. */
  output?: string;
  /** The registry `add` and `upgrade` read by default: a folder or an HTTP URL. */
  registry?: string;
  /** The project's own definition sets, each in its own namespace. */
  sets?: readonly DefinitionSet[];
  /** The project's token override file, inside the project, such as `uiuxengine.tokens.json` (ADR 0039). */
  tokens?: string;
}

export interface ResolvedConfig {
  blocks: string;
  output: string;
  registry: string | undefined;
  sets: readonly DefinitionSet[];
  tokens: string | undefined;
}

export const CONFIG_FILE = "uiuxengine.config.ts";

/** Types a `uiuxengine.config.ts`. */
export function defineConfig(config: EngineConfig): EngineConfig {
  return config;
}

/**
 * Reads `uiuxengine.config.ts` from the project root, or the defaults when there is none. Throws when
 * `blocks`, `output` or `tokens` leaves the project.
 */
export async function loadConfig(root: string): Promise<ResolvedConfig> {
  const file = join(root, CONFIG_FILE);
  let config: EngineConfig = {};
  if (existsSync(file)) {
    const module = (await import(pathToFileURL(file).href)) as { default?: EngineConfig };
    if (!module.default) throw new Error(`${CONFIG_FILE} has no default export.`);
    config = module.default;
  }
  const blocks = config.blocks ?? "src/blocks";
  const output = config.output ?? "src/uiuxengine";
  projectPath(root, blocks, "blocks");
  projectPath(root, output, "output");
  if (config.tokens !== undefined) projectPath(root, config.tokens, "tokens");
  return {
    blocks,
    output,
    registry: config.registry,
    sets: config.sets ?? [],
    tokens: config.tokens,
  };
}
