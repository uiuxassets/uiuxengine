import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const tabPanelDesign = defineDesign({
  component: "engine.tab-panel",
  axes: [],
  // A panel takes the tab stop after its tab list, so it can be reached without focusable content.
  states: {
    focus: { kind: "focus" },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "vertical", gap: 16, width: "fill", minWidth: 240 },
    style: { radius: token("radius.control"), foreground: token("color.fg.default") },
    children: [
      {
        id: "content",
        kind: "slot",
        source: { slot: "content" },
        layout: { direction: "vertical", gap: 16, width: "fill" },
        items: { width: "fill" },
        placeholder: [
          {
            component: "engine.field",
            props: {
              label: "Name",
              control: { component: "engine.input", props: { placeholder: "Placeholder" } },
            },
          },
        ],
      },
    ],
  },
  rules: [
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
