import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

/**
 * A tab that runs into the document under it: the shown one has the surface's color, and the
 * others the strip's. Its ring is inside it, because the strip scrolls and would cut one outside.
 */
export const documentTabDesign = defineDesign({
  component: "uiux.document-tab",
  axes: [],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover"] },
    focus: { kind: "focus" },
    selected: { kind: "state", state: "selected" },
    preview: { kind: "prop", prop: "preview" },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "horizontal",
      align: "center",
      gap: token("control.gap.md"),
      padding: { x: token("control.padding-x.lg"), end: token("control.padding-icon.md") },
      width: "hug",
      height: { fixed: token("control.height.lg") },
    },
    style: { fill: token("color.bg.canvas"), foreground: token("color.fg.muted") },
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
        placeholder: "Document",
        layout: { truncate: "end", width: "hug", maxWidth: 200 },
        style: { typography: token("text.control.sm") },
      },
      {
        id: "close",
        kind: "frame",
        layout: {
          direction: "horizontal",
          align: "center",
          justify: "center",
          width: { fixed: token("icon.size.lg") },
          height: { fixed: token("icon.size.lg") },
        },
        style: { radius: token("radius.control") },
        children: [
          {
            id: "close-icon",
            kind: "icon",
            source: { icon: icon("x") },
            style: { size: token("icon.size.sm") },
          },
        ],
      },
    ],
  },
  rules: [
    {
      id: "hover",
      when: { states: { pointer: "hover" } },
      set: { root: { style: { foreground: token("color.fg.default") } } },
    },
    {
      id: "selected",
      when: { states: { selected: true } },
      set: {
        root: {
          style: { fill: token("color.bg.surface"), foreground: token("color.fg.default") },
        },
      },
    },
    {
      id: "preview",
      when: { states: { preview: true } },
      set: { label: { style: { fontStyle: "italic" } } },
    },
    {
      id: "focus",
      when: { states: { focus: true } },
      set: {
        root: {
          style: {
            ring: { color: token("color.focus.ring"), width: token("stroke.focus"), offset: -2 },
          },
        },
      },
    },
  ],
});
