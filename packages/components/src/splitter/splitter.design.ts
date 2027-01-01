import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

/**
 * How thick the hit area is, in every density: the WCAG 2.2 target size (2.5.8). It lies over the
 * panes' edges, next to their own targets, so it can't count on spacing as a smaller control can.
 */
const HIT_AREA = 24;

// The root is the hit area, and the line is all it draws. At rest it's the canvas's color, as the line
// between two panels that can't be resized is (ADR 0068). A host lays the root over the panes'
// shared edge.
export const splitterDesign = defineDesign({
  component: "uiux.splitter",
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
      width: { fixed: HIT_AREA },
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
        style: { fill: token("color.bg.canvas") },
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
            height: { fixed: HIT_AREA },
            minWidth: 96,
            minHeight: HIT_AREA,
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
