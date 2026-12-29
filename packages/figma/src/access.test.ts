import { buildRegistryItem } from "@uiuxengine/cli";
import { buildManifest } from "@uiuxengine/components";
import { type Block, blockSet, blocks } from "@uiuxengine/registry";
import { describe, expect, it } from "vitest";
import { flattenNodes, planSync } from "./index.ts";

function emptyState(): Block {
  const found = blocks.find(({ folder }) => folder === "empty-state");
  if (!found) throw new Error("No Empty State block.");
  return found;
}

const block = emptyState();

const files = {
  [`${block.folder}.contract.ts`]: "",
  [`${block.folder}.design.ts`]: "",
  [`${block.folder}.tsx`]: "",
};

/** Everything access could reach if it leaked: the item, the manifest and the Figma plan. */
function tier(access: "free" | "pro") {
  const entry = { ...block, access } as const;
  const manifest = buildManifest({ sets: [blockSet(entry)] });
  const plan = planSync(manifest);
  const set = plan.componentSets.find(({ id }) => id === block.contract.id);
  if (!set) throw new Error(`No ${block.contract.id} set.`);
  return {
    item: buildRegistryItem(entry, { files, engineRange: "^0.1.0" }),
    manifest: JSON.stringify(manifest),
    component: manifest.components.find(({ id }) => id === block.contract.id),
    nodes: set.variants.flatMap((variant) => flattenNodes(variant.root).map(({ id }) => id)),
  };
}

describe("access", () => {
  it("changes no id, class, hash or Figma node id", () => {
    const free = tier("free");
    const pro = tier("pro");
    expect([free.item.access, pro.item.access]).toEqual(["free", "pro"]);
    expect(pro.item.id).toBe(free.item.id);
    expect(pro.item.hash).toBe(free.item.hash);
    expect(pro.component?.className).toBe(free.component?.className);
    expect(pro.component?.hash).toBe(free.component?.hash);
    expect(pro.manifest).toBe(free.manifest);
    expect(pro.nodes).toEqual(free.nodes);
    expect(free.nodes.length).toBeGreaterThan(0);
  });

  it("never reaches the manifest", () => {
    expect(tier("pro").manifest).not.toContain('"access"');
  });
});
