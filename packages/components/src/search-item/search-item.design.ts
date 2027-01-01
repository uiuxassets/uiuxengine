import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const searchItemDesign = defineDesign({
  component: "uiux.search-item",
  axes: [],
  // The pointer moves the active item, so there is one highlight, never two.
  states: {
    active: { kind: "state", state: "active" },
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
    style: { radius: token("radius.control"), foreground: token("color.fg.default") },
    children: [
      {
        id: "icon",
        kind: "icon",
        source: { slot: "icon" },
        placeholder: icon("file"),
        visibleWhen: [{ prop: "icon", present: true }],
        style: { size: token("icon.size.sm"), color: token("color.fg.muted") },
      },
      {
        id: "label",
        kind: "text",
        content: { prop: "label" },
        placeholder: "Result",
        layout: { truncate: "end", width: "fill" },
        style: { typography: token("text.control.md") },
      },
      {
        id: "detail",
        kind: "text",
        content: { prop: "detail" },
        placeholder: "Detail",
        visibleWhen: [{ prop: "detail", present: true }],
        layout: { truncate: "end", width: "hug", maxWidth: 120 },
        style: { typography: token("text.control.sm"), color: token("color.fg.muted") },
      },
    ],
  },
  rules: [
    {
      id: "active",
      when: { states: { active: true } },
      set: { root: { style: { fill: token("color.item.bg-active") } } },
    },
  ],
});
