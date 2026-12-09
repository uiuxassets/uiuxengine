import type { Direction, Orientation } from "./navigation.ts";

/**
 * The bounds a component puts on a number (ADR 0049). A number state has none of its own: the
 * component that needs them takes them as props.
 */
export interface Bounds {
  min: number;
  max: number;
  /** Values are rounded to whole steps from `min`. A step that isn't positive doesn't round. */
  step?: number;
}

/** A value inside its bounds. A `max` below `min` leaves only `min`. */
export function clampValue(value: number, bounds: Pick<Bounds, "min" | "max">): number {
  const { min } = bounds;
  const max = Math.max(min, bounds.max);
  return Math.min(max, Math.max(min, value));
}

/** The number of decimals a step is written with, so whole steps don't gather float error. */
function decimals(step: number): number {
  const [, fraction = ""] = String(step).split(".");
  return fraction.length;
}

/** A value rounded to the nearest whole step from the minimum, then clamped. */
export function snapValue(value: number, bounds: Bounds): number {
  const { min, step } = bounds;
  if (step === undefined || !(step > 0) || !Number.isFinite(step)) return clampValue(value, bounds);
  const snapped = min + Math.round((value - min) / step) * step;
  return clampValue(Number(snapped.toFixed(decimals(step))), bounds);
}

/** A clamped value moved by whole steps, then snapped and clamped again. */
export function stepValue(value: number, bounds: Bounds, steps: number): number {
  const step = bounds.step !== undefined && bounds.step > 0 ? bounds.step : 1;
  return snapValue(clampValue(value, bounds) + steps * step, bounds);
}

/** Which pane a splitter's value sizes: the one before it in reading order, or the one after. */
export type PrimaryPane = "start" | "end";

/**
 * How much a splitter's value changes when its separator moves by `dx` and `dy` CSS pixels, from
 * a drag or a key (ADR 0049). A vertical separator moves sideways and a horizontal one up and
 * down. Moving away from the primary pane grows it. ArrowLeft and ArrowRight follow the visual
 * side, so in right-to-left text the start pane is on the right.
 */
export function splitterDelta(
  state: { orientation: Orientation; direction: Direction; primary: PrimaryPane },
  dx: number,
  dy: number,
): number {
  if (state.orientation === "horizontal") return state.primary === "start" ? dy : -dy;
  const leftIsPrimary = (state.primary === "start") === (state.direction === "ltr");
  return leftIsPrimary ? dx : -dx;
}
