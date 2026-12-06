import { defineDesign, icon, type Rule } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

const widths = { sm: 400, lg: 720 } as const;

const sizeRules: Rule[] = Object.entries(widths).map(([size, width]) => ({
  id: `size-${size}`,
  when: { props: { size } },
  set: { root: { layout: { width: { fixed: width } } } },
}));

export const dialogDesign = defineDesign({
  component: "engine.dialog",
  axes: ["size"],
  // The close button and the actions draw their own pointer, focus and disabled states.
  states: {},
  // A closed dialog shows nothing.
  previewState: { open: true },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "vertical",
      gap: 16,
      padding: { x: 24, y: 24 },
      width: { fixed: 560 },
    },
    style: {
      radius: token("radius.control"),
      fill: token("color.bg.surface"),
      foreground: token("color.fg.default"),
      stroke: { color: token("color.border.default"), width: token("stroke.control") },
      shadow: token("shadow.overlay"),
    },
    children: [
      {
        id: "header",
        kind: "frame",
        layout: { direction: "horizontal", align: "start", gap: 16, width: "fill" },
        children: [
          {
            id: "title",
            kind: "text",
            content: { prop: "title" },
            placeholder: "Title",
            layout: { wrap: "words", width: "fill" },
            style: { typography: token("text.heading.md") },
          },
          {
            id: "close",
            kind: "instance",
            component: "engine.button",
            visibleWhen: [{ prop: "dismissible", equals: true }],
            props: {
              variant: "ghost",
              size: "sm",
              leadingIcon: icon("x"),
              accessibleLabel: { prop: "closeLabel" },
            },
          },
        ],
      },
      {
        id: "body",
        kind: "frame",
        layout: { direction: "vertical", gap: 16, width: "fill" },
        children: [
          {
            id: "description",
            kind: "text",
            content: { prop: "description" },
            placeholder: "Description",
            visibleWhen: [{ prop: "description", present: true }],
            layout: { wrap: "words", width: "fill" },
            style: { typography: token("text.body.md"), color: token("color.fg.muted") },
          },
          {
            id: "content",
            kind: "slot",
            source: { slot: "content" },
            layout: { direction: "vertical", gap: 16, width: "fill" },
            items: { width: "fill" },
            placeholder: [
              {
                component: "engine.field",
                props: {
                  label: "Name",
                  control: { component: "engine.input", props: { placeholder: "Placeholder" } },
                },
              },
            ],
          },
        ],
      },
      {
        id: "actions",
        kind: "slot",
        source: { slot: "actions" },
        visibleWhen: [{ prop: "actions", present: true }],
        layout: { direction: "horizontal", justify: "end", gap: 8, width: "fill" },
        placeholder: [
          { component: "engine.button", props: { variant: "secondary", label: "Cancel" } },
          { component: "engine.button", props: { variant: "primary", label: "Confirm" } },
        ],
      },
    ],
  },
  rules: sizeRules,
});
