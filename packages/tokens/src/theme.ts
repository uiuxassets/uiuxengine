import { alias, text } from "./helpers.ts";
import type { PrimitiveTokenPath } from "./primitives.ts";
import type { TokenGroup } from "./types.ts";

const d = (path: PrimitiveTokenPath) => alias("dimension", path);

/** The look that doesn't depend on the color mode: corners, strokes, fonts, icons and motion. */
export const defaultTheme = {
  radius: {
    control: d("size.3"),
    "control-inner": d("size.1"),
  },
  stroke: {
    control: d("size.1"),
    focus: d("size.2"),
    "focus-offset": d("size.2"),
  },
  font: {
    family: {
      ui: alias("fontFamily", "font.family.sans"),
      code: alias("fontFamily", "font.family.mono"),
    },
    weight: {
      control: alias("fontWeight", "font.weight.medium"),
      body: alias("fontWeight", "font.weight.regular"),
      heading: alias("fontWeight", "font.weight.semibold"),
      strong: alias("fontWeight", "font.weight.semibold"),
    },
  },
  icon: {
    variant: text("line", "Default UI/UX Icons variant for every icon that doesn't set one."),
    weight: text("regular", "Default UI/UX Icons weight for every icon that doesn't set one."),
  },
  duration: {
    feedback: alias("duration", "duration.fast"),
    movement: alias("duration", "duration.normal"),
  },
} satisfies TokenGroup;
