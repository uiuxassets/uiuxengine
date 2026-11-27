import { alias } from "./helpers.ts";
import type { PrimitiveTokenPath, SameShape } from "./theme.ts";
import type { TokenGroup } from "./types.ts";

type Size = PrimitiveTokenPath & `size.${string}`;

const d = (path: Size) => alias("dimension", path);

interface Scale {
  height: [Size, Size, Size];
  paddingX: [Size, Size, Size];
  gap: [Size, Size, Size];
  fontSize: [Size, Size, Size];
  lineHeight: [Size, Size, Size];
  iconSize: [Size, Size, Size];
}

/** Builds the density tokens for the `sm`, `md` and `lg` control sizes. */
function density(scale: Scale) {
  const bySize = (values: [Size, Size, Size]) => ({
    sm: d(values[0]),
    md: d(values[1]),
    lg: d(values[2]),
  });
  return {
    control: {
      height: bySize(scale.height),
      "padding-x": bySize(scale.paddingX),
      gap: bySize(scale.gap),
      "font-size": bySize(scale.fontSize),
      "line-height": bySize(scale.lineHeight),
    },
    icon: {
      size: bySize(scale.iconSize),
    },
  } satisfies TokenGroup;
}

export const standardDensity = density({
  height: ["size.28", "size.32", "size.40"],
  paddingX: ["size.10", "size.12", "size.16"],
  gap: ["size.6", "size.6", "size.8"],
  fontSize: ["size.13", "size.14", "size.16"],
  lineHeight: ["size.18", "size.20", "size.24"],
  iconSize: ["size.16", "size.16", "size.20"],
});

/** Compact controls stay at least 24 px high to meet the WCAG 2.2 target size minimum. */
export const compactDensity = density({
  height: ["size.24", "size.28", "size.32"],
  paddingX: ["size.6", "size.8", "size.10"],
  gap: ["size.4", "size.4", "size.6"],
  fontSize: ["size.12", "size.13", "size.13"],
  lineHeight: ["size.16", "size.18", "size.18"],
  iconSize: ["size.14", "size.16", "size.16"],
}) satisfies SameShape<typeof standardDensity>;

export const comfortableDensity = density({
  height: ["size.32", "size.40", "size.48"],
  paddingX: ["size.12", "size.16", "size.20"],
  gap: ["size.6", "size.8", "size.8"],
  fontSize: ["size.14", "size.16", "size.16"],
  lineHeight: ["size.20", "size.24", "size.24"],
  iconSize: ["size.16", "size.20", "size.20"],
}) satisfies SameShape<typeof standardDensity>;
