import { alias } from "./helpers.ts";
import type { PrimitiveTokenPath } from "./primitives.ts";
import type { SameShape, TokenGroup } from "./types.ts";

const c = (path: PrimitiveTokenPath) => alias("color", path);

/** Every color, in light. A color mode changes nothing but colors (ADR 0058). */
export const lightColors = {
  color: {
    bg: {
      canvas: c("palette.neutral.50"),
      surface: c("palette.neutral.0"),
    },
    fg: {
      default: c("palette.neutral.900"),
      muted: c("palette.neutral.600"),
      disabled: c("palette.neutral.500"),
      "on-accent": c("palette.neutral.0"),
      link: c("palette.blue.600"),
      "link-hover": c("palette.blue.800"),
    },
    border: {
      default: c("palette.neutral.200"),
      strong: c("palette.neutral.450"),
    },
    // What a person types into (ADR 0073).
    field: {
      bg: c("palette.neutral.50"),
      border: c("palette.neutral.300"),
    },
    focus: {
      ring: c("palette.blue.500"),
    },
    icon: {
      accent: c("palette.violet.500"),
    },
    item: {
      "bg-active": c("palette.neutral.100"),
      indicator: c("palette.blue.600"),
    },
    invalid: {
      border: c("palette.red.600"),
      fg: c("palette.red.600"),
    },
    shadow: {
      ambient: c("palette.black.8"),
      key: c("palette.black.12"),
    },
    backdrop: c("palette.black.40"),
    action: {
      primary: {
        bg: c("palette.blue.600"),
        "bg-hover": c("palette.blue.700"),
        "bg-pressed": c("palette.blue.800"),
        fg: c("palette.neutral.0"),
      },
      secondary: {
        bg: c("palette.neutral.0"),
        "bg-hover": c("palette.neutral.50"),
        "bg-pressed": c("palette.neutral.100"),
        fg: c("palette.neutral.900"),
        border: c("palette.neutral.300"),
      },
      ghost: {
        bg: c("palette.transparent"),
        "bg-hover": c("palette.neutral.100"),
        "bg-pressed": c("palette.neutral.200"),
        fg: c("palette.neutral.900"),
      },
      danger: {
        bg: c("palette.red.600"),
        "bg-hover": c("palette.red.700"),
        "bg-pressed": c("palette.red.800"),
        fg: c("palette.neutral.0"),
      },
      disabled: {
        bg: c("palette.neutral.100"),
        fg: c("palette.neutral.500"),
        border: c("palette.neutral.200"),
      },
    },
  },
} satisfies TokenGroup;

export const darkColors = {
  color: {
    bg: {
      canvas: c("palette.neutral.950"),
      surface: c("palette.neutral.900"),
    },
    fg: {
      default: c("palette.neutral.50"),
      muted: c("palette.neutral.400"),
      disabled: c("palette.neutral.500"),
      "on-accent": c("palette.neutral.0"),
      link: c("palette.blue.300"),
      "link-hover": c("palette.blue.400"),
    },
    border: {
      default: c("palette.neutral.800"),
      strong: c("palette.neutral.550"),
    },
    field: {
      bg: c("palette.neutral.950"),
      border: c("palette.neutral.700"),
    },
    focus: {
      ring: c("palette.blue.400"),
    },
    icon: {
      accent: c("palette.violet.400"),
    },
    item: {
      "bg-active": c("palette.neutral.800"),
      indicator: c("palette.blue.400"),
    },
    invalid: {
      border: c("palette.red.400"),
      fg: c("palette.red.400"),
    },
    shadow: {
      ambient: c("palette.black.40"),
      key: c("palette.black.60"),
    },
    backdrop: c("palette.black.60"),
    action: {
      primary: {
        bg: c("palette.blue.600"),
        "bg-hover": c("palette.blue.700"),
        "bg-pressed": c("palette.blue.800"),
        fg: c("palette.neutral.0"),
      },
      secondary: {
        bg: c("palette.neutral.850"),
        "bg-hover": c("palette.neutral.800"),
        "bg-pressed": c("palette.neutral.700"),
        fg: c("palette.neutral.50"),
        border: c("palette.neutral.700"),
      },
      ghost: {
        bg: c("palette.transparent"),
        "bg-hover": c("palette.neutral.800"),
        "bg-pressed": c("palette.neutral.700"),
        fg: c("palette.neutral.50"),
      },
      danger: {
        bg: c("palette.red.600"),
        "bg-hover": c("palette.red.700"),
        "bg-pressed": c("palette.red.800"),
        fg: c("palette.neutral.0"),
      },
      disabled: {
        bg: c("palette.neutral.900"),
        fg: c("palette.neutral.500"),
        border: c("palette.neutral.800"),
      },
    },
  },
} satisfies SameShape<typeof lightColors>;
