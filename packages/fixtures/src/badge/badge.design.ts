import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

const tones = {
  neutral: { fill: "color.bg.surface", foreground: "color.fg.default" },
  accent: { fill: "color.action.primary.bg", foreground: "color.action.primary.fg" },
  danger: { fill: "color.action.danger.bg", foreground: "color.action.danger.fg" },
} as const;

export const badgeDesign = defineDesign({
  component: "fixture.badge",
  axes: ["tone"],
  states: {
    default: { kind: "default" },
    selected: { kind: "prop", prop: "selected" },
  },
  root: {
    id: "root",
    kind: "frame",
    inline: true,
    layout: {
      direction: "horizontal",
      align: "center",
      gap: token("control.gap.sm"),
      padding: { x: token("control.padding-x.sm") },
      height: { fixed: token("control.height.sm") },
    },
    style: {
      radius: token("radius.control"),
      fill: token("color.bg.surface"),
      foreground: token("color.fg.default"),
      stroke: { color: token("color.border.default"), width: token("stroke.control") },
    },
    children: [
      {
        id: "icon",
        kind: "icon",
        source: { slot: "icon" },
        placeholder: icon("check"),
        visibleWhen: [{ prop: "icon", present: true }],
        style: { size: token("icon.size.sm") },
      },
      {
        id: "label",
        kind: "text",
        content: { prop: "label" },
        placeholder: "Badge",
        style: {
          fontFamily: token("font.family.ui"),
          fontSize: token("control.font-size.sm"),
          lineHeight: token("control.line-height.sm"),
          fontWeight: token("font.weight.control"),
        },
      },
    ],
  },
  rules: [
    ...Object.entries(tones).map(([tone, colors]) => ({
      id: tone,
      when: { props: { tone } },
      set: { root: { style: { fill: token(colors.fill), foreground: token(colors.foreground) } } },
    })),
    {
      id: "selected",
      when: { state: "selected" },
      set: {
        root: {
          style: { stroke: { color: token("color.focus.ring"), width: token("stroke.control") } },
        },
      },
    },
  ],
});
