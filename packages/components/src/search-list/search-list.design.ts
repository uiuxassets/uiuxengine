import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const searchListDesign = defineDesign({
  component: "uiux.search-list",
  axes: [],
  // Each item draws its own states.
  states: {},
  root: {
    id: "root",
    kind: "frame",
    layout: {
      direction: "vertical",
      width: "fill",
      height: "fill",
      minWidth: 120,
      minHeight: token("control.height.md"),
    },
    style: { foreground: token("color.fg.default") },
    children: [
      {
        id: "status",
        kind: "frame",
        layout: { direction: "vertical", width: "fill" },
        children: [
          {
            id: "empty",
            kind: "text",
            content: { prop: "emptyText" },
            placeholder: "No results",
            visibleWhen: [{ prop: "items", present: false }],
            layout: { wrap: "words", width: "fill" },
            style: { typography: token("text.body.md"), color: token("color.fg.muted") },
          },
        ],
      },
      {
        // The listbox scrolls, since a search field's arrow keys move through it.
        id: "list",
        kind: "frame",
        scroll: { block: "fill" },
        layout: { direction: "vertical", width: "fill", height: "fill" },
        children: [
          {
            id: "items",
            kind: "slot",
            source: { slot: "items" },
            layout: { direction: "vertical", width: "fill" },
            items: { width: "fill" },
            placeholder: [
              {
                component: "uiux.search-item",
                props: {
                  value: "button",
                  label: "Button",
                  detail: "Component",
                  icon: icon("cube"),
                },
              },
              {
                component: "uiux.search-item",
                props: {
                  value: "tokens",
                  label: "Tokens",
                  detail: "Guide",
                  icon: icon("book-open"),
                },
              },
            ],
          },
        ],
      },
    ],
  },
  rules: [
    {
      id: "empty",
      when: { absent: ["items"] },
      set: {
        status: {
          layout: {
            padding: { x: token("control.padding-x.sm"), y: token("control.padding-x.sm") },
          },
        },
      },
    },
  ],
});
