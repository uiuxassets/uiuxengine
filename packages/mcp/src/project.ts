import {
  type AgentIndex,
  agentIndex,
  type Lockfile,
  loadConfig,
  projectArtifacts,
  type RegistryIndex,
  readLockfile,
  readRegistryAgents,
  readRegistryCatalogue,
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
  registry?: {
    location: string;
    index: RegistryIndex;
    agents?: AgentIndex;
    /** What it lists and another registry serves, such as Pro blocks. */
    catalogue?: AgentIndex;
  };
  /** Why the registry couldn't be read. */
  registryProblem?: string;
}

export interface ProjectOptions {
  /** A registry folder or URL. Defaults to `registry` in `uiuxengine.config.ts`. */
  registry?: string;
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
      const [agents, catalogue] = await Promise.all([
        readRegistryAgents(root, location),
        readRegistryCatalogue(root, location),
      ]);
      registry = {
        location,
        index,
        ...(agents ? { agents } : {}),
        ...(catalogue ? { catalogue } : {}),
      };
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
