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
    scroll: { inline: true },
    layout: { direction: "horizontal", width: "fill", minWidth: 160 },
    style: { fill: token("color.bg.canvas") },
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
  rules: [],
});
