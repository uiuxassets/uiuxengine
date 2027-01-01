import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const textDesign = defineDesign({
  component: "uiux.text",
  axes: ["tone", "size", "weight"],
  states: {
    truncate: { kind: "prop", prop: "truncate" },
  },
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
      id: "truncate",
      when: { states: { truncate: true } },
      set: {
        root: { layout: { width: "hug", minWidth: 0 } },
        text: { layout: { wrap: "none", truncate: "end" } },
      },
    },
    {
      id: "size-sm",
      when: { props: { size: "sm" } },
      set: { text: { style: { typography: token("text.body.sm") } } },
    },
    {
      id: "strong",
      when: { props: { weight: "strong" } },
      set: { text: { style: { typography: token("text.body-strong.md") } } },
    },
    {
      id: "strong-sm",
      when: { props: { size: "sm", weight: "strong" } },
      set: { text: { style: { typography: token("text.body-strong.sm") } } },
    },
    {
      id: "tone-muted",
      when: { props: { tone: "muted" } },
      set: { root: { style: { foreground: token("color.fg.muted") } } },
    },
  ],
});
