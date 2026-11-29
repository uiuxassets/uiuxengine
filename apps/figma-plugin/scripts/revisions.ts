import { buildManifest, components } from "@uiuxengine/components";
import {
  componentKey,
  type DefinitionSet,
  type DesignNode,
  type EngineManifest,
  type FrameNode,
} from "@uiuxengine/core";
import { FIXTURE_NAMESPACE, fixtureRevisions, SCRATCH_COLLECTION } from "@uiuxengine/fixtures";
import { emptyStateContract, emptyStateDesign } from "@uiuxengine/registry";
import { token } from "@uiuxengine/tokens";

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

/**
 * The first revision as a file synced before focus became a ring toggle had it (ADR 0029): the
 * Card's focus rule also sets its fill, so focus stays a variant property.
 */
function legacyRevision(): DefinitionSet {
  const [first] = fixtureRevisions;
  if (!first) throw new Error("No fixture revisions.");
  return {
    ...first,
    components: first.components.map((component) => {
      if (component.contract.id !== `${FIXTURE_NAMESPACE}.card`) return component;
      const { design } = component;
      const fill = design.root.style?.fill;
      if (!fill) throw new Error("The Card has no fill.");
      return {
        ...component,
        design: {
          ...design,
          rules: design.rules.map((rule) =>
            rule.id === "focus"
              ? {
                  ...rule,
                  set: {
                    ...rule.set,
                    root: { ...rule.set.root, style: { ...rule.set.root?.style, fill } },
                  },
                }
              : rule,
          ),
        },
      };
    }),
  };
}

/**
 * What the plugin's self-test syncs: the Engine set plus each fixture revision and the matching
 * revision of the Empty State, because both contain Engine components, and the first revision
 * as an earlier plugin synced it, to migrate from.
 */
export function selfTestManifests(): {
  revisions: EngineManifest[];
  legacy: EngineManifest;
  scratchCollections: string[];
  engineSets: string[];
  block: string;
} {
  return {
    block: SELF_TEST_BLOCK,
    revisions: fixtureRevisions.map((revision, index) =>
      buildManifest({ sets: [revision, blockRevision(index)] }),
    ),
    legacy: buildManifest({ sets: [legacyRevision(), blockRevision(0)] }),
    scratchCollections: [SCRATCH_COLLECTION],
    engineSets: components.map(({ contract }) => componentKey(contract)),
  };
}
