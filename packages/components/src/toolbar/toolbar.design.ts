import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const toolbarDesign = defineDesign({
  component: "uiux.toolbar",
  axes: [],
  // Each item draws its own states. The bar a toolbar sits in is the host's.
  states: {},
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "horizontal", align: "end", width: "fill" },
    style: { foreground: token("color.fg.default") },
    children: [
      {
        id: "items",
        kind: "slot",
        source: { slot: "items" },
        layout: {
          direction: "horizontal",
          align: "end",
          gap: token("control.gap.lg"),
          wraps: true,
        },
        placeholder: [
          { component: "uiux.button", props: { variant: "secondary", label: "Run" } },
          { component: "uiux.button", props: { variant: "ghost", label: "Reset" } },
        ],
      },
    ],
  },
  rules: [],
});
