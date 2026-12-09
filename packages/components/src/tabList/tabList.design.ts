import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const tabListDesign = defineDesign({
  component: "engine.tab-list",
  axes: [],
  // Each tab draws its own states. The bar a tab list sits in is the host's.
  states: {},
  root: {
    id: "root",
    kind: "frame",
    inline: true,
    layout: { direction: "horizontal", align: "center", width: "hug" },
    style: { foreground: token("color.fg.default") },
    children: [
      {
        id: "tabs",
        kind: "slot",
        source: { slot: "tabs" },
        layout: { direction: "horizontal", gap: token("control.gap.md") },
        // The selected tab's underline slides between tabs on the web (ADR 0048).
        indicator: { state: "selected", part: "indicator" },
        placeholder: [
          { component: "engine.tab", props: { value: "react", label: "React" } },
          { component: "engine.tab", props: { value: "spec", label: "Spec" } },
          { component: "engine.tab", props: { value: "events", label: "Events" } },
        ],
      },
    ],
  },
  rules: [],
});
