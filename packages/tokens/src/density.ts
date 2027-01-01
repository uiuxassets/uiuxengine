import { alias } from "./helpers.ts";
import type { PrimitiveTokenPath } from "./primitives.ts";
import type { SameShape, TokenGroup } from "./types.ts";

type Size = PrimitiveTokenPath & `size.${string}`;

const d = (path: Size) => alias("dimension", path);

/** Font size and line height pairs, smallest first. Every density uses seven in a row. */
export const typeRamp: readonly (readonly [Size, Size])[] = [
  ["size.11", "size.16"],
  ["size.12", "size.16"],
  ["size.13", "size.18"],
  ["size.14", "size.20"],
  ["size.16", "size.24"],
  ["size.18", "size.24"],
  ["size.20", "size.28"],
  ["size.24", "size.32"],
  ["size.28", "size.36"],
];

export const typeSteps = ["xs", "sm", "md", "lg", "xl", "2xl", "3xl"] as const;

interface Scale {
  height: [Size, Size, Size];
  paddingX: [Size, Size, Size];
  /** The padding on a side that starts or ends with an icon: `(height - iconSize) / 2`. */
  paddingIcon: [Size, Size, Size];
  gap: [Size, Size, Size];
  iconSize: [Size, Size, Size];
  /** The space between components, where `gap` is the space inside one. */
  layoutGap: [Size, Size, Size];
  /** Where the density's `xs` sits in `typeRamp`. */
  typeOffset: number;
}

type Steps = Record<(typeof typeSteps)[number], ReturnType<typeof d>>;

/** The density's font sizes and line heights: `typeRamp` from its offset. */
function fonts(offset: number) {
  const step = (field: 0 | 1) =>
    Object.fromEntries(
      typeSteps.map((name, index) => {
        const pair = typeRamp[offset + index];
        if (!pair) throw new Error(`The type ramp has no step ${offset + index}.`);
        return [name, d(pair[field])];
      }),
    ) as Steps;
  return { size: step(0), "line-height": step(1) };
}

/** Builds the density tokens for the `sm`, `md` and `lg` control sizes, and the type ramp. */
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
      "padding-icon": bySize(scale.paddingIcon),
      gap: bySize(scale.gap),
    },
    font: fonts(scale.typeOffset),
    icon: {
      size: bySize(scale.iconSize),
    },
    layout: {
      gap: bySize(scale.layoutGap),
    },
  } satisfies TokenGroup;
}

export const standardDensity = density({
  height: ["size.24", "size.28", "size.32"],
  paddingX: ["size.6", "size.8", "size.10"],
  paddingIcon: ["size.5", "size.6", "size.7"],
  gap: ["size.4", "size.5", "size.6"],
  iconSize: ["size.14", "size.16", "size.18"],
  layoutGap: ["size.8", "size.12", "size.16"],
  typeOffset: 1,
});

/** A small compact control is 20 px high, the least any control may be (`MIN_CONTROL_HEIGHT`). */
export const compactDensity = density({
  height: ["size.20", "size.24", "size.28"],
  paddingX: ["size.4", "size.6", "size.8"],
  paddingIcon: ["size.4", "size.5", "size.6"],
  gap: ["size.2", "size.3", "size.4"],
  iconSize: ["size.12", "size.14", "size.16"],
  layoutGap: ["size.4", "size.8", "size.12"],
  typeOffset: 0,
}) satisfies SameShape<typeof standardDensity>;

export const comfortableDensity = density({
  height: ["size.28", "size.32", "size.36"],
  paddingX: ["size.8", "size.10", "size.12"],
  paddingIcon: ["size.6", "size.7", "size.8"],
  gap: ["size.5", "size.6", "size.7"],
  iconSize: ["size.16", "size.18", "size.20"],
  layoutGap: ["size.12", "size.16", "size.20"],
  typeOffset: 2,
}) satisfies SameShape<typeof standardDensity>;
