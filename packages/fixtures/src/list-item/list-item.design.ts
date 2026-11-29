import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

const sizeRule = (size: "sm" | "md") => ({
  id: size,
  when: { props: { size } },
  set: {
    root: {
      layout: {
        gap: token(`control.gap.${size}`),
        padding: { x: token(`control.padding-x.${size}`) },
        minHeight: token(`control.height.${size}`),
      },
    },
    label: {
      style: {
        fontSize: token(`control.font-size.${size}`),
        lineHeight: token(`control.line-height.${size}`),
      },
    },
    detail: {
      style: {
        fontSize: token(`control.font-size.${size}`),
        lineHeight: token(`control.line-height.${size}`),
      },
    },
    "leading-icon": { style: { size: token(`icon.size.${size}`) } },
    chevron: { style: { size: token(`icon.size.${size}`) } },
  },
});

export const listItemDesign = defineDesign({
  component: "fixture.list-item",
  axes: ["size"],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover", "pressed"] },
    active: { kind: "state", state: "active" },
    selected: { kind: "state", state: "selected" },
    disabled: { kind: "prop", prop: "disabled", suppresses: ["pointer", "active"] },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "horizontal",
      align: "center",
      gap: token("control.gap.md"),
      padding: { x: token("control.padding-x.md"), y: token("control.gap.md") },
      width: "fill",
      minWidth: 240,
      minHeight: token("control.height.md"),
    },
    style: { fill: token("color.bg.surface"), foreground: token("color.fg.default") },
    children: [
      {
        id: "leading-icon",
        kind: "icon",
        source: { slot: "leadingIcon" },
        placeholder: icon("folder"),
        visibleWhen: [{ prop: "leadingIcon", present: true }],
        style: { size: token("icon.size.md") },
      },
      {
        id: "text",
        kind: "frame",
        layout: { direction: "vertical", width: "fill" },
        children: [
          {
            id: "label",
            kind: "text",
            content: { prop: "label" },
            placeholder: "Item",
            layout: { truncate: "end", width: "fill" },
            style: {
              fontFamily: token("font.family.ui"),
              fontSize: token("control.font-size.md"),
              lineHeight: token("control.line-height.md"),
              fontWeight: token("font.weight.control"),
            },
          },
          {
            id: "detail",
            kind: "text",
            content: { prop: "detail" },
            placeholder: "Detail",
            visibleWhen: [{ prop: "detail", present: true }],
            style: {
              fontFamily: token("font.family.ui"),
              fontSize: token("control.font-size.md"),
              lineHeight: token("control.line-height.md"),
              color: token("color.fg.muted"),
            },
          },
        ],
      },
      {
        id: "chevron",
        kind: "icon",
        source: { icon: icon("chevron-right") },
        style: { size: token("icon.size.md"), color: token("color.fg.muted") },
      },
    ],
  },
  rules: [
    sizeRule("sm"),
    sizeRule("md"),
    {
      id: "hover",
      when: { states: { pointer: "hover" } },
      set: { root: { style: { fill: token("color.bg.canvas") } } },
    },
    {
      id: "pressed",
      when: { states: { pointer: "pressed" } },
      set: { root: { style: { fill: token("color.action.ghost.bg-hover") } } },
    },
    {
      id: "active",
      when: { states: { active: true } },
      set: { root: { style: { fill: token("color.bg.canvas") } } },
    },
    {
      id: "selected",
      when: { states: { selected: true } },
      set: { chevron: { style: { color: token("color.icon.accent") } } },
    },
    {
      id: "disabled",
      when: { states: { disabled: true } },
      set: {
        root: { style: { fill: token("color.bg.canvas"), foreground: token("color.fg.muted") } },
        chevron: { style: { color: token("color.fg.disabled") } },
      },
    },
  ],
});
