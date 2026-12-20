import { figmaBundle } from "@uiuxengine/cli";
import { buildManifest } from "@uiuxengine/components";
import { blockSets } from "@uiuxengine/registry";
import { describe, expect, it } from "vitest";
import { FIGMA_BUNDLE_VERSION, readImportedFile } from "./bundle.ts";
import { iconVariantId } from "./icons.ts";
import { planSync } from "./index.ts";

describe("bundles", () => {
  it("carry the manifest and the SVG of every icon it references, under the plugin's ids", async () => {
    const manifest = buildManifest({ sets: blockSets });
    const file = readImportedFile(JSON.parse(JSON.stringify(await figmaBundle(manifest))));
    expect(file.manifest).toEqual(manifest);
    const { variant, weight } = manifest.icons.defaults;
    for (const id of manifest.icons.referenced) {
      expect(file.svgs?.[iconVariantId({ id, variant, weight })]).toMatch(/^<svg/);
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
