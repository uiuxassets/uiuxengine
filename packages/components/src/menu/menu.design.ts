import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const menuDesign = defineDesign({
  component: "engine.menu",
  axes: [],
  // The trigger draws its own pointer, focus and disabled states.
  states: {
    open: { kind: "state", state: "open" },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "vertical", align: "start" },
    children: [
      {
        id: "trigger",
        kind: "instance",
        component: "engine.button",
        props: {
          variant: { prop: "variant" },
          size: { prop: "size" },
          label: { prop: "label", placeholder: "Actions" },
          accessibleLabel: { prop: "accessibleLabel" },
          disabled: { prop: "disabled" },
          leadingIcon: { prop: "icon" },
        },
      },
      {
        id: "list",
        kind: "frame",
        overlay: {
          anchor: "trigger",
          open: "open",
          side: "block-end",
          align: "start",
          offset: 4,
          matchAnchorWidth: false,
          flip: "block",
        },
        scroll: { block: 320 },
        layout: {
          direction: "vertical",
          minWidth: 160,
          maxWidth: 320,
          padding: { x: 4, y: 4 },
        },
        style: {
          radius: token("radius.control"),
          fill: token("color.bg.surface"),
          foreground: token("color.fg.default"),
          stroke: { color: token("color.border.default"), width: token("stroke.control") },
          shadow: token("shadow.overlay"),
        },
        children: [
          {
            id: "items",
            kind: "slot",
            source: { slot: "items" },
            layout: { direction: "vertical", width: "fill" },
            items: { width: "fill" },
            placeholder: [
              { component: "engine.menu-item", props: { value: "duplicate", label: "Duplicate" } },
              { component: "engine.menu-item", props: { value: "rename", label: "Rename…" } },
              { component: "engine.menu-item", props: { value: "archive", label: "Archive" } },
            ],
          },
        ],
      },
    ],
  },
  rules: [],
});
