import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  type AgentIndex,
  agentIndex,
  type Lockfile,
  loadConfig,
  projectArtifacts,
  type RegistryIndex,
  readLockfile,
  readRegistryIndex,
} from "@uiuxengine/cli";
import type { EngineManifest } from "@uiuxengine/core";

/** A project as the tools see it, read again for every call so installs and edits show up. */
export interface ProjectState {
  root: string;
  /** The Engine, the installed blocks and the project's own definitions. */
  manifest: EngineManifest;
  /** The manifest's definitions, for agents. */
  installed: AgentIndex;
  lock: Lockfile;
  /** The registry the project installs from, when it has one and it could be read. */
  registry?: { location: string; index: RegistryIndex; agents?: AgentIndex };
  /** Why the registry couldn't be read. */
  registryProblem?: string;
}

export interface ProjectOptions {
  /** A registry folder or URL. Defaults to `registry` in `engine.config.ts`. */
  registry?: string;
}

/** The agent index a registry publishes next to its items, if it publishes one. */
async function registryAgents(root: string, location: string): Promise<AgentIndex | undefined> {
  try {
    if (/^https?:\/\//.test(location)) {
      const response = await fetch(`${location.replace(/\/$/, "")}/agents.json`);
      return response.ok ? ((await response.json()) as AgentIndex) : undefined;
    }
    return JSON.parse(
      readFileSync(join(resolve(root, location), "agents.json"), "utf8"),
    ) as AgentIndex;
  } catch {
    return undefined;
  }
}

export async function readProject(
  root: string,
  options: ProjectOptions = {},
): Promise<ProjectState> {
  const config = await loadConfig(root);
  const { manifest } = await projectArtifacts(root, config);
  const lock = readLockfile(root);
  const location = options.registry ?? config.registry;
  let registry: ProjectState["registry"];
  let registryProblem: string | undefined;
  if (location) {
    try {
      const index = await readRegistryIndex(root, location);
      const agents = await registryAgents(root, location);
      registry = { location, index, ...(agents ? { agents } : {}) };
    } catch (error) {
      registryProblem = error instanceof Error ? error.message : String(error);
    }
  }
  const installed = agentIndex(
    manifest,
    registry?.index.items ?? [],
    location ? { registry: location } : {},
  );
  return {
    root,
    manifest,
    installed,
    lock,
    ...(registry ? { registry } : {}),
    ...(registryProblem ? { registryProblem } : {}),
  };
}
