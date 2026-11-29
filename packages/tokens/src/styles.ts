import { shadow, typography } from "./composite.ts";
import type { TokenGroup } from "./types.ts";

const control = (size: "sm" | "md" | "lg") =>
  typography({
    fontFamily: "font.family.ui",
    fontSize: `control.font-size.${size}`,
    lineHeight: `control.line-height.${size}`,
    fontWeight: "font.weight.control",
  });

/**
 * Composite tokens. They have no modes of their own: every field is an alias, so they follow the
 * theme and density of the tokens they refer to. A composite can't refer to different tokens in
 * different modes.
 */
export const styleTokens = {
  text: {
    control: { sm: control("sm"), md: control("md"), lg: control("lg") },
    body: {
      md: typography({
        fontFamily: "font.family.ui",
        fontSize: "control.font-size.md",
        lineHeight: "control.line-height.md",
        fontWeight: "font.weight.body",
      }),
    },
  },
  shadow: {
    raised: shadow(
      [
        {
          color: "color.shadow.ambient",
          offsetX: "size.0",
          offsetY: "size.1",
          blur: "size.2",
          spread: "size.0",
        },
        {
          color: "color.shadow.key",
          offsetX: "size.0",
          offsetY: "size.4",
          blur: "size.12",
          spread: "size.0",
        },
      ],
      "Surfaces that sit above the page, such as cards.",
    ),
    overlay: shadow(
      [
        {
          color: "color.shadow.ambient",
          offsetX: "size.0",
          offsetY: "size.2",
          blur: "size.4",
          spread: "size.0",
        },
        {
          color: "color.shadow.key",
          offsetX: "size.0",
          offsetY: "size.8",
          blur: "size.24",
          spread: "size.0",
        },
      ],
      "Overlays that sit above everything, such as a select's list.",
    ),
  },
} satisfies TokenGroup;
