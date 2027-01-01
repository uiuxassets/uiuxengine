import { useSyncExternalStore } from "react";

/** A value the site keeps in localStorage. It is checked every time it's read. */
export interface Setting<T> {
  key: string;
  fallback: T;
  /** The stored text as a value, or `undefined` when it isn't a valid one. */
  parse: (raw: string) => T | undefined;
  /** The value as stored text. A value that serializes like the fallback isn't stored. */
  serialize: (value: T) => string;
}

type Storage = Pick<globalThis.Storage, "getItem" | "setItem" | "removeItem">;

/**
 * The state the site's islands share, which each of them reads and writes here. Storage may be
 * missing or refuse a call, as in some private windows: then values last for the page.
 */
export function createStore(storage: () => Storage | undefined) {
  const values = new Map<string, unknown>();
  const listeners = new Map<string, Set<() => void>>();

  const write = (key: string, text: string | undefined) => {
    try {
      if (text === undefined) storage()?.removeItem(key);
      else storage()?.setItem(key, text);
    } catch {
      // Refused: the value lasts for this page.
    }
  };
  const stored = <T>(setting: Setting<T>, value: T) => {
    const text = setting.serialize(value);
    return text === setting.serialize(setting.fallback) ? undefined : text;
  };
  const notify = (key: string) => {
    for (const listener of listeners.get(key) ?? []) listener();
  };

  /** Reads and checks what's stored, and replaces it when it isn't what the value stores as. */
  const read = <T>(setting: Setting<T>): T => {
    let raw: string | null = null;
    try {
      raw = storage()?.getItem(setting.key) ?? null;
    } catch {
      return setting.fallback;
    }
    const value = raw === null ? setting.fallback : (setting.parse(raw) ?? setting.fallback);
    const text = stored(setting, value);
    if ((raw ?? undefined) !== text) write(setting.key, text);
    return value;
  };

  return {
    get<T>(setting: Setting<T>): T {
      if (!values.has(setting.key)) values.set(setting.key, read(setting));
      return values.get(setting.key) as T;
    },
    set<T>(setting: Setting<T>, value: T): void {
      values.set(setting.key, value);
      write(setting.key, stored(setting, value));
      notify(setting.key);
    },
    subscribe<T>(setting: Setting<T>, listener: () => void): () => void {
      const set = listeners.get(setting.key) ?? new Set();
      listeners.set(setting.key, set);
      set.add(listener);
      return () => set.delete(listener);
    },
    /** Forgets a key another tab changed, so the next read checks it again. */
    changed(key: string): void {
      if (!values.has(key)) return;
      values.delete(key);
      notify(key);
    },
  };
}

export const store = createStore(() => globalThis.localStorage);

/** Follows changes that other tabs make. */
export function followOtherTabs(): void {
  window.addEventListener("storage", (event) => {
    if (event.key) store.changed(event.key);
  });
}

/** A setting's value. While a page hydrates it's the fallback, as on the server. */
export function useSetting<T>(setting: Setting<T>): T {
  return useSyncExternalStore(
    (listener) => store.subscribe(setting, listener),
    () => store.get(setting),
    () => setting.fallback,
  );
}

/** A setting that is one of a list of names. */
function choice<const T extends string>(
  key: string,
  options: readonly T[],
  fallback: T,
): Setting<T> {
  return {
    key,
    fallback,
    parse: (raw) => options.find((option) => option === raw),
    serialize: (value) => value,
  };
}

export const COLOR_MODES = ["system", "light", "dark"] as const;
export const DENSITIES = ["compact", "standard", "comfortable"] as const;
export type ColorMode = (typeof COLOR_MODES)[number];
export type Density = (typeof DENSITIES)[number];

export const colorMode = choice("uiuxengine.color-mode", COLOR_MODES, "system");
export const density = choice("uiuxengine.density", DENSITIES, "standard");

/** Whether the sidebar's sections have their names beside their icons, where there is room. */
export const sectionLabels = choice("uiuxengine.section-labels", ["hidden", "shown"], "hidden");

/** The attribute on the root element that says they do, as CSS reads it. */
export const SECTION_LABELS = "data-section-labels";

/** The panels a person can collapse, in the order they collapse as space shrinks. */
export const PANELS = ["sidebar", "inspector", "bottom"] as const;
export type Panel = (typeof PANELS)[number];

/** What the workbench's bottom panel shows. Only a component with events has them, and only a block its source. */
export const OUTPUT_VIEWS = ["react", "spec", "agent", "events", "source"] as const;
export type OutputView = (typeof OUTPUT_VIEWS)[number];

/**
 * Where the panels stand around the canvas, which is where they and the smallest stage fit. Anywhere
 * else the page is one column (ADR 0069). `shell.css` has the same query.
 */
export const DOCKED = "(min-width: 60em) and (min-height: 30em)";

/** Where the docked sidebar has room for the sections' names. `shell.css` has the same query. */
export const ROOM_FOR_LABELS = "(min-width: 68em) and (min-height: 30em)";

/** What one column shows below the stage, where the inspector and the output take turns. */
export const NARROW_VIEWS = ["inspector", "output"] as const;
export type NarrowView = (typeof NARROW_VIEWS)[number];

/**
 * Which panels are open, the tabs chosen in them, and each panel's preferred size in CSS pixels,
 * or `null` for the default. A tier may hide an open panel, and CSS clamps a size to what fits,
 * without changing this.
 */
