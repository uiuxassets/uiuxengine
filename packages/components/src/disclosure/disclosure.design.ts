import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

/**
 * The design is the open disclosure. The browser hides the content of a closed one, and the
 * platform CSS turns its chevron (ADR 0061).
 */
export const disclosureDesign = defineDesign({
  component: "uiux.disclosure",
  axes: [],
  states: {
    focus: { kind: "focus", part: "trigger" },
  },
  previewState: { open: true },
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "vertical", width: "fill", minWidth: 160 },
    style: { foreground: token("color.fg.default") },
    children: [
      {
        id: "trigger",
        kind: "frame",
        layout: {
          direction: "horizontal",
          align: "center",
          gap: token("control.gap.sm"),
          width: "fill",
          minHeight: token("control.height.sm"),
        },
        style: { radius: token("radius.control-inner") },
        children: [
          {
            id: "chevron",
            kind: "icon",
            source: { icon: icon("chevron-down") },
            style: { size: token("icon.size.sm"), color: token("color.fg.muted") },
          },
          {
            id: "label",
            kind: "text",
            content: { prop: "label" },
            placeholder: "Label",
            layout: { wrap: "words", width: "fill" },
            style: { typography: token("text.control.md") },
          },
        ],
      },
      {
        id: "content",
        kind: "slot",
        source: { slot: "content" },
        visibleWhen: [{ prop: "content", present: true }],
        layout: { direction: "vertical", gap: 16, padding: { y: 8 }, width: "fill" },
        items: { width: "fill" },
        placeholder: [
          {
            component: "uiux.field",
            props: {
              label: "Name",
              control: { component: "uiux.input", props: { placeholder: "Placeholder" } },
            },
          },
        ],
      },
    ],
  },
  rules: [
    {
      id: "focus",
      when: { states: { focus: true } },
      set: {
        trigger: {
          style: {
            ring: {
              color: token("color.focus.ring"),
              width: token("stroke.focus"),
              offset: token("stroke.focus-offset"),
            },
          },
        },
      },
    },
  ],
});
