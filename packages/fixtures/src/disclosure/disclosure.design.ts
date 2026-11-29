import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const disclosureDesign = defineDesign({
  component: "fixture.disclosure",
  axes: [],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover"], part: "trigger" },
    focus: { kind: "focus", part: "trigger" },
    open: { kind: "state", state: "open" },
  },
  root: {
    id: "root",
    kind: "frame",
    inline: true,
    layout: { direction: "vertical", gap: token("control.gap.sm") },
    children: [
      {
        id: "trigger",
        kind: "frame",
        inline: true,
        layout: {
          direction: "horizontal",
          align: "center",
          gap: token("control.gap.md"),
          padding: { x: token("control.padding-x.md") },
          minHeight: token("control.height.md"),
        },
        style: {
          fill: token("color.bg.surface"),
          foreground: token("color.fg.default"),
          radius: token("radius.control"),
          stroke: { color: token("color.border.default"), width: token("stroke.control") },
        },
        children: [
          {
            id: "label",
            kind: "text",
            content: { prop: "label" },
            placeholder: "Details",
            style: { typography: token("text.control.md") },
          },
          {
            id: "chevron",
            kind: "icon",
            source: { icon: icon("chevron-down") },
            style: { size: token("icon.size.md") },
          },
        ],
      },
      {
        id: "panel",
        kind: "frame",
        overlay: {
          anchor: "trigger",
          open: "open",
          side: "block-end",
          align: "start",
          offset: token("control.gap.sm"),
          matchAnchorWidth: true,
          flip: "block",
        },
        scroll: { block: 160 },
        layout: {
          direction: "vertical",
          padding: { x: token("control.padding-x.md"), y: token("control.gap.md") },
          width: { fixed: 240 },
        },
        style: {
          fill: token("color.bg.surface"),
          foreground: token("color.fg.default"),
          radius: token("radius.control"),
          stroke: { color: token("color.border.default"), width: token("stroke.control") },
          shadow: token("shadow.raised"),
        },
        children: [
          {
            id: "detail",
            kind: "text",
            content: { prop: "detail" },
            placeholder: "More about this, shown in a panel next to the button.",
            layout: { wrap: "words", width: "fill" },
            style: { typography: token("text.body.md") },
          },
        ],
      },
    ],
  },
  rules: [
    {
      id: "hover",
      when: { states: { pointer: "hover" } },
      set: { trigger: { style: { fill: token("color.bg.canvas") } } },
    },
    {
      id: "open",
      when: { states: { open: true } },
      set: {
        trigger: {
          style: {
            stroke: { color: token("color.border.strong"), width: token("stroke.control") },
          },
        },
      },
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
              offset: token("stroke.focus-offset"),
            },
          },
        },
      },
    },
  ],
});
