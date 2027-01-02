import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const checkboxDesign = defineDesign({
  component: "uiux.checkbox",
  axes: [],
  states: {
    // A press on the label toggles the box, so the whole root is what a pointer hovers.
    pointer: { kind: "pointer", values: ["rest", "hover"] },
    focus: { kind: "focus", part: "input" },
    checked: { kind: "state", state: "checked" },
    invalid: { kind: "prop", prop: "invalid" },
    // A disabled native input can't take focus.
    disabled: { kind: "prop", prop: "disabled", suppresses: ["pointer", "focus"] },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "horizontal",
      align: "center",
      gap: token("control.gap.md"),
    },
    style: { foreground: token("color.fg.default") },
    children: [
      {
        id: "box",
        kind: "frame",
        layout: {
          direction: "horizontal",
          align: "center",
          justify: "center",
          width: { fixed: token("icon.size.md") },
          height: { fixed: token("icon.size.md") },
        },
        style: {
          radius: token("radius.control"),
          fill: token("color.field.bg"),
          // Empty, nothing but its boundary shows it, so that one meets 3:1 (ADR 0073).
          stroke: { color: token("color.border.strong"), width: token("stroke.control") },
        },
        children: [
          {
            id: "check",
            kind: "icon",
            source: { icon: icon("check") },
            // Unchecked, the check takes the box's fill: rules change styles, not visibility.
            style: { size: token("icon.size.sm"), color: token("color.field.bg") },
          },
        ],
      },
      {
        id: "label",
        kind: "text",
        content: { prop: "label" },
        placeholder: "Label",
        visibleWhen: [{ prop: "label", present: true }],
        style: { typography: token("text.body.md") },
      },
    ],
  },
  rules: [
    {
      id: "hover",
      when: { states: { pointer: "hover" } },
      set: {
        // A secondary Button's hover is the field's own fill in light.
        box: { style: { fill: token("color.action.ghost.bg-hover") } },
        check: { style: { color: token("color.action.ghost.bg-hover") } },
      },
    },
    {
      id: "checked",
      when: { states: { checked: true } },
      set: {
        box: {
          style: {
            fill: token("color.action.primary.bg"),
            stroke: { color: token("color.action.primary.bg"), width: token("stroke.control") },
          },
        },
        check: { style: { color: token("color.action.primary.fg") } },
      },
    },
    {
      id: "checked-hover",
      when: { states: { checked: true, pointer: "hover" } },
      set: {
        box: {
          style: {
            fill: token("color.action.primary.bg-hover"),
            stroke: {
              color: token("color.action.primary.bg-hover"),
              width: token("stroke.control"),
            },
          },
        },
      },
    },
    {
      id: "invalid",
      when: { states: { invalid: true } },
      set: {
        box: {
          style: { stroke: { color: token("color.invalid.border"), width: token("stroke.focus") } },
        },
      },
    },
    {
      id: "focus",
      when: { states: { focus: true } },
      set: {
        box: {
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
      id: "disabled",
      when: { states: { disabled: true } },
      set: {
        root: { style: { foreground: token("color.action.disabled.fg") } },
        box: {
          style: {
            fill: token("color.action.disabled.bg"),
            stroke: {
              color: token("color.action.disabled.border"),
              width: token("stroke.control"),
            },
          },
        },
        check: { style: { color: token("color.action.disabled.bg") } },
      },
    },
    {
      id: "disabled-checked",
      when: { states: { disabled: true, checked: true } },
      set: { check: { style: { color: token("color.action.disabled.fg") } } },
    },
  ],
});
