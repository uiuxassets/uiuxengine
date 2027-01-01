import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

/** Its icon sits under the chevron of the group above it, and its ring is inside it (ADR 0068). */
export const navItemDesign = defineDesign({
  component: "uiux.nav-item",
  axes: [],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover"] },
    focus: { kind: "focus" },
    current: { kind: "prop", prop: "current" },
    iconOnly: { kind: "prop", prop: "iconOnly" },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "horizontal",
      align: "center",
      gap: token("control.gap.md"),
      padding: { x: token("control.padding-x.sm") },
      width: "fill",
      minHeight: token("control.height.md"),
    },
    style: { radius: token("radius.control"), foreground: token("color.fg.muted") },
    children: [
      {
        id: "icon",
        kind: "icon",
        source: { slot: "icon" },
        placeholder: icon("file"),
        visibleWhen: [{ prop: "icon", present: true }],
        style: { size: token("icon.size.sm") },
      },
      {
        id: "label",
        kind: "text",
        content: { prop: "label" },
        placeholder: "Page",
        visibleWhen: [{ prop: "iconOnly", equals: false }],
        layout: { truncate: "end", width: "fill" },
        style: { typography: token("text.control.md") },
      },
    ],
  },
  rules: [
    {
      id: "icon-only",
      when: { states: { iconOnly: true } },
      set: {
        root: {
          layout: {
            justify: "center",
            padding: { x: 0 },
            width: { fixed: token("control.height.md") },
          },
        },
        icon: { style: { size: token("icon.size.md") } },
      },
    },
    {
      id: "hover",
      when: { states: { pointer: "hover" } },
      set: { root: { style: { foreground: token("color.fg.default") } } },
    },
    {
      id: "current",
      when: { states: { current: true } },
      set: {
        root: {
          style: { fill: token("color.item.bg-active"), foreground: token("color.fg.default") },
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
              offset: -2,
            },
          },
        },
      },
    },
  ],
});
