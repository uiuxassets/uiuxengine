import { fixtureSet } from "@uiuxengine/fixtures";
import { describe, expect, it } from "vitest";
import { buildManifest, components, engineSet } from "./index.ts";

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
      defaults: { variant: "line", weight: "regular" },
      referenced: [
        "arrow-right",
        "check",
        "chevron-down",
        "envelope",
        "file",
        "plus",
        "search",
        "spinner",
        "x",
      ],
    });
  });

  it("adds other sets after the Engine's, each in its namespace", () => {
    const merged = buildManifest({ sets: [fixtureSet] });
    expect(merged.components.map(({ id, namespace }) => `${namespace} ${id}`)).toEqual([
      "uiux uiux.button",
      "uiux uiux.input",
      "uiux uiux.textarea",
      "uiux uiux.menu-item",
      "uiux uiux.menu",
      "uiux uiux.option",
      "uiux uiux.select",
      "uiux uiux.checkbox",
      "uiux uiux.segment",
      "uiux uiux.segmented-control",
      "uiux uiux.tab",
      "uiux uiux.tab-list",
      "uiux uiux.field",
      "uiux uiux.link-button",
      "uiux uiux.tooltip",
      "uiux uiux.toolbar",
      "uiux uiux.code-block",
      "uiux uiux.link",
      "uiux uiux.badge",
      "uiux uiux.heading",
      "uiux uiux.text",
      "uiux uiux.stack",
      "uiux uiux.disclosure",
      "uiux uiux.tab-panel",
      "uiux uiux.dialog",
      "uiux uiux.splitter",
      "uiux uiux.nav-item",
      "uiux uiux.nav-group",
      "uiux uiux.nav",
      "uiux uiux.bar",
      "uiux uiux.panel",
      "uiux uiux.popover",
      "uiux uiux.search-field",
      "uiux uiux.search-item",
      "uiux uiux.search-list",
      "uiux uiux.document-tab",
      "uiux uiux.document-tab-list",
      "fixture fixture.badge",
      "fixture fixture.list-item",
      "fixture fixture.list",
      "fixture fixture.card",
      "fixture fixture.disclosure",
    ]);
  });

  it("rejects a set whose components need a set that isn't there", () => {
    expect(() =>
      buildManifest({ engine: { ...engineSet, components: [] }, sets: [fixtureSet] }),
    ).toThrow('fixture.card nodes.action: Unknown component "uiux.button".');
  });

  it("rejects a set that redefines another set's component", () => {
    expect(() =>
      buildManifest({ sets: [{ namespace: "acme", components: [...components] }] }),
    ).toThrow('uiux.button is in the "acme" set but not its namespace.');
  });
});
