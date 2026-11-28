import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const emptyStateDesign = defineDesign({
  component: "engine.empty-state",
  axes: ["size"],
  states: {},
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "vertical",
      gap: token("control.gap.lg"),
      padding: { x: token("control.padding-x.lg"), y: token("control.padding-x.lg") },
      width: "fill",
      maxWidth: 400,
    },
    style: { foreground: token("color.fg.default") },
    children: [
      {
        id: "icon",
        kind: "icon",
        source: { slot: "icon" },
        placeholder: icon("inbox"),
        visibleWhen: [{ prop: "icon", present: true }],
        style: { size: token("icon.size.lg"), color: token("color.fg.muted") },
      },
      {
        id: "text",
        kind: "frame",
        layout: { direction: "vertical", gap: token("control.gap.sm"), width: "fill" },
        children: [
          {
            id: "title",
            kind: "text",
            content: { prop: "title" },
            placeholder: "No items yet",
            layout: { wrap: "words", width: "fill" },
            style: { typography: token("text.control.lg") },
          },
          {
            id: "description",
            kind: "text",
            content: { prop: "description" },
            placeholder: "Items you create appear here.",
            visibleWhen: [{ prop: "description", present: true }],
            layout: { wrap: "words", width: "fill" },
            style: { typography: token("text.body.md"), color: token("color.fg.muted") },
          },
        ],
      },
      {
        id: "action",
        kind: "slot",
        source: { slot: "action" },
        visibleWhen: [{ prop: "action", present: true }],
        layout: { direction: "horizontal" },
        placeholder: [
          { component: "engine.button", props: { variant: "primary", label: "Create item" } },
        ],
      },
    ],
  },
  rules: [
    {
      id: "sm",
      when: { props: { size: "sm" } },
      set: {
        root: {
          layout: {
            gap: token("control.gap.md"),
            padding: { x: token("control.padding-x.md"), y: token("control.padding-x.md") },
          },
        },
        icon: { style: { size: token("icon.size.md") } },
        title: { style: { typography: token("text.control.md") } },
      },
    },
  ],
});
