import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";
import { controlTokens, sizeRules } from "../control.ts";

/** An Input with a search icon at its start and a clear button at its end (ADR 0070). */
export const searchFieldDesign = defineDesign({
  component: "uiux.search-field",
  axes: ["size"],
  states: {
    focus: { kind: "focus", part: "input" },
    filled: { kind: "state", state: "filled" },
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
      padding: {
        x: token("control.padding-icon.md"),
      },
      width: "fill",
      minWidth: 120,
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
        source: { icon: icon("search") },
        style: { size: token("icon.size.md"), color: token("color.fg.muted") },
      },
      {
        id: "input",
        kind: "text",
        content: { prop: "placeholder" },
        placeholder: "Search",
        layout: { truncate: "end", width: "fill" },
        style: { typography: token("text.body.md") },
      },
      {
        id: "clear",
        kind: "frame",
        layout: { direction: "horizontal", align: "center", justify: "center" },
        style: { radius: token("radius.control") },
        children: [
          {
            // An empty field has nothing to clear. The button keeps its place, so the text does too.
            id: "clear-icon",
            kind: "icon",
            source: { icon: icon("x") },
            style: { size: token("icon.size.md"), color: token("color.action.ghost.bg") },
          },
        ],
      },
    ],
  },
  rules: [
    ...sizeRules((size) => {
      const { height, paddingIcon, gap, iconSize } = controlTokens(size);
      return {
        root: { layout: { height: { fixed: height }, padding: { x: paddingIcon }, gap } },
        icon: { style: { size: iconSize } },
        input: { style: { typography: token(`text.body.${size}`) } },
        "clear-icon": { style: { size: iconSize } },
      };
    }),
    {
      id: "filled",
      when: { states: { filled: true } },
      set: { "clear-icon": { style: { color: token("color.fg.muted") } } },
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
