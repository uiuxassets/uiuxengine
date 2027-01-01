import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";
import { controlTokens, sizeRules } from "../control.ts";

export const segmentDesign = defineDesign({
  component: "uiux.segment",
  axes: ["size"],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover"] },
    focus: { kind: "focus", part: "input" },
    checked: { kind: "state", state: "checked" },
    // A disabled native radio can't take focus.
    disabled: { kind: "prop", prop: "disabled", suppresses: ["pointer", "focus"] },
  },
  root: {
    id: "root",
    kind: "frame",
    inline: true,
    layout: {
      direction: "horizontal",
      align: "center",
      justify: "center",
      padding: { x: token("control.padding-x.md"), y: 0 },
      width: "hug",
    },
    style: {
      radius: token("radius.control-inner"),
      fill: token("color.action.ghost.bg"),
      foreground: token("color.fg.muted"),
    },
    children: [
      {
        id: "label",
        kind: "text",
        content: { prop: "label" },
        placeholder: "Segment",
        style: { typography: token("text.control.md") },
      },
    ],
  },
  rules: [
    ...sizeRules((size) => ({
      root: { layout: { padding: { x: controlTokens(size).paddingX } } },
      label: { style: { typography: token(`text.control.${size}`) } },
    })),
    {
      id: "hover",
      when: { states: { pointer: "hover" } },
      set: { root: { style: { foreground: token("color.fg.default") } } },
    },
    {
      id: "checked",
      when: { states: { checked: true } },
      set: {
        root: {
          style: {
            fill: token("color.action.secondary.bg"),
            foreground: token("color.action.secondary.fg"),
            stroke: {
              color: token("color.action.secondary.border"),
              width: token("stroke.control"),
            },
          },
        },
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
