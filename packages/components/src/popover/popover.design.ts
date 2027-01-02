import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const popoverDesign = defineDesign({
  component: "uiux.popover",
  axes: ["align"],
  // The trigger draws its own pointer, focus and disabled states.
  states: {
    open: { kind: "state", state: "open" },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "vertical", align: "start" },
    children: [
      {
        id: "trigger",
        kind: "instance",
        component: "uiux.button",
        props: {
          variant: { prop: "variant" },
          size: { prop: "size" },
          label: { prop: "label", placeholder: "Open" },
          accessibleLabel: { prop: "accessibleLabel" },
          disabled: { prop: "disabled" },
          icon: { prop: "icon" },
        },
      },
      {
        id: "surface",
        kind: "frame",
        overlay: {
          anchor: "trigger",
          open: "open",
          side: "block-end",
          align: "start",
          offset: 4,
          flip: "block",
        },
        // One width, so that it stays still while what it holds changes, as results do.
        scroll: { block: 400 },
        layout: {
          direction: "vertical",
          padding: { x: token("layout.gap.sm"), y: token("layout.gap.sm") },
          width: { fixed: 320 },
        },
        style: {
          radius: token("radius.control"),
          fill: token("color.bg.surface"),
          foreground: token("color.fg.default"),
          stroke: { color: token("color.border.default"), width: token("stroke.control") },
          shadow: token("shadow.overlay"),
        },
        children: [
          {
            id: "content",
            kind: "slot",
            source: { slot: "content" },
            layout: { direction: "vertical", gap: token("layout.gap.sm"), width: "fill" },
            items: { width: "fill" },
            placeholder: [{ component: "uiux.text", props: { text: "Content" } }],
          },
        ],
      },
    ],
  },
  rules: [
    {
      id: "end",
      when: { props: { align: "end" } },
      set: { surface: { overlay: { align: "end" } } },
    },
  ],
});
