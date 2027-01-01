import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

/** The two sides grow equally, so the center is the bar's. Without one, the end is as wide as it is. */
export const barDesign = defineDesign({
  component: "uiux.bar",
  axes: ["size"],
  // What is in it draws its own states.
  states: {},
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "horizontal",
      align: "center",
      gap: token("layout.gap.md"),
      padding: { x: 8, y: 4 },
      width: "fill",
      minHeight: 32,
    },
    style: { fill: token("color.bg.surface"), foreground: token("color.fg.default") },
    children: [
      {
        id: "start",
        kind: "slot",
        source: { slot: "start" },
        layout: {
          direction: "horizontal",
          align: "center",
          gap: token("layout.gap.md"),
          width: "fill",
        },
        placeholder: [
          { component: "uiux.text", props: { text: "Output", weight: "strong", truncate: true } },
        ],
      },
      {
        id: "center",
        kind: "slot",
        source: { slot: "center" },
        visibleWhen: [{ prop: "center", present: true }],
        layout: { direction: "horizontal", align: "center", gap: token("layout.gap.md") },
        placeholder: [
          { component: "uiux.text", props: { text: "Title", tone: "muted", truncate: true } },
        ],
      },
      {
        id: "end",
        kind: "slot",
        source: { slot: "end" },
        layout: {
          direction: "horizontal",
          align: "center",
          justify: "end",
          gap: token("layout.gap.md"),
          width: "fill",
        },
        placeholder: [
          {
            component: "uiux.button",
            props: { size: "sm", variant: "secondary", label: "Copy all" },
          },
        ],
      },
    ],
  },
  rules: [
    {
      id: "size-sm",
      when: { props: { size: "sm" } },
      set: {
        root: { layout: { gap: token("layout.gap.sm"), padding: { x: 8, y: 2 }, minHeight: 22 } },
        start: { layout: { gap: token("layout.gap.sm") } },
        center: { layout: { gap: token("layout.gap.sm") } },
        end: { layout: { gap: token("layout.gap.sm") } },
      },
    },
    {
      id: "size-lg",
      when: { props: { size: "lg" } },
      set: { root: { layout: { padding: { x: 8, y: 8 }, minHeight: 40 } } },
    },
    {
      id: "no-center",
      when: { absent: ["center"] },
      set: { end: { layout: { width: "hug" } } },
    },
  ],
});
