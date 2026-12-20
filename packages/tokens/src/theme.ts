import { alias, text, withKey } from "./helpers.ts";
import type { primitiveTokens } from "./primitives.ts";
import type { Token, TokenGroup, TokenPaths } from "./types.ts";

export type PrimitiveTokenPath = TokenPaths<typeof primitiveTokens>;

/** Requires a mode to define exactly the same token paths as the reference mode. */
export type SameShape<T> = {
  [K in keyof T]: T[K] extends Token ? Token : SameShape<T[K]>;
};

const c = (path: PrimitiveTokenPath) => alias("color", path);
const d = (path: PrimitiveTokenPath) => alias("dimension", path);

export const lightTheme = {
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
      strong: c("palette.neutral.500"),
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
  radius: {
    control: d("size.6"),
    "control-inner": d("size.4"),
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
    },
  },
  icon: {
    variant: withKey(
      text("line", "Default UI/UX Icons variant for every icon that doesn't set one."),
      "icon.style",
    ),
    weight: text("regular", "Default UI/UX Icons weight for every icon that doesn't set one."),
  },
} satisfies TokenGroup;

export const darkTheme = {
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
      strong: c("palette.neutral.500"),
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
        bg: c("palette.neutral.900"),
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
        bg: c("palette.neutral.800"),
        fg: c("palette.neutral.500"),
        border: c("palette.neutral.800"),
      },
    },
  },
  radius: {
    control: d("size.6"),
    "control-inner": d("size.4"),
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
    },
  },
  icon: {
    variant: withKey(
      text("line", "Default UI/UX Icons variant for every icon that doesn't set one."),
      "icon.style",
    ),
    weight: text("regular", "Default UI/UX Icons weight for every icon that doesn't set one."),
  },
} satisfies SameShape<typeof lightTheme>;
