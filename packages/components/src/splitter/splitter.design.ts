import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

// The root is the hit area, at least 24 px across in every density (WCAG 2.5.8), and the line is
// all it draws. A host lays the root over the panes' shared edge.
export const splitterDesign = defineDesign({
  component: "engine.splitter",
  axes: ["orientation"],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover", "pressed"] },
    focus: { kind: "focus" },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "horizontal",
      align: "center",
      justify: "center",
      width: { fixed: token("control.height.sm") },
      height: "fill",
      minHeight: 96,
    },
    style: { radius: token("radius.control") },
    children: [
      {
        id: "line",
        kind: "frame",
        layout: {
          direction: "vertical",
          width: { fixed: token("stroke.control") },
          height: "fill",
        },
        style: { fill: token("color.border.default") },
        children: [],
      },
    ],
  },
  rules: [
    {
      id: "horizontal",
      when: { props: { orientation: "horizontal" } },
      set: {
        root: {
          layout: {
            width: "fill",
            height: { fixed: token("control.height.sm") },
            minWidth: 96,
            minHeight: token("control.height.sm"),
          },
        },
        line: { layout: { width: "fill", height: { fixed: token("stroke.control") } } },
      },
    },
    {
      id: "hover",
      when: { states: { pointer: "hover" } },
      set: { line: { style: { fill: token("color.border.strong") } } },
    },
    {
      id: "pressed",
      when: { states: { pointer: "pressed" } },
      set: { line: { style: { fill: token("color.item.indicator") } } },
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
  ],
});
