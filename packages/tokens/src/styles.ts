import { shadow, typography } from "./composite.ts";
import type { TokenGroup } from "./types.ts";

type Step = "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "3xl";

const text = (
  step: Step,
  weight: "body" | "strong" | "control" | "heading",
  family: "ui" | "code" = "ui",
  description?: string,
) =>
  typography(
    {
      fontFamily: `font.family.${family}`,
      fontSize: `font.size.${step}`,
      lineHeight: `font.line-height.${step}`,
      fontWeight: `font.weight.${weight}`,
    },
    description,
  );

/**
 * Composite tokens. They have no modes of their own: every field is an alias, so they follow the
 * theme and density of the tokens they refer to. A composite can't refer to different tokens in
 * different modes.
 */
const body = "Text that reads as prose and may wrap, such as a description.";
const strong = "Body text that stands out, such as a name or a status in a line of text.";
const control = "Text in a control, such as a label or a value.";
const heading = "The title of a dialog, a panel or a section.";

export const styleTokens = {
  text: {
    caption: text("xs", "body", "ui", "Meta and helper text, such as a timestamp or a hint."),
    body: {
      sm: text("sm", "body", "ui", body),
      md: text("md", "body", "ui", body),
      lg: text("lg", "body", "ui", body),
    },
    "body-strong": {
      sm: text("sm", "strong", "ui", strong),
      md: text("md", "strong", "ui", strong),
      lg: text("lg", "strong", "ui", strong),
    },
    control: {
      sm: text("sm", "control", "ui", control),
      md: text("md", "control", "ui", control),
      lg: text("lg", "control", "ui", control),
    },
    heading: {
      sm: text("md", "heading", "ui", heading),
      md: text("lg", "heading", "ui", heading),
      lg: text("2xl", "heading", "ui", heading),
      xl: text("3xl", "heading", "ui", heading),
    },
    code: text("sm", "body", "code", "Code, and values a person may copy."),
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
