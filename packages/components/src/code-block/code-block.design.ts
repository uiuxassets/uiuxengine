import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const codeBlockDesign = defineDesign({
  component: "uiux.code-block",
  axes: [],
  // Long code scrolls, so the frame around it takes focus for the keyboard.
  states: {
    focus: { kind: "focus", part: "scroll" },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "horizontal",
      align: "start",
      gap: 8,
      padding: { x: 6, y: 6 },
      width: "fill",
      minWidth: 160,
    },
    style: {
      radius: token("radius.control"),
      fill: token("color.bg.surface"),
      foreground: token("color.fg.default"),
      stroke: { color: token("color.border.default"), width: token("stroke.control") },
    },
    children: [
      {
        id: "scroll",
        kind: "frame",
        layout: { direction: "horizontal", align: "start", padding: { x: 8, y: 6 }, width: "fill" },
        style: { radius: token("radius.control-inner") },
        children: [
          {
            id: "code",
            kind: "text",
            content: { prop: "code" },
            placeholder: "const answer = 42;",
            style: { typography: token("text.code") },
          },
        ],
      },
      {
        id: "copy",
        kind: "instance",
        component: "uiux.button",
        visibleWhen: [{ prop: "copyable", equals: true }],
        props: {
          size: "sm",
          icon: icon("copy"),
          accessibleLabel: { prop: "copyLabel" },
        },
      },
    ],
  },
  rules: [
    {
      id: "focus",
      when: { states: { focus: true } },
      set: {
        scroll: {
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
