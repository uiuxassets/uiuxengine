import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const tooltipDesign = defineDesign({
  component: "uiux.tooltip",
  axes: ["side"],
  // The control draws its own pointer, focus and disabled states.
  states: {
    open: { kind: "state", state: "open" },
  },
  root: {
    id: "root",
    kind: "frame",
    inline: true,
    layout: { direction: "vertical", align: "start" },
    children: [
      {
        id: "trigger",
        kind: "slot",
        source: { slot: "trigger" },
        layout: { direction: "vertical" },
        placeholder: [
          {
            component: "uiux.button",
            props: { variant: "ghost", icon: icon("plus"), accessibleLabel: "Add" },
          },
        ],
      },
      {
        id: "popup",
        kind: "frame",
        overlay: {
          anchor: "trigger",
          open: "open",
          side: "block-end",
          align: "center",
          offset: 4,
          flip: "block",
        },
        layout: {
          direction: "vertical",
          maxWidth: 240,
          padding: { x: token("control.padding-x.md"), y: 4 },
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
            id: "label",
            kind: "text",
            content: { prop: "label" },
            placeholder: "Add",
            layout: { wrap: "words", width: "fill" },
            style: { typography: token("text.control.sm") },
          },
        ],
      },
    ],
  },
  rules: [
    {
      id: "beside",
      when: { props: { side: "beside" } },
      set: {
        // The name stands beside the control in the flow too, where a preview holds it open.
        root: { layout: { direction: "horizontal" } },
        popup: { overlay: { side: "inline-end", flip: "inline" } },
      },
    },
  ],
});
