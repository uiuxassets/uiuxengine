import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

/**
 * Two surfaces on the canvas, whose color is the line between them, as it is between panels that
 * stand one stroke apart (ADR 0068).
 */
export const panelDesign = defineDesign({
  component: "uiux.panel",
  axes: ["padding"],
  states: {
    focus: { kind: "focus", part: "body" },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "vertical",
      gap: token("stroke.control"),
      width: "fill",
      height: "fill",
      minWidth: 160,
      minHeight: 80,
    },
    style: { fill: token("color.bg.canvas"), foreground: token("color.fg.default") },
    children: [
      {
        id: "bar",
        kind: "slot",
        source: { slot: "bar" },
        visibleWhen: [{ prop: "bar", present: true }],
        layout: { direction: "vertical", width: "fill" },
        items: { width: "fill" },
        placeholder: [
          {
            component: "uiux.bar",
            props: {
              start: [
                {
                  component: "uiux.text",
                  props: { text: "Output", weight: "strong", truncate: true },
                },
              ],
            },
          },
        ],
      },
      {
        id: "body",
        kind: "frame",
        scroll: { block: "fill" },
        layout: {
          direction: "vertical",
          padding: { x: token("layout.gap.md"), y: token("layout.gap.md") },
          width: "fill",
          height: "fill",
        },
        style: { fill: token("color.bg.surface") },
        children: [
          {
            id: "content",
            kind: "slot",
            source: { slot: "content" },
            layout: { direction: "vertical", width: "fill" },
            items: { width: "fill" },
            placeholder: [{ component: "uiux.text", props: { text: "Content" } }],
          },
        ],
      },
    ],
  },
  rules: [
    {
      id: "padding-none",
      when: { props: { padding: "none" } },
      set: { body: { layout: { padding: { x: 0, y: 0 } } } },
    },
    {
      id: "padding-sm",
      when: { props: { padding: "sm" } },
      set: {
        body: {
          layout: { padding: { x: token("layout.gap.sm"), y: token("layout.gap.sm") } },
        },
      },
    },
    {
      id: "padding-lg",
      when: { props: { padding: "lg" } },
      set: {
        body: {
          layout: { padding: { x: token("layout.gap.lg"), y: token("layout.gap.lg") } },
        },
      },
    },
    {
      id: "focus",
      when: { states: { focus: true } },
      set: {
        body: {
          style: {
            ring: {
              color: token("color.focus.ring"),
              width: token("stroke.focus"),
              offset: -2,
            },
          },
        },
      },
    },
  ],
});
