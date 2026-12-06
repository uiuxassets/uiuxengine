import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const fieldDesign = defineDesign({
  component: "engine.field",
  axes: [],
  states: {
    invalid: { kind: "prop", prop: "invalid" },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "vertical",
      gap: token("control.gap.sm"),
      width: "fill",
      minWidth: 160,
    },
    style: { foreground: token("color.fg.default") },
    children: [
      {
        id: "label",
        kind: "text",
        content: { prop: "label" },
        placeholder: "Label",
        layout: { wrap: "words", width: "fill" },
        style: { typography: token("text.control.md") },
      },
      {
        id: "control",
        kind: "slot",
        source: { slot: "control" },
        layout: { direction: "vertical", width: "fill" },
        items: { width: "fill" },
        placeholder: [{ component: "engine.input", props: { placeholder: "Placeholder" } }],
      },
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
        id: "error",
        kind: "text",
        content: { prop: "error" },
        placeholder: "Error message",
        visibleWhen: [
          { prop: "error", present: true },
          { prop: "invalid", equals: true },
        ],
        layout: { wrap: "words", width: "fill" },
        style: { typography: token("text.body.md"), color: token("color.invalid.fg") },
      },
    ],
  },
  rules: [],
});