export interface Layout {
  panels: Readonly<Record<Panel, boolean>>;
  tabs: Readonly<{ output: OutputView; narrow: NarrowView }>;
  sizes: Readonly<Record<Panel, number | null>>;
}

/**
 * Version 2 adds the tabs and version 3 the sizes. An older layout keeps what it has, and gets
 * the default for the rest.
 */
export const LAYOUT_VERSION = 3;
const LAYOUT_VERSIONS: readonly unknown[] = [1, 2, LAYOUT_VERSION];

const DEFAULT_TABS: Layout["tabs"] = { output: "react", narrow: "inspector" };
export const DEFAULT_SIZES: Layout["sizes"] = { sidebar: null, inspector: null, bottom: null };

/** A stored size: a whole number of CSS pixels, and not more than any screen is wide. */
const isSize = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 10000;

const oneOf = <T extends string>(options: readonly T[], value: unknown, fallback: T): T =>
  options.find((option) => option === value) ?? fallback;

export const layout: Setting<Layout> = {
  key: "uiuxengine.layout",
  fallback: {
    panels: { sidebar: true, inspector: true, bottom: true },
    tabs: DEFAULT_TABS,
    sizes: DEFAULT_SIZES,
  },
  parse(raw) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return undefined;
    }
    const record = parsed as {
      version?: unknown;
      panels?: Record<string, unknown>;
      tabs?: Record<string, unknown>;
      sizes?: Record<string, unknown>;
    } | null;
    if (!LAYOUT_VERSIONS.includes(record?.version) || typeof record?.panels !== "object") {
      return undefined;
    }
    const panels = record.panels ?? {};
    if (!PANELS.every((panel) => typeof panels[panel] === "boolean")) return undefined;
    const tabs = (record.version === 1 ? undefined : record.tabs) ?? {};
    const sizes = (record.version === LAYOUT_VERSION ? record.sizes : undefined) ?? {};
    return {
      panels: Object.fromEntries(PANELS.map((panel) => [panel, panels[panel]])) as Record<
        Panel,
        boolean
      >,
      tabs: {
        output: oneOf(OUTPUT_VIEWS, tabs.output, DEFAULT_TABS.output),
        narrow: oneOf(NARROW_VIEWS, tabs.narrow, DEFAULT_TABS.narrow),
      },
      sizes: Object.fromEntries(
        PANELS.map((panel) => {
          const size = sizes[panel];
          return [panel, isSize(size) ? size : null];
        }),
      ) as Record<Panel, number | null>,
    };
  },
  serialize: (value) =>
    JSON.stringify({
      version: LAYOUT_VERSION,
      panels: value.panels,
      tabs: value.tabs,
      sizes: value.sizes,
    }),
};

/** The attribute on the root element that says a panel is closed, as CSS reads it. */
export const panelAttribute = (panel: Panel) => `data-${panel}-closed`;

/** The custom property on the root element with a panel's preferred size, as CSS reads it. */
export const sizeProperty = (panel: Panel) => `--${panel}-size`;

/**
 * Applies the saved color mode, density, section labels and layout to the root element before the page paints, with
 * the checks `parse` makes. Inlined into every page's head.
 */
export const APPLY_SETTINGS = `try{var l=localStorage,r=document.documentElement,t=l.getItem("${colorMode.key}"),d=l.getItem("${density.key}");if(t==="light"||t==="dark")r.dataset.uiuxColorMode=t;if(d==="compact"||d==="comfortable")r.dataset.uiuxDensity=d;if(l.getItem("${sectionLabels.key}")==="shown")r.setAttribute("${SECTION_LABELS}","");var p=JSON.parse(l.getItem("${layout.key}")||"null");if(p&&${JSON.stringify(LAYOUT_VERSIONS)}.indexOf(p.version)>=0&&p.panels&&${JSON.stringify(PANELS)}.every(function(n){return typeof p.panels[n]==="boolean"})){${JSON.stringify(PANELS)}.forEach(function(n){if(!p.panels[n])r.setAttribute("data-"+n+"-closed","");var s=p.version===${LAYOUT_VERSION}&&p.sizes&&p.sizes[n];if(typeof s==="number"&&s%1===0&&s>0&&s<=10000)r.style.setProperty("--"+n+"-size",s+"px")})}}catch(e){}`;

/** Sets the root element's attributes from the store, now and whenever a setting changes. */
export function applySettings(): void {
  const root = document.documentElement;
  const apply = () => {
    const chosenMode = store.get(colorMode);
    if (chosenMode === "system") delete root.dataset.uiuxColorMode;
    else root.dataset.uiuxColorMode = chosenMode;
    const chosenDensity = store.get(density);
    if (chosenDensity === "standard") delete root.dataset.uiuxDensity;
    else root.dataset.uiuxDensity = chosenDensity;
    root.toggleAttribute(SECTION_LABELS, store.get(sectionLabels) === "shown");
    const { panels, sizes } = store.get(layout);
    for (const panel of PANELS) {
      root.toggleAttribute(panelAttribute(panel), !panels[panel]);
      const size = sizes[panel];
      if (size === null) root.style.removeProperty(sizeProperty(panel));
      else root.style.setProperty(sizeProperty(panel), `${size}px`);
    }
  };
  apply();
  for (const setting of [colorMode, density, sectionLabels, layout] as Setting<unknown>[]) {
    store.subscribe(setting, apply);
  }
}
