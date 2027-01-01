import { defineDesign, icon } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const navDesign = defineDesign({
  component: "uiux.nav",
  axes: [],
  // Each item draws its own states. The panel a nav sits in is the host's.
  states: {
    iconOnly: { kind: "prop", prop: "iconOnly" },
  },
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "vertical", width: "fill", minWidth: 160 },
    style: { foreground: token("color.fg.default") },
    children: [
      {
        id: "items",
        kind: "slot",
        source: { slot: "items" },
        layout: { direction: "vertical", gap: token("stroke.control"), width: "fill" },
        items: { width: "fill" },
        itemProps: { iconOnly: "iconOnly" },
        placeholder: [
          {
            component: "uiux.nav-item",
            props: { href: "home", label: "Home", icon: icon("house"), current: true },
          },
          {
            component: "uiux.nav-item",
            props: { href: "home", label: "Docs", icon: icon("book-open") },
          },
          {
            component: "uiux.nav-item",
            props: { href: "home", label: "Components", icon: icon("cube") },
          },
        ],
      },
    ],
  },
  rules: [
    {
      id: "icon-only",
      when: { states: { iconOnly: true } },
      // As wide as its items, which are square.
      set: {
        root: { layout: { width: { fixed: token("control.height.md") }, minWidth: 0 } },
      },
    },
  ],
});
