import { describe, expect, it } from "vitest";
import { buildManifest, components } from "./index.ts";

describe("manifest", () => {
  const manifest = buildManifest();

  it("round-trips through JSON unchanged", () => {
    expect(JSON.parse(JSON.stringify(manifest))).toStrictEqual(manifest);
  });

  it("is deterministic", () => {
    expect(JSON.stringify(buildManifest())).toBe(JSON.stringify(manifest));
  });

  it("contains every registered component, in registry order", () => {
    expect(manifest.components.map((component) => component.id)).toEqual(
      components.map(({ contract }) => contract.id),
    );
  });

  it("lists icon defaults and the icons designs reference", () => {
    expect(manifest.icons).toEqual({
      defaults: { style: "line", weight: "regular" },
      referenced: ["chevron-down", "plus", "spinner"],
    });
  });
});
