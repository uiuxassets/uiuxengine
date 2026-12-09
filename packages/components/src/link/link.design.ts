import { defineDesign, icon, type Rule } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

const underline = { label: { style: { decoration: "underline" } } } as const;

const pointerRule = (pointer: "hover" | "pressed"): Rule => ({
  id: pointer,
  when: { states: { pointer } },
  set: { root: { style: { foreground: token("color.fg.link-hover") } }, ...underline },
});

/**
 * A text link, sized by its text. One on its own is at least a small control high, the WCAG 2.2
 * target size, and an inline link takes its sentence's line. An inline link is always underlined,
 * and one on its own is underlined on hover and while pressed. Focus is the ring alone, so Figma
 * can toggle it (ADR 0050).
 */
export const linkDesign = defineDesign({
  component: "engine.link",
  axes: [],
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
      minHeight: token("control.height.sm"),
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
        id: "trailing-icon",
        kind: "icon",
        source: { slot: "trailingIcon" },
        placeholder: icon("arrow-right"),
        visibleWhen: [
          { prop: "trailingIcon", present: true },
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
      set: { root: { layout: { minHeight: 0 } }, ...underline },
    },
    pointerRule("hover"),
    pointerRule("pressed"),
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
