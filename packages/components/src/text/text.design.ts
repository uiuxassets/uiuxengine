import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const textDesign = defineDesign({
  component: "uiux.text",
  axes: ["tone"],
  states: {},
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "horizontal", width: "fill", minWidth: 160 },
    style: { foreground: token("color.fg.default") },
    children: [
      {
        id: "text",
        kind: "text",
        content: { prop: "text" },
        placeholder: "Choose what you want to hear about.",
        layout: { wrap: "words", width: "fill" },
        style: { typography: token("text.body.md") },
      },
    ],
  },
  rules: [
    {
      id: "tone-muted",
      when: { props: { tone: "muted" } },
      set: { root: { style: { foreground: token("color.fg.muted") } } },
    },
  ],
});
