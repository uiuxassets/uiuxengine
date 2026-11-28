import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

const text = {
  fontFamily: token("font.family.ui"),
  fontSize: token("control.font-size.md"),
  lineHeight: token("control.line-height.md"),
} as const;

export const cardDesign = defineDesign({
  component: "fixture.card",
  axes: [],
  states: {
    default: { kind: "default" },
    hover: { kind: "interaction", interaction: "hover" },
    selected: { kind: "prop", prop: "selected" },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "vertical",
      gap: token("control.gap.lg"),
      padding: { x: token("control.padding-x.lg"), y: token("control.padding-x.md") },
      width: "fill",
      maxWidth: 320,
    },
    style: {
      radius: token("radius.control"),
      fill: token("color.bg.surface"),
      foreground: token("color.fg.default"),
      stroke: { color: token("color.border.default"), width: token("stroke.control") },
    },
    children: [
      {
        id: "header",
        kind: "frame",
        layout: {
          direction: "horizontal",
          align: "center",
          justify: "space-between",
          gap: token("control.gap.md"),
          width: "fill",
        },
        children: [
          {
            id: "title",
            kind: "text",
            content: { prop: "title" },
            placeholder: "Card title",
            style: { ...text, fontWeight: token("font.weight.control") },
          },
          {
            id: "icon",
            kind: "icon",
            source: { slot: "icon" },
            placeholder: icon("info-circle"),
            visibleWhen: [{ prop: "icon", present: true }],
            style: { size: token("icon.size.md") },
          },
        ],
      },
      {
        id: "description",
        kind: "text",
        content: { prop: "description" },
        placeholder: "Supporting text",
        visibleWhen: [{ prop: "description", present: true }],
        style: { ...text, color: token("color.fg.muted") },
      },
      {
        id: "divider",
        kind: "frame",
        visibleWhen: [{ prop: "divided", equals: true }],
        layout: {
          direction: "horizontal",
          width: "fill",
          height: { fixed: token("stroke.control") },
        },
        style: { fill: token("color.border.default") },
        children: [],
      },
      {
        id: "footer",
        kind: "frame",
        visibleWhen: [{ prop: "meta", present: true }],
        layout: { direction: "horizontal", justify: "end", width: "fill" },
        children: [
          {
            id: "meta",
            kind: "text",
            content: { prop: "meta" },
            placeholder: "Updated today",
            style: { ...text, color: token("color.fg.muted") },
          },
        ],
      },
    ],
  },
  rules: [
    {
      id: "hover",
      when: { state: "hover" },
      set: { root: { style: { fill: token("color.bg.canvas") } } },
    },
    {
      id: "selected",
      when: { state: "selected" },
      set: {
        root: {
          style: { stroke: { color: token("color.focus.ring"), width: token("stroke.control") } },
        },
        description: { style: { color: token("color.fg.default") } },
      },
    },
  ],
});
