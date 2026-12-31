import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

/** An Input's look around several lines, at least three of them high. */
export const textareaDesign = defineDesign({
  component: "uiux.textarea",
  axes: ["font"],
  states: {
    focus: { kind: "focus", part: "textarea" },
    invalid: { kind: "prop", prop: "invalid" },
    readOnly: { kind: "prop", prop: "readOnly" },
    // A disabled native textarea can't take focus.
    disabled: { kind: "prop", prop: "disabled", suppresses: ["focus"] },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "horizontal",
      align: "start",
      padding: { x: token("control.padding-x.md"), y: 8 },
      width: "fill",
      minWidth: 160,
      minHeight: 72,
    },
    style: {
      radius: token("radius.control"),
      fill: token("color.bg.surface"),
      foreground: token("color.fg.default"),
      stroke: { color: token("color.border.strong"), width: token("stroke.control") },
    },
    children: [
      {
        id: "textarea",
        kind: "text",
        content: { prop: "placeholder" },
        placeholder: "Placeholder",
        layout: { wrap: "words", width: "fill" },
        style: { typography: token("text.body.md") },
      },
    ],
  },
  rules: [
    {
      id: "code",
      when: { props: { font: "code" } },
      set: { textarea: { style: { typography: token("text.code") } } },
    },
    {
      id: "focus",
      when: { states: { focus: true } },
      set: {
        root: {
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
      id: "read-only",
      when: { states: { readOnly: true } },
      set: {
        root: {
          style: {
            fill: token("color.bg.canvas"),
            stroke: { color: token("color.border.default"), width: token("stroke.control") },
          },
        },
      },
    },
    {
      id: "invalid",
      when: { states: { invalid: true } },
      set: {
        root: {
          style: { stroke: { color: token("color.invalid.border"), width: token("stroke.focus") } },
        },
      },
    },
    {
      id: "disabled",
      when: { states: { disabled: true } },
      set: {
        root: {
          style: {
            fill: token("color.action.disabled.bg"),
            foreground: token("color.action.disabled.fg"),
            stroke: {
              color: token("color.action.disabled.border"),
              width: token("stroke.control"),
            },
          },
        },
      },
    },
  ],
});
