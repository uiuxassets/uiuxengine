import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

/**
 * The design is the open group. The browser hides the links of a closed one, and the platform CSS
 * turns its chevron, as a disclosure's (ADR 0061).
 */
export const navGroupDesign = defineDesign({
  component: "uiux.nav-group",
  axes: [],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover"], part: "trigger" },
    focus: { kind: "focus", part: "trigger" },
  },
  previewState: { open: true },
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "vertical", width: "fill" },
    style: { foreground: token("color.fg.default") },
    children: [
      {
        id: "trigger",
        kind: "frame",
        layout: {
          direction: "horizontal",
          align: "center",
          gap: token("control.gap.md"),
          padding: { x: token("control.padding-x.sm") },
          width: "fill",
          minHeight: token("control.height.md"),
        },
        style: { radius: token("radius.control") },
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
            placeholder: "Group",
            layout: { truncate: "end", width: "fill" },
            style: { typography: token("text.control.md") },
          },
        ],
      },
      {
        id: "items",
        kind: "slot",
        source: { slot: "items" },
        layout: {
          direction: "vertical",
          gap: token("stroke.control"),
          padding: { start: token("layout.gap.lg") },
          width: "fill",
        },
        items: { width: "fill" },
        placeholder: [
          { component: "uiux.nav-item", props: { href: "home", label: "Overview" } },
          { component: "uiux.nav-item", props: { href: "home", label: "Button", current: true } },
          { component: "uiux.nav-item", props: { href: "home", label: "Link" } },
        ],
      },
    ],
  },
  rules: [
    {
      id: "hover",
      when: { states: { pointer: "hover" } },
      set: { chevron: { style: { color: token("color.fg.default") } } },
    },
    {
      id: "focus",
      when: { states: { focus: true } },
      set: {
        trigger: {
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
