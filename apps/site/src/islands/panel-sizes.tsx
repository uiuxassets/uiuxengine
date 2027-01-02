import { Splitter } from "@uiuxengine/react";
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { layout, PANELS, type Panel, store, useSetting } from "../store.ts";

/** The element each panel toggle controls, and each Splitter resizes. */
export const PANEL_IDS: Readonly<Record<Panel, string>> = {
  sidebar: "sidebar",
  inspector: "inspector",
  bottom: "bottom-panel",
};

/** How far one press under View moves a panel, in CSS pixels. */
export const SIZE_STEP = 48;

const SPLITTERS: Readonly<
  Record<Panel, { label: string; orientation: "vertical" | "horizontal"; primary: "start" | "end" }>
> = {
  sidebar: { label: "Resize sidebar", orientation: "vertical", primary: "start" },
  inspector: { label: "Resize inspector", orientation: "vertical", primary: "end" },
  bottom: { label: "Resize output", orientation: "horizontal", primary: "end" },
};

/** A panel's size as laid out, and the bounds CSS clamps its preferred size to. */
export interface PanelExtent {
  size: number;
  min: number;
  max: number;
  /** How much of each is the names of the sidebar's sections, which its preferred size leaves out. */
  extra: number;
}

function lengthOf(style: CSSStyleDeclaration, property: string): number {
  const value = Number.parseFloat(style.getPropertyValue(property));
  return Number.isFinite(value) ? value : 0;
}

/**
 * A panel's extent, or `null` where it can't be resized: where it's closed, where the tier hides
 * it or doesn't dock it, and on pages without its Splitter. The bounds are registered custom
 * properties on the panel, which CSS computes to pixels.
 */
export function measurePanel(panel: Panel): PanelExtent | null {
  const element = document.getElementById(PANEL_IDS[panel]);
  const splitter = document.querySelector(`[data-resizes="${panel}"]`);
  if (!element || !splitter || splitter.getClientRects().length === 0) return null;
  const style = getComputedStyle(element);
  const min = Math.round(lengthOf(style, `--${panel}-min`));
  const max = Math.max(min, Math.floor(lengthOf(style, `--${panel}-max`)));
  const box = element.getBoundingClientRect();
  return {
    size: Math.round(panel === "bottom" ? box.height : box.width),
    min,
    max,
    extra: extraOf(panel),
  };
}

/**
 * What a panel is wider by than its preferred size: the sidebar by the names of its sections, while
 * they are shown (ADR 0069).
 */
function extraOf(panel: Panel): number {
  const element = document.getElementById(PANEL_IDS[panel]);
  return element ? Math.round(lengthOf(getComputedStyle(element), `--${panel}-extra`)) : 0;
}

/** Stores a panel's size as its preferred one, or `null` for the default. */
export function setPanelSize(panel: Panel, size: number | null): void {
  const current = store.get(layout);
  const next = size === null ? null : Math.round(size) - extraOf(panel);
  if (current.sizes[panel] === next) return;
  store.set(layout, { ...current, sizes: { ...current.sizes, [panel]: next } });
}

export function resetPanelSizes(): void {
  const current = store.get(layout);
  store.set(layout, {
    ...current,
    sizes: Object.fromEntries(PANELS.map((panel) => [panel, null])) as Record<Panel, null>,
  });
}

/** A panel's extent, measured again whenever it, main or the window changes size. */
export function useExtent(panel: Panel): PanelExtent | null {
  const [extent, setExtent] = useState<PanelExtent | null>(null);
  const measure = useCallback(
    () =>
      setExtent((current) => {
        const next = measurePanel(panel);
        const same =
          current !== null &&
          next !== null &&
          current.size === next.size &&
          current.min === next.min &&
          current.max === next.max &&
          current.extra === next.extra;
        return same || current === next ? current : next;
      }),
    [panel],
  );
  // Before the paint, so that what opens with a panel's size shows it at once. The Splitters
  // appear only when their island is ready, which is after this, so the effect measures again.
  useLayoutEffect(measure, [measure]);
  useEffect(() => {
    measure();
    const observer = new ResizeObserver(measure);
    for (const id of [PANEL_IDS[panel], "main"]) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
    observer.observe(document.documentElement);
    const unsubscribe = store.subscribe(layout, measure);
    return () => {
      observer.disconnect();
      unsubscribe();
    };
  }, [panel, measure]);
  return extent;
}

/**
 * The Splitter over a panel's edge where the shell docks it (ADR 0049). Its value is the panel's
 * preferred size, or the size it has when there's none, so a stored size wider than the window
 * allows is shown clamped and comes back when the window widens.
 */
export function PanelSplitter({ panel }: { panel: Panel }) {
  const { sizes } = useSetting(layout);
  const extent = useExtent(panel);
  const { label, orientation, primary } = SPLITTERS[panel];
  const min = extent?.min ?? 0;
  const max = extent?.max ?? 0;
  const preferred = sizes[panel];
  const value = preferred === null ? (extent?.size ?? 0) : preferred + (extent?.extra ?? 0);
  const shown = Math.min(Math.max(value, min), Math.max(min, max));
  return (
    <Splitter
      className={`panel-splitter panel-splitter-${panel} needs-script`}
      data-resizes={panel}
      accessibleLabel={label}
      aria-controls={PANEL_IDS[panel]}
      orientation={orientation}
      primary={primary}
      min={min}
      max={max}
      step={8}
      value={value}
      valueText={`${Math.round(shown)} pixels`}
      onValueChange={({ value: next }) => setPanelSize(panel, next)}
    />
  );
}
