import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const optionDesign = defineDesign({
  component: "engine.option",
  axes: [],
  states: {
    active: { kind: "state", state: "active" },
    selected: { kind: "state", state: "selected" },
    disabled: { kind: "prop", prop: "disabled", suppresses: ["active"] },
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
    style: {
      radius: token("radius.control"),
      foreground: token("color.fg.default"),
    },
    children: [
      {
        id: "indicator",
        kind: "frame",
        layout: { direction: "horizontal", width: { fixed: 3 }, height: { fixed: 16 } },
        style: { radius: 2 },
        children: [],
      },
      {
        id: "label",
        kind: "text",
        content: { prop: "label" },
        placeholder: "Option",
        layout: { truncate: "end", width: "fill" },
        style: { typography: token("text.control.md") },
      },
    ],
  },
  rules: [
    {
      id: "active",
      when: { states: { active: true } },
      set: { root: { style: { fill: token("color.item.bg-active") } } },
    },
    {
      id: "selected",
      when: { states: { selected: true } },
      set: { indicator: { style: { fill: token("color.item.indicator") } } },
    },
    {
      id: "disabled",
      when: { states: { disabled: true } },
      set: { root: { style: { foreground: token("color.fg.disabled") } } },
    },
    {
      id: "disabled-selected",
      when: { states: { disabled: true, selected: true } },
      set: { indicator: { style: { fill: token("color.fg.disabled") } } },
    },
  ],
});
