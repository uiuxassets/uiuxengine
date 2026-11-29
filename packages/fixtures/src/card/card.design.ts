import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const cardDesign = defineDesign({
  component: "fixture.card",
  axes: [],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover"] },
    focus: { kind: "focus" },
    selected: { kind: "prop", prop: "selected" },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "vertical",
      gap: token("control.gap.lg"),
      padding: { x: token("control.padding-x.lg"), y: token("control.padding-x.md") },
      width: "fill",
      maxWidth: 320,
    },
    style: {
      radius: token("radius.control"),
      fill: token("color.bg.surface"),
      foreground: token("color.fg.default"),
      stroke: { color: token("color.border.default"), width: token("stroke.control") },
      shadow: token("shadow.raised"),
    },
    children: [
      {
        id: "header",
        kind: "frame",
        layout: {
          direction: "horizontal",
          align: "center",
          justify: "space-between",
          gap: token("control.gap.md"),
          width: "fill",
        },
        children: [
          {
            id: "title",
            kind: "text",
            content: { prop: "title" },
            placeholder: "Card title",
            style: { typography: token("text.control.md") },
          },
          {
            id: "icon",
            kind: "icon",
            source: { slot: "icon" },
            placeholder: icon("info-circle"),
            visibleWhen: [{ prop: "icon", present: true }],
            style: { size: token("icon.size.md") },
          },
        ],
      },
      {
        id: "description",
        kind: "text",
        content: { prop: "description" },
        placeholder: "Supporting text",
        visibleWhen: [{ prop: "description", present: true }],
        layout: { wrap: "words", truncate: "end", maxLines: 3, width: "fill" },
        style: { typography: token("text.body.md"), color: token("color.fg.muted") },
      },
      {
        id: "content",
        kind: "slot",
        source: { slot: "content" },
        visibleWhen: [{ prop: "content", present: true }],
        layout: { direction: "vertical", width: "fill" },
        items: { width: "fill" },
        placeholder: [
          {
            component: "fixture.list",
            props: {
              label: "Folders",
              items: [
                { component: "fixture.list-item", props: { value: "inbox", label: "Inbox" } },
                { component: "fixture.list-item", props: { value: "sent", label: "Sent" } },
              ],
            },
          },
        ],
      },
      {
        id: "divider",
        kind: "frame",
        visibleWhen: [{ prop: "divided", equals: true }],
        layout: {
          direction: "horizontal",
          width: "fill",
          height: { fixed: token("stroke.control") },
        },
        style: { fill: token("color.border.default") },
        children: [],
      },
      {
        id: "footer",
        kind: "frame",
        visibleWhen: [{ prop: "meta", present: true }],
        layout: { direction: "horizontal", justify: "end", width: "fill" },
        children: [
          {
            id: "meta",
            kind: "text",
            content: { prop: "meta" },
            placeholder: "Updated today",
            style: { typography: token("text.body.md"), color: token("color.fg.muted") },
          },
        ],
      },
      {
        id: "action",
        kind: "instance",
        component: "engine.button",
        visibleWhen: [{ prop: "actionLabel", present: true }],
        props: {
          variant: "secondary",
          size: "sm",
          label: { prop: "actionLabel", placeholder: "Open" },
        },
      },
    ],
  },
  rules: [
    {
      id: "hover",
      when: { states: { pointer: "hover" } },
      set: { root: { style: { fill: token("color.bg.canvas") } } },
    },
    {
      id: "selected",
      when: { states: { selected: true } },
      set: {
        root: {
          style: { stroke: { color: token("color.focus.ring"), width: token("stroke.control") } },
        },
        description: { style: { color: token("color.fg.default") } },
      },
    },
    {
      id: "selected-hover",
      when: { states: { pointer: "hover", selected: true } },
      set: { root: { style: { shadow: "none" } } },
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
