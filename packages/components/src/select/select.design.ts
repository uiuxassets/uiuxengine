import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const selectDesign = defineDesign({
  component: "engine.select",
  axes: [],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover"], part: "trigger" },
    focus: { kind: "focus", part: "trigger" },
    open: { kind: "state", state: "open" },
    invalid: { kind: "prop", prop: "invalid" },
    // A disabled native button can't take focus or open its list.
    disabled: { kind: "prop", prop: "disabled", suppresses: ["pointer", "focus", "open"] },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "vertical",
      width: "fill",
      minWidth: 160,
      maxWidth: 240,
    },
    children: [
      {
        id: "trigger",
        kind: "frame",
        layout: {
          direction: "horizontal",
          align: "center",
          justify: "space-between",
          gap: token("control.gap.md"),
          padding: { x: token("control.padding-x.md") },
          width: "fill",
          height: { fixed: token("control.height.md") },
        },
        style: {
          radius: token("radius.control"),
          fill: token("color.bg.surface"),
          foreground: token("color.fg.default"),
          stroke: { color: token("color.border.strong"), width: token("stroke.control") },
        },
        children: [
          {
            id: "value",
            kind: "text",
            content: { selectedText: { state: "value", slot: "options", empty: "placeholder" } },
            placeholder: "Choose an option",
            layout: { truncate: "end", width: "fill" },
            style: { typography: token("text.control.md") },
          },
          {
            id: "chevron",
            kind: "icon",
            source: { icon: icon("chevron-down") },
            style: { size: token("icon.size.md"), color: token("color.fg.muted") },
          },
        ],
      },
      {
        id: "list",
        kind: "frame",
        overlay: {
          anchor: "trigger",
          open: "open",
          side: "block-end",
          align: "start",
          offset: 4,
          matchAnchorWidth: true,
          flip: "block",
        },
        scroll: { block: 240 },
        layout: { direction: "vertical", padding: { x: 4, y: 4 } },
        style: {
          radius: token("radius.control"),
          fill: token("color.bg.surface"),
          foreground: token("color.fg.default"),
          stroke: { color: token("color.border.default"), width: token("stroke.control") },
          shadow: token("shadow.overlay"),
        },
        children: [
          {
            id: "options",
            kind: "slot",
            source: { slot: "options" },
            layout: { direction: "vertical", width: "fill" },
            items: { width: "fill" },
            placeholder: [
              { component: "engine.option", props: { value: "apple", label: "Apple" } },
              { component: "engine.option", props: { value: "banana", label: "Banana" } },
              { component: "engine.option", props: { value: "cherry", label: "Cherry" } },
            ],
          },
        ],
      },
    ],
  },
  rules: [
    {
      id: "hover",
      when: { states: { pointer: "hover" } },
      set: { trigger: { style: { fill: token("color.action.secondary.bg-hover") } } },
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
    {
      id: "invalid",
      when: { states: { invalid: true } },
      set: {
        trigger: {
          style: { stroke: { color: token("color.invalid.border"), width: token("stroke.focus") } },
        },
      },
    },
    {
      id: "disabled",
      when: { states: { disabled: true } },
      set: {
        trigger: {
          style: {
            fill: token("color.action.disabled.bg"),
            foreground: token("color.action.disabled.fg"),
            stroke: {
              color: token("color.action.disabled.border"),
              width: token("stroke.control"),
            },
          },
        },
        chevron: { style: { color: token("color.action.disabled.fg") } },
      },
    },
  ],
});
