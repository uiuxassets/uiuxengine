import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";
import { type ControlSize, controlTokens, sizeRules } from "../control.ts";

/** About three lines and the padding, in the smallest density. */
const MIN_HEIGHT: Readonly<Record<ControlSize, number>> = { sm: 56, md: 66, lg: 76 };

/** An Input's look around several lines, at least three of them high. */
export const textareaDesign = defineDesign({
  component: "uiux.textarea",
  axes: ["font", "size"],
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
      padding: { x: token("control.padding-x.md"), y: token("control.padding-x.md") },
      width: "fill",
      minWidth: 160,
      minHeight: MIN_HEIGHT.md,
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
    ...sizeRules((size) => {
      const { paddingX } = controlTokens(size);
      return {
        root: { layout: { padding: { x: paddingX, y: paddingX }, minHeight: MIN_HEIGHT[size] } },
        textarea: { style: { typography: token(`text.body.${size}`) } },
      };
    }),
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
