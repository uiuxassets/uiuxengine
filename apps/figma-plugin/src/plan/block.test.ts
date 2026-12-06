import { figmaBundle } from "@uiuxengine/cli";
import { buildManifest } from "@uiuxengine/components";
import { fixtureOverriddenPaths } from "@uiuxengine/fixtures";
import { blockSets } from "@uiuxengine/registry";
import { describe, expect, it } from "vitest";
import { BLOCK_TITLE, SELF_TEST_BLOCK, selfTestManifests } from "../../scripts/revisions.ts";
import { FIGMA_BUNDLE_VERSION, readImportedFile } from "./bundle.ts";
import { iconVariantId } from "./icons.ts";
import { diffSync, flattenNodes, planSync } from "./index.ts";
import { appliedSnapshot } from "./testing.ts";

const manifests = selfTestManifests();
const [first, second, third, overridden] = manifests.revisions.map(planSync);
if (!first || !second || !third || !overridden) {
  throw new Error("Expected three self-test revisions and one with token overrides.");
}

describe("the self-test's token overrides", () => {
  it("change the third revision's overridden variables and add a scratch collection", () => {
    const changes = diffSync(overridden, appliedSnapshot(third)).filter(
      ({ status }) => status !== "unchanged",
    );
    expect(changes.map(({ id, status }) => `${status} ${id}`)).toEqual([
      ...fixtureOverriddenPaths.map((path) => `update ${path}`),
      "create fixture.primitives",
      "create fixture.brand.600",
    ]);
    expect(manifests.scratchCollections).toContain("fixture.primitives");
  });
});

const blockOf = (plan: typeof first) => {
  const set = plan.componentSets.find(({ id }) => id === SELF_TEST_BLOCK);
  if (!set) throw new Error(`No ${SELF_TEST_BLOCK} set.`);
  return set;
};

describe("the self-test's block", () => {
  it("is the Empty State under a fixture id, so the self-test never writes the Engine's block", () => {
    expect(manifests.block).toBe(SELF_TEST_BLOCK);
    expect(first.componentSets.map(({ id }) => id)).not.toContain("engine.empty-state");
    expect(blockOf(first).variants.map((variant) => variant.root.id)).toEqual([
      `${SELF_TEST_BLOCK}/size=sm`,
      `${SELF_TEST_BLOCK}/size=md`,
    ]);
  });

  it("revises the title's placeholder and the text gap as updates in place", () => {
    const changes = diffSync(second, appliedSnapshot(first)).filter(
      ({ id, status }) => id.startsWith(SELF_TEST_BLOCK) && status !== "unchanged",
    );
    expect(changes.map(({ status }) => status).every((status) => status === "update")).toBe(true);
    expect(changes.map(({ id }) => id).sort()).toEqual([
      SELF_TEST_BLOCK,
      `${SELF_TEST_BLOCK}/size=md/text`,
      `${SELF_TEST_BLOCK}/size=md/text/title`,
      `${SELF_TEST_BLOCK}/size=sm/text`,
      `${SELF_TEST_BLOCK}/size=sm/text/title`,
    ]);
    const title = blockOf(second).properties.find(({ name }) => name === "title");
    expect(title).toMatchObject({ type: "TEXT", default: BLOCK_TITLE });
  });

  it("keeps every node id across revisions, and the third revision changes nothing", () => {
    const ids = (plan: typeof first) =>
      blockOf(plan).variants.flatMap((variant) => flattenNodes(variant.root).map(({ id }) => id));
    expect(ids(second)).toEqual(ids(first));
    expect(
      diffSync(third, appliedSnapshot(second)).filter(
        ({ id, status }) => id.startsWith(SELF_TEST_BLOCK) && status !== "unchanged",
      ),
    ).toEqual([]);
  });

  it("holds its action in a slot, with a Button instance as its default content", () => {
    const action = flattenNodes(
      blockOf(first).variants[0]?.root ?? { id: "", props: {} as never, children: [] },
    ).find(({ id }) => id.endsWith("/action"));
    expect(action?.props).toMatchObject({ kind: "frame", slot: "action" });
    expect(action?.children.map(({ props }) => [props.kind, props.name])).toEqual([
      ["instance", "Button"],
    ]);
    expect(blockOf(first).properties).toContainEqual(
      expect.objectContaining({ name: "action", type: "SLOT", preferred: ["engine.button"] }),
    );
  });
});

describe("bundles", () => {
  it("carry the manifest and the SVG of every icon it references, under the plugin's ids", async () => {
    const manifest = buildManifest({ sets: blockSets });
    const file = readImportedFile(JSON.parse(JSON.stringify(await figmaBundle(manifest))));
    expect(file.manifest).toEqual(manifest);
    const { style, weight } = manifest.icons.defaults;
    for (const id of manifest.icons.referenced) {
      expect(file.svgs?.[iconVariantId({ id, style, weight })]).toMatch(/^<svg/);
    }
    expect(planSync(file.manifest as typeof manifest).componentSets.map(({ id }) => id)).toContain(
      "engine.empty-state",
    );
  });

  it("are told apart from bare manifests, and other versions are refused", () => {
    expect(readImportedFile({ manifestVersion: 1 })).toEqual({ manifest: { manifestVersion: 1 } });
    expect(() => readImportedFile({ figmaBundleVersion: FIGMA_BUNDLE_VERSION + 1 })).toThrow(
      "this plugin reads version 1",
    );
    expect(() =>
      readImportedFile({ figmaBundleVersion: FIGMA_BUNDLE_VERSION, svgs: { a: 1 } }),
    ).toThrow("SVG strings");
  });
});
