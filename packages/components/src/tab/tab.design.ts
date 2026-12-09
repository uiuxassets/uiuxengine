import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const tabDesign = defineDesign({
  component: "engine.tab",
  axes: [],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover"] },
    focus: { kind: "focus" },
    selected: { kind: "state", state: "selected" },
    // A disabled native button can't take focus.
    disabled: { kind: "prop", prop: "disabled", suppresses: ["pointer", "focus"] },
  },
  root: {
    id: "root",
    kind: "frame",
    inline: true,
    layout: {
      direction: "vertical",
      align: "center",
      justify: "space-between",
      padding: { x: token("control.padding-x.sm"), y: 0 },
      width: "hug",
      height: { fixed: token("control.height.md") },
    },
    style: {
      radius: token("radius.control"),
      foreground: token("color.fg.muted"),
    },
    // The spacer balances the indicator, so the label is centred at any control height.
    children: [
      {
        id: "spacer",
        kind: "frame",
        layout: { direction: "horizontal", width: "fill", height: { fixed: 2 } },
        children: [],
      },
      {
        id: "label",
        kind: "text",
        content: { prop: "label" },
        placeholder: "Tab",
        style: { typography: token("text.control.sm") },
      },
      {
        id: "indicator",
        kind: "frame",
        layout: { direction: "horizontal", width: "fill", height: { fixed: 2 } },
        style: { radius: 1, fill: token("color.action.ghost.bg") },
        children: [],
      },
    ],
  },
  rules: [
    {
      id: "hover",
      when: { states: { pointer: "hover" } },
      set: { root: { style: { foreground: token("color.fg.default") } } },
    },
    {
      id: "selected",
      when: { states: { selected: true } },
      set: {
        root: { style: { foreground: token("color.fg.default") } },
        indicator: { style: { fill: token("color.item.indicator") } },
      },
    },
    {
      id: "focus",
      when: { states: { focus: true } },
      set: {
        root: {
          style: {
            ring: {
              color: token("color.focus.ring"),
              width: token("stroke.focus"),
              offset: token("stroke.focus-offset"),
            },
          },
        },
      },
    },
    {
      id: "disabled",
      when: { states: { disabled: true } },
      set: { root: { style: { foreground: token("color.fg.disabled") } } },
    },
  ],
});
