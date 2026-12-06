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

export const THEMES = ["system", "light", "dark"] as const;
export const DENSITIES = ["compact", "standard", "comfortable"] as const;
export type Theme = (typeof THEMES)[number];
export type Density = (typeof DENSITIES)[number];

export const theme = choice("uiuxengine.theme", THEMES, "system");
export const density = choice("uiuxengine.density", DENSITIES, "standard");

/** The panels a person can collapse, in the order they collapse as space shrinks. */
export const PANELS = ["sidebar", "inspector", "bottom"] as const;
export type Panel = (typeof PANELS)[number];

/** Which panels are open. A tier may hide an open panel without changing this. */
export interface Layout {
  panels: Readonly<Record<Panel, boolean>>;
}

export const LAYOUT_VERSION = 1;

export const layout: Setting<Layout> = {
  key: "uiuxengine.layout",
  fallback: { panels: { sidebar: true, inspector: true, bottom: true } },
  parse(raw) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return undefined;
    }
    const record = parsed as { version?: unknown; panels?: Record<string, unknown> } | null;
    if (record?.version !== LAYOUT_VERSION || typeof record.panels !== "object") return undefined;
    const panels = record.panels ?? {};
    if (!PANELS.every((panel) => typeof panels[panel] === "boolean")) return undefined;
    return {
      panels: Object.fromEntries(PANELS.map((panel) => [panel, panels[panel]])) as Record<
        Panel,
        boolean
      >,
    };
  },
  serialize: (value) => JSON.stringify({ version: LAYOUT_VERSION, panels: value.panels }),
};

/** The attribute on the root element that says a panel is closed, as CSS reads it. */
export const panelAttribute = (panel: Panel) => `data-${panel}-closed`;

/**
 * Applies the saved theme, density and layout to the root element before the page paints, with
 * the checks `parse` makes. Inlined into every page's head.
 */
export const APPLY_SETTINGS = `try{var l=localStorage,r=document.documentElement,t=l.getItem("${theme.key}"),d=l.getItem("${density.key}");if(t==="light"||t==="dark")r.dataset.theme=t;if(d==="compact"||d==="comfortable")r.dataset.density=d;var p=JSON.parse(l.getItem("${layout.key}")||"null");if(p&&p.version===${LAYOUT_VERSION}&&p.panels&&${JSON.stringify(PANELS)}.every(function(n){return typeof p.panels[n]==="boolean"})){${JSON.stringify(PANELS)}.forEach(function(n){if(!p.panels[n])r.setAttribute("data-"+n+"-closed","")})}}catch(e){}`;

/** Sets the root element's attributes from the store, now and whenever a setting changes. */
export function applySettings(): void {
  const root = document.documentElement;
  const apply = () => {
    const chosenTheme = store.get(theme);
    if (chosenTheme === "system") delete root.dataset.theme;
    else root.dataset.theme = chosenTheme;
    const chosenDensity = store.get(density);
    if (chosenDensity === "standard") delete root.dataset.density;
    else root.dataset.density = chosenDensity;
    const { panels } = store.get(layout);
    for (const panel of PANELS) root.toggleAttribute(panelAttribute(panel), !panels[panel]);
  };
  apply();
  for (const setting of [theme, density, layout] as Setting<unknown>[]) {
    store.subscribe(setting, apply);
  }
}
