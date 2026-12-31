import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const headingDesign = defineDesign({
  component: "uiux.heading",
  axes: ["level"],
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
        placeholder: "Notifications",
        layout: { wrap: "words", width: "fill" },
        style: { typography: token("text.heading.md") },
      },
    ],
  },
  rules: [
    {
      id: "level-title",
      when: { props: { level: "title" } },
      set: { text: { style: { typography: token("text.heading.lg") } } },
    },
    {
      id: "level-group",
      when: { props: { level: "group" } },
      set: { text: { style: { typography: token("text.heading.sm") } } },
    },
  ],
});
