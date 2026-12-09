import { resolveDesign } from "@uiuxengine/core";
import { collections, createTokenResolver, type DimensionValue } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { segmentDesign, segmentedControlDesign } from "../index.ts";

const resolver = createTokenResolver(collections);
const themes = collections.find(({ id }) => id === "theme")?.modes ?? [];

const px = (binding: unknown, theme: string) => {
  if (typeof binding === "number") return binding;
  const { token } = binding as { token: string };
  return (resolver.resolve(token, { theme }).value as DimensionValue).value;
};

describe("segmented control design", () => {
  it("rounds its segments concentric with the track, in every theme", () => {
    const track = resolveDesign(segmentedControlDesign, { props: {}, states: {} });
    const checked = resolveDesign(segmentDesign, {
      props: { value: "a", label: "A" },
      states: { checked: true },
    });
    const padding = track.layout.padding ?? {};
    expect(padding.x).toBe(padding.y);
    expect(themes.length).toBeGreaterThan(0);
    for (const theme of themes) {
      const inset = px(padding.x, theme);
      const outer = px(track.style.radius, theme);
      expect(px(checked.style.radius, theme), theme).toBe(Math.max(0, outer - inset));
    }
  });

  it("spaces its segments as far apart as they are from the track's stroke, in every theme", () => {
    const track = resolveDesign(segmentedControlDesign, { props: {}, states: {} });
    const segments = track.children.find((child) => child.id === "segments");
    if (segments?.kind !== "slot") throw new Error("Expected a segments slot.");
    const stroke = track.style.stroke;
    if (!stroke || stroke === "none") throw new Error("Expected the track to have a stroke.");
    for (const theme of themes) {
      const inset = px(track.layout.padding?.x, theme);
      expect(px(segments.layout?.gap, theme), theme).toBe(inset - px(stroke.width, theme));
    }
  });
});
