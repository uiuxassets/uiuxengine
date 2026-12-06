import { buildManifest, components } from "@uiuxengine/components";
import {
  componentKey,
  type DefinitionSet,
  type DesignNode,
  type EngineManifest,
  type FrameNode,
} from "@uiuxengine/core";
import {
  FIXTURE_NAMESPACE,
  fixtureRevisions,
  fixtureTokenFile,
  SCRATCH_COLLECTION,
} from "@uiuxengine/fixtures";
import { emptyStateContract, emptyStateDesign } from "@uiuxengine/registry";
import {
  checkTokenOverrides,
  collections,
  projectCollectionId,
  type TokenOverrides,
  token,
} from "@uiuxengine/tokens";

/** The self-test's id for the Empty State, so it never writes the file's own Engine block. */
export const SELF_TEST_BLOCK = `${FIXTURE_NAMESPACE}.empty-state`;

export const BLOCK_TITLE = "Nothing here yet";

function mapChildren(frame: FrameNode, change: (node: DesignNode) => DesignNode): FrameNode {
  return {
    ...frame,
    children: frame.children.map((child) => {
      const changed = change(child);
      return changed.kind === "frame" ? mapChildren(changed, change) : changed;
    }),
  };
}

/**
 * The Empty State as the self-test syncs it, in three revisions like the fixtures. The second
 * changes the title's placeholder and the text frame's gap, a content change and a token change,
 * and the third is the same as the second.
 */
export function blockRevision(index: number): DefinitionSet {
  const design = { ...emptyStateDesign, component: SELF_TEST_BLOCK };
  const revised =
    index === 0
      ? design
      : {
          ...design,
          root: mapChildren(design.root, (node) => {
            if (node.id === "title" && node.kind === "text") {
              return { ...node, placeholder: BLOCK_TITLE };
            }
            if (node.id === "text" && node.kind === "frame") {
              return { ...node, layout: { ...node.layout, gap: token("control.gap.md") } };
            }
            return node;
          }),
        };
  return {
    namespace: FIXTURE_NAMESPACE,
    components: [{ contract: { ...emptyStateContract, id: SELF_TEST_BLOCK }, design: revised }],
  };
}

/** The fixture's token override file, checked as `engine generate` checks it. */
function fixtureOverrides(sets: readonly DefinitionSet[]): TokenOverrides {
  const result = checkTokenOverrides(fixtureTokenFile, {
    collections: [...collections, ...sets.flatMap((set) => set.collections ?? [])],
  });
  if (!result.overrides) throw new Error(JSON.stringify(result.issues));
  return result.overrides;
}

/**
 * What the plugin's self-test syncs: the Engine set plus each fixture revision and the matching
 * revision of the Empty State, because both contain Engine components. A fourth revision is the
 * third with the fixture's token overrides, whose primitives are a scratch collection.
 */
export function selfTestManifests(): {
  revisions: EngineManifest[];
  scratchCollections: string[];
  engineSets: string[];
  block: string;
} {
  const sets = fixtureRevisions.map((revision, index) => [revision, blockRevision(index)]);
  const last = sets.at(-1) ?? [];
  const tokens = fixtureOverrides(last);
  return {
    block: SELF_TEST_BLOCK,
    revisions: [
      ...sets.map((revision) => buildManifest({ sets: revision })),
      buildManifest({ sets: last, tokens }),
    ],
    scratchCollections: [SCRATCH_COLLECTION, projectCollectionId(tokens.namespace)],
    engineSets: components.map(({ contract }) => componentKey(contract)),
  };
}
