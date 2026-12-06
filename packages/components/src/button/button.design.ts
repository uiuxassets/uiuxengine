import { defineDesign, icon, type Rule } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

const sizes = ["sm", "md", "lg"] as const;
type Size = (typeof sizes)[number];

const iconParts = ["spinner", "leading-icon", "trailing-icon"] as const;

function sizeRule(size: Size): Rule {
  const iconSize = { style: { size: token(`icon.size.${size}`) } };
  return {
    id: `size-${size}`,
    when: { props: { size } },
    set: {
      root: {
        layout: {
          height: { fixed: token(`control.height.${size}`) },
          padding: { x: token(`control.padding-x.${size}`) },
          gap: token(`control.gap.${size}`),
        },
      },
      label: { style: { typography: token(`text.control.${size}`) } },
      ...Object.fromEntries(iconParts.map((part) => [part, iconSize])),
    },
  };
}

/** A side with an icon or the spinner is as far from the icon as an icon-only button's sides. */
function insetRules(size: Size): Rule[] {
  const inset = token(`control.padding-icon.${size}`);
  return [
    {
      id: `leading-icon-${size}`,
      when: { props: { size }, present: ["leadingIcon"] },
      set: { root: { layout: { padding: { start: inset } } } },
    },
    {
      id: `loading-${size}`,
      when: { props: { size }, states: { loading: true } },
      set: { root: { layout: { padding: { start: inset } } } },
    },
    {
      id: `trailing-icon-${size}`,
      when: { props: { size }, present: ["trailingIcon"] },
      set: { root: { layout: { padding: { end: inset } } } },
    },
  ];
}

function iconOnlyRule(size: Size): Rule {
  return {
    id: `icon-only-${size}`,
    when: { props: { size }, absent: ["label"] },
    set: {
      root: { layout: { width: { fixed: token(`control.height.${size}`) }, padding: { x: 0 } } },
    },
  };
}

const variants = ["primary", "secondary", "ghost", "danger"] as const;

function variantRules(variant: (typeof variants)[number]): Rule[] {
  const action = `color.action.${variant}` as const;
  return [
    {
      id: variant,
      when: { props: { variant } },
      set: {
        root: {
          style: {
            fill: token(`${action}.bg`),
            foreground: token(`${action}.fg`),
            stroke:
              variant === "secondary"
                ? { color: token("color.action.secondary.border"), width: token("stroke.control") }
                : "none",
          },
        },
      },
    },
    {
      id: `${variant}-hover`,
      when: { props: { variant }, states: { pointer: "hover" } },
      set: { root: { style: { fill: token(`${action}.bg-hover`) } } },
    },
    {
      id: `${variant}-pressed`,
      when: { props: { variant }, states: { pointer: "pressed" } },
      set: { root: { style: { fill: token(`${action}.bg-pressed`) } } },
    },
  ];
}

export const buttonDesign = defineDesign({
  component: "engine.button",
  axes: ["variant", "size"],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover", "pressed"] },
    focus: { kind: "focus" },
    // A disabled native button can't take focus. A loading one stays focusable.
    disabled: { kind: "prop", prop: "disabled", suppresses: ["pointer", "focus"] },
    loading: { kind: "prop", prop: "loading", suppresses: ["pointer"] },
  },
  root: {
    id: "root",
    kind: "frame",
    inline: true,
    layout: {
      direction: "horizontal",
      align: "center",
      justify: "center",
      gap: token("control.gap.md"),
      padding: { x: token("control.padding-x.md"), y: 0 },
      width: "hug",
      height: { fixed: token("control.height.md") },
    },
    style: {
      radius: token("radius.control"),
      fill: token("color.action.secondary.bg"),
      foreground: token("color.action.secondary.fg"),
      stroke: { color: token("color.action.secondary.border"), width: token("stroke.control") },
    },
    children: [
      {
        id: "spinner",
        kind: "icon",
        source: { icon: icon("spinner") },
        visibleWhen: [{ prop: "loading", equals: true }],
        style: { size: token("icon.size.md") },
      },
      {
        id: "leading-icon",
        kind: "icon",
        source: { slot: "leadingIcon" },
        placeholder: icon("plus"),
        visibleWhen: [
          { prop: "leadingIcon", present: true },
          { prop: "loading", equals: false },
        ],
        style: { size: token("icon.size.md") },
      },
      {
        id: "label",
        kind: "text",
        content: { prop: "label" },
        placeholder: "Button",
        visibleWhen: [{ prop: "label", present: true }],
        style: { typography: token("text.control.md") },
      },
      {
        id: "trailing-icon",
        kind: "icon",
        source: { slot: "trailingIcon" },
        placeholder: icon("chevron-down"),
        visibleWhen: [{ prop: "trailingIcon", present: true }],
        style: { size: token("icon.size.md") },
      },
    ],
  },
  rules: [
    sizeRule("sm"),
    sizeRule("lg"),
    ...sizes.flatMap(insetRules),
    ...sizes.map(iconOnlyRule),
    ...variants.flatMap(variantRules),
    {
      id: "disabled",
      when: { states: { disabled: true } },
      set: {
        root: {
          style: {
            fill: token("color.action.disabled.bg"),
            foreground: token("color.action.disabled.fg"),
            stroke: {
              color: token("color.action.disabled.border"),
              width: token("stroke.control"),
            },
          },
        },
      },
    },
    {
      id: "ghost-disabled",
      when: { props: { variant: "ghost" }, states: { disabled: true } },
      set: { root: { style: { fill: token("color.action.ghost.bg"), stroke: "none" } } },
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
