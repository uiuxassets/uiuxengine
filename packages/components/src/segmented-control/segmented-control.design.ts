import { defineDesign } from "@uiuxengine/core";
import { CONTROL_TRACK_INSET, token } from "@uiuxengine/tokens";
import { controlTokens, sizeRules } from "../control.ts";

export const segmentedControlDesign = defineDesign({
  component: "uiux.segmented-control",
  axes: ["size"],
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
      height: { fixed: token("control.height.md") },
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
        layout: { direction: "horizontal", gap: 1, height: "fill" },
        // The track is as high as a Button, and the segments fill what its inset leaves.
        items: { height: "fill" },
        itemProps: { size: "size" },
        // The checked segment's look slides between segments on the web (ADR 0048).
        indicator: { state: "checked", part: "root" },
        placeholder: [
          { component: "uiux.segment", props: { value: "system", label: "System" } },
          { component: "uiux.segment", props: { value: "light", label: "Light" } },
          { component: "uiux.segment", props: { value: "dark", label: "Dark" } },
        ],
      },
    ],
  },
  rules: sizeRules((size) => ({
    root: { layout: { height: { fixed: controlTokens(size).height } } },
  })),
});
