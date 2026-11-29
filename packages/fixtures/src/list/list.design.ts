import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const listDesign = defineDesign({
  component: "fixture.list",
  axes: [],
  states: {
    focus: { kind: "focus" },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "vertical",
      padding: { y: token("control.gap.md") },
      width: "fill",
      maxWidth: 320,
    },
    style: {
      radius: token("radius.control"),
      fill: token("color.bg.surface"),
      stroke: { color: token("color.border.default"), width: token("stroke.control") },
    },
    children: [
      {
        id: "items",
        kind: "slot",
        source: { slot: "items" },
        layout: { direction: "vertical", width: "fill" },
        items: { width: "fill" },
        placeholder: [
          {
            component: "fixture.list-item",
            props: { value: "inbox", label: "Inbox", detail: "12 unread" },
          },
          { component: "fixture.list-item", props: { value: "drafts", label: "Drafts" } },
          {
            component: "fixture.list-item",
            props: { value: "archive", label: "Archive", disabled: true },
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
          style: { ring: { color: token("color.focus.ring"), width: token("stroke.focus") } },
        },
      },
    },
  ],
});
