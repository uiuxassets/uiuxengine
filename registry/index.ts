import type { ComponentContract, DefinitionSet, DesignDefinition } from "@uiuxengine/core";
import { namespaceOf } from "@uiuxengine/core";
import { emptyStateContract } from "./blocks/empty-state/empty-state.contract.ts";
import { emptyStateDesign } from "./blocks/empty-state/empty-state.design.ts";

export { emptyStateContract } from "./blocks/empty-state/empty-state.contract.ts";
export { emptyStateDesign } from "./blocks/empty-state/empty-state.design.ts";

/**
 * A block in this registry: its definition, and what the registry item says about it. `title`,
 * `license` and `access` are distribution metadata, and nothing derived from the definition reads
 * them (ADR 0017).
 */
export interface Block {
  /** The folder under `blocks/`, also the registry item's name. */
  folder: string;
  title: string;
  license: string;
  access: "free" | "pro";
  contract: ComponentContract;
  design: DesignDefinition;
}

/**
 * Every block, by folder. Definitions only: each block's React source is in
 * `@uiuxengine/registry/react`, and the CLI installs both into a project.
 */
export const blocks: readonly Block[] = [
  {
    folder: "empty-state",
    title: "Empty State",
    license: "MIT",
    access: "free",
    contract: emptyStateContract,
    design: emptyStateDesign,
  },
];

/** A block as a definition set of its own, as a project that installed it has it. */
export function blockSet({ contract, design }: Block): DefinitionSet {
  return { namespace: namespaceOf(contract.id), components: [{ contract, design }] };
}

export const blockSets: readonly DefinitionSet[] = blocks.map(blockSet);
