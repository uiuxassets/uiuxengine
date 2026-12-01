import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const menuItemDesign = defineDesign({
  component: "engine.menu-item",
  axes: [],
  // A disabled item can still have focus, so it still shows as active.
  states: {
    active: { kind: "state", state: "active" },
    disabled: { kind: "prop", prop: "disabled" },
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
        id: "label",
        kind: "text",
        content: { prop: "label" },
        placeholder: "Menu item",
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
      id: "disabled",
      when: { states: { disabled: true } },
      set: { root: { style: { foreground: token("color.fg.disabled") } } },
    },
  ],
});
