import { createTokenResolver } from "./resolve.ts";
import type { ColorValue, TokenCollection } from "./types.ts";

/** A foreground the Engine draws on a background, and the WCAG ratio it must reach. */
export interface ContrastPair {
  foreground: string;
  background: string;
  /** 4.5 for text, 3 for strokes and indicators. */
  minimum: number;
}

const text: [foreground: string, background: string][] = [
  ["color.fg.default", "color.bg.canvas"],
  ["color.fg.default", "color.bg.surface"],
  ["color.fg.muted", "color.bg.surface"],
  ["color.fg.default", "color.field.bg"],
  // A field's placeholder.
  ["color.fg.muted", "color.field.bg"],
  ["color.fg.default", "color.item.bg-active"],
  ["color.invalid.fg", "color.bg.canvas"],
  ["color.invalid.fg", "color.bg.surface"],
  ["color.fg.link", "color.bg.canvas"],
  ["color.fg.link", "color.bg.surface"],
  ["color.fg.link-hover", "color.bg.canvas"],
  ["color.fg.link-hover", "color.bg.surface"],
];
for (const variant of ["primary", "secondary", "ghost", "danger"]) {
  for (const state of ["bg", "bg-hover", "bg-pressed"]) {
    const background =
      variant === "ghost" && state === "bg"
        ? "color.bg.surface"
        : `color.action.${variant}.${state}`;
    text.push([`color.action.${variant}.fg`, background]);
  }
}

const indicators: [indicator: string, background: string][] = [
  ["color.border.strong", "color.bg.surface"],
  ["color.invalid.border", "color.bg.surface"],
  ["color.item.indicator", "color.bg.surface"],
  ["color.item.indicator", "color.item.bg-active"],
];

/** The color pairs the Engine's components draw, each with the WCAG AA minimum it must meet. */
export const contrastPairs: readonly ContrastPair[] = [
  ...text.map(([foreground, background]) => ({ foreground, background, minimum: 4.5 })),
  ...indicators.map(([foreground, background]) => ({ foreground, background, minimum: 3 })),
];

function luminance({ components }: ColorValue): number {
  const [r, g, b] = components.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The WCAG 2 contrast ratio of two opaque colors, from 1 to 21. Alpha is ignored. */
export function contrastRatio(a: ColorValue, b: ColorValue): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

export interface ContrastProblem extends ContrastPair {
  /** The color mode. */
  mode: string;
  ratio: number;
}

/** Every pair below its minimum, in every color mode. Absent pairs are skipped. */
export function contrastProblems(
  collections: readonly TokenCollection[],
  pairs: readonly ContrastPair[] = contrastPairs,
): ContrastProblem[] {
  const colorMode = collections.find((collection) => collection.id === "color-mode");
  if (!colorMode) return [];
  const resolver = createTokenResolver(collections);
  const color = (path: string, mode: string) =>
    resolver.resolve(path, { "color-mode": mode }).value as ColorValue;
  const present = pairs.filter(
    ({ foreground, background }) =>
      resolver.collectionOf(foreground) !== undefined &&
      resolver.collectionOf(background) !== undefined,
  );
  const problems: ContrastProblem[] = [];
  for (const mode of colorMode.modes) {
    for (const pair of present) {
      const ratio = contrastRatio(color(pair.foreground, mode), color(pair.background, mode));
      if (ratio < pair.minimum) problems.push({ ...pair, mode, ratio });
    }
  }
  return problems;
}
