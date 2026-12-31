import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const badgeDesign = defineDesign({
  component: "uiux.badge",
  axes: [],
  states: {},
  root: {
    id: "root",
    kind: "frame",
    inline: true,
    layout: {
      direction: "horizontal",
      align: "center",
      padding: { x: 8, y: 1 },
      width: "hug",
      height: "hug",
    },
    style: {
      radius: 999,
      fill: token("color.bg.surface"),
      foreground: token("color.fg.default"),
      stroke: { color: token("color.border.default"), width: token("stroke.control") },
    },
    children: [
      {
        id: "label",
        kind: "text",
        content: { prop: "label" },
        placeholder: "Badge",
        style: { typography: token("text.control.sm") },
      },
    ],
  },
  rules: [],
});
