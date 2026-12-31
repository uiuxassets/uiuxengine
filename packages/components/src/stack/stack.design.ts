import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const stackDesign = defineDesign({
  component: "uiux.stack",
  axes: ["direction", "gap", "align", "justify"],
  // Each item draws its own states.
  states: {},
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "vertical", width: "fill" },
    style: { foreground: token("color.fg.default") },
    children: [
      {
        id: "items",
        kind: "slot",
        source: { slot: "items" },
        layout: { direction: "vertical", gap: token("layout.gap.md"), width: "fill" },
        placeholder: [
          { component: "uiux.button", props: { variant: "primary", label: "Save" } },
          { component: "uiux.button", props: { label: "Cancel" } },
        ],
      },
    ],
  },
  rules: [
    {
      id: "direction-horizontal",
      when: { props: { direction: "horizontal" } },
      set: { items: { layout: { direction: "horizontal", wraps: true } } },
    },
    {
      id: "gap-sm",
      when: { props: { gap: "sm" } },
      set: { items: { layout: { gap: token("layout.gap.sm") } } },
    },
    {
      id: "gap-lg",
      when: { props: { gap: "lg" } },
      set: { items: { layout: { gap: token("layout.gap.lg") } } },
    },
    {
      id: "align-center",
      when: { props: { align: "center" } },
      set: { items: { layout: { align: "center" } } },
    },
    {
      id: "align-end",
      when: { props: { align: "end" } },
      set: { items: { layout: { align: "end" } } },
    },
    {
      id: "justify-end",
      when: { props: { justify: "end" } },
      set: { items: { layout: { justify: "end" } } },
    },
    {
      id: "justify-space-between",
      when: { props: { justify: "space-between" } },
      set: { items: { layout: { justify: "space-between" } } },
    },
  ],
});
