import { defineDesign, icon, type Rule } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

const underline = { label: { style: { decoration: "underline" } } } as const;

const pointerRules = (pointer: "hover" | "pressed"): Rule[] => [
  {
    id: pointer,
    when: { states: { pointer } },
    set: { root: { style: { foreground: token("color.fg.link-hover") } }, ...underline },
  },
  {
    id: `muted-${pointer}`,
    when: { props: { tone: "muted" }, states: { pointer } },
    set: { root: { style: { foreground: token("color.fg.default") } } },
  },
];

/**
 * A text link, as high as its text: one on its own has a body text style, and an inline link takes
 * its sentence's line (ADR 0066). An inline link is always underlined, and one on its own is
 * underlined on hover and while pressed. Focus is the ring alone, so Figma
 * can toggle it (ADR 0050).
 */
export const linkDesign = defineDesign({
  component: "uiux.link",
  axes: ["tone", "size"],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover", "pressed"] },
    focus: { kind: "focus" },
    inline: { kind: "prop", prop: "inline" },
  },
  root: {
    id: "root",
    kind: "frame",
    inline: true,
    layout: {
      direction: "horizontal",
      align: "center",
      gap: token("control.gap.sm"),
      padding: { x: 0, y: 0 },
      width: "hug",
      height: "hug",
    },
    style: { radius: token("radius.control"), foreground: token("color.fg.link") },
    children: [
      {
        id: "label",
        kind: "text",
        content: { prop: "label" },
        placeholder: "Link",
        style: { typography: token("text.body.md") },
      },
      {
        id: "icon-end",
        kind: "icon",
        source: { slot: "iconEnd" },
        placeholder: icon("arrow-right"),
        visibleWhen: [
          { prop: "iconEnd", present: true },
          { prop: "inline", equals: false },
        ],
        style: { size: token("icon.size.sm") },
      },
    ],
  },
  rules: [
    {
      id: "inline",
      when: { states: { inline: true } },
      set: underline,
    },
    {
      id: "size-sm",
      when: { props: { size: "sm" } },
      set: { label: { style: { typography: token("text.body.sm") } } },
    },
    {
      id: "muted",
      when: { props: { tone: "muted" } },
      set: { root: { style: { foreground: token("color.fg.muted") } } },
    },
    ...pointerRules("hover"),
    ...pointerRules("pressed"),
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
