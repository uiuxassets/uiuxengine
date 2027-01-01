import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const documentTabListDesign = defineDesign({
  component: "uiux.document-tab-list",
  axes: [],
  // Each tab draws its own states.
  states: {},
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "horizontal", align: "center", width: "fill", minWidth: 160 },
    style: { fill: token("color.bg.canvas"), foreground: token("color.fg.default") },
    children: [
      {
        // As wide as its tabs, and less when the strip is full, which then scrolls them.
        id: "list",
        kind: "frame",
        scroll: { inline: true },
        layout: { direction: "horizontal" },
        children: [
          {
            id: "tabs",
            kind: "slot",
            source: { slot: "tabs" },
            layout: { direction: "horizontal", gap: token("stroke.control") },
            placeholder: [
              {
                component: "uiux.document-tab",
                props: { value: "/docs/", label: "Getting started", icon: icon("file") },
              },
              {
                component: "uiux.document-tab",
                props: { value: "/theming/", label: "Theming", icon: icon("file") },
              },
              {
                component: "uiux.document-tab",
                props: { value: "/button/", label: "Button", icon: icon("file"), preview: true },
              },
            ],
          },
        ],
      },
      {
        id: "action",
        kind: "slot",
        source: { slot: "action" },
        visibleWhen: [{ prop: "action", present: true }],
        layout: { direction: "horizontal", align: "center", padding: { x: 4 } },
        placeholder: [
          {
            component: "uiux.button",
            props: { variant: "ghost", size: "sm", icon: icon("plus"), accessibleLabel: "Open" },
          },
        ],
      },
    ],
  },
  rules: [],
});
