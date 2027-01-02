import { specRegistry, validateSpec } from "@uiuxengine/core";
import { describe, expect, it } from "vitest";
import { components, screenGuide } from "./index.ts";

const registry = specRegistry({
  components: components.map(({ contract }) => contract),
  // The MCP server's tests check the names: this package knows no icon library.
  icons: () => true,
  actions: {},
});

describe("the screen guide", () => {
  it.each(screenGuide.examples)("has a valid example: $title", ({ spec }) => {
    expect(validateSpec(spec, registry)).toMatchObject({ ok: true });
  });

  it("is JSON, so any consumer can read it", () => {
    expect(JSON.parse(JSON.stringify(screenGuide))).toEqual(screenGuide);
  });
});
