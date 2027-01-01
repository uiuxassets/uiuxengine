import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";
import { CONTROL_SIZES, controlTokens, sizeRules } from "../control.ts";

export const inputDesign = defineDesign({
  component: "uiux.input",
  axes: ["size"],
  states: {
    focus: { kind: "focus", part: "input" },
    invalid: { kind: "prop", prop: "invalid" },
    readOnly: { kind: "prop", prop: "readOnly" },
    // A disabled native input can't take focus.
    disabled: { kind: "prop", prop: "disabled", suppresses: ["focus"] },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "horizontal",
      align: "center",
      gap: token("control.gap.md"),
      padding: { x: token("control.padding-x.md") },
      width: "fill",
      minWidth: 160,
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
        id: "icon",
        kind: "icon",
        source: { slot: "icon" },
        placeholder: icon("envelope"),
        visibleWhen: [{ prop: "icon", present: true }],
        style: { size: token("icon.size.md"), color: token("color.fg.muted") },
      },
      {
        id: "input",
        kind: "text",
        content: { prop: "placeholder" },
        placeholder: "Placeholder",
        layout: { truncate: "end", width: "fill" },
        style: { typography: token("text.body.md") },
      },
    ],
  },
  rules: [
    ...sizeRules((size) => {
      const { height, paddingX, gap, iconSize } = controlTokens(size);
      return {
        root: { layout: { height: { fixed: height }, padding: { x: paddingX }, gap } },
        icon: { style: { size: iconSize } },
        input: { style: { typography: token(`text.body.${size}`) } },
      };
    }),
    // The icon is as far from the edge as in a Button (ADR 0041).
    ...CONTROL_SIZES.map((size) => ({
      id: `icon-${size}`,
      when: { props: { size }, present: ["icon"] },
      set: { root: { layout: { padding: { start: controlTokens(size).paddingIcon } } } },
    })),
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
        icon: { style: { color: token("color.action.disabled.fg") } },
      },
    },
  ],
});
