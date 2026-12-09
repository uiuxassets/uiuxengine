import { defineDesign } from "@uiuxengine/core";
import { CONTROL_TRACK_INSET, token } from "@uiuxengine/tokens";

export const segmentedControlDesign = defineDesign({
  component: "engine.segmented-control",
  axes: [],
  // Each segment draws its own states. A disabled control disables every segment.
  states: {},
  root: {
    id: "root",
    kind: "frame",
    inline: true,
    layout: {
      direction: "horizontal",
      align: "center",
      padding: { x: CONTROL_TRACK_INSET, y: CONTROL_TRACK_INSET },
      width: "hug",
    },
    style: {
      radius: token("radius.control"),
      fill: token("color.bg.canvas"),
      foreground: token("color.fg.default"),
      stroke: { color: token("color.border.default"), width: token("stroke.control") },
    },
    children: [
      {
        id: "segments",
        kind: "slot",
        source: { slot: "segments" },
        // The track's stroke is drawn inside its padding, so segments are as far apart as they are
        // from the stroke: the inset minus the stroke.
        layout: { direction: "horizontal", gap: 1 },
        // The checked segment's look slides between segments on the web (ADR 0048).
        indicator: { state: "checked", part: "root" },
        placeholder: [
          { component: "engine.segment", props: { value: "system", label: "System" } },
          { component: "engine.segment", props: { value: "light", label: "Light" } },
          { component: "engine.segment", props: { value: "dark", label: "Dark" } },
        ],
      },
    ],
  },
  rules: [],
});
