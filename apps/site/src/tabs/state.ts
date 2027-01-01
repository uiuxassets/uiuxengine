import type { Setting } from "../store.ts";

/** A page that is open in a tab. */
export interface PageTab {
  /** The page's path from the site's root, such as `/components/button/`. */
  path: string;
  title: string;
}

/**
 * The open pages, in the order of their tabs (ADR 0069). At most one is a preview, which the next
 * page opened replaces.
 */
export interface PageTabs {
  tabs: readonly PageTab[];
  active: string;
  preview: string | null;
}

/** What is left when every tab is closed. */
export const HOME: PageTab = { path: "/", title: "Home" };

/** One page, as a preview: what a visit starts with. */
export const startTabs = (page: PageTab): PageTabs => ({
  tabs: [page],
  active: page.path,
  preview: page.path,
});

/**
 * Shows a page. One that is open already keeps its tab. Another takes the preview's place, or a new
 * tab after the active one when there is no preview.
 */
export function openTab(state: PageTabs, page: PageTab): PageTabs {
  if (state.tabs.some(({ path }) => path === page.path)) return { ...state, active: page.path };
  const replaced = state.tabs.findIndex(({ path }) => path === state.preview);
  const after = state.tabs.findIndex(({ path }) => path === state.active);
  const tabs = [...state.tabs];
  if (replaced >= 0) tabs[replaced] = page;
  else tabs.splice(after < 0 ? tabs.length : after + 1, 0, page);
  return { tabs, active: page.path, preview: page.path };
}

/** Shows a page in a kept tab of its own, after the active one. The preview stays. */
export function addTab(state: PageTabs, page: PageTab): PageTabs {
  if (state.tabs.some(({ path }) => path === page.path)) {
    return keepTab({ ...state, active: page.path }, page.path);
  }
  const after = state.tabs.findIndex(({ path }) => path === state.active);
  const tabs = [...state.tabs];
  tabs.splice(after < 0 ? tabs.length : after + 1, 0, page);
  return { ...state, tabs, active: page.path };
}

/** Keeps a preview, so the next page opens beside it. */
export function keepTab(state: PageTabs, path: string): PageTabs {
  return state.preview === path ? { ...state, preview: null } : state;
}

/** Closes a tab. The one after it is shown instead, or else the one before, or else Home. */
export function closeTab(state: PageTabs, path: string): PageTabs {
  const index = state.tabs.findIndex((tab) => tab.path === path);
  if (index < 0) return state;
  const tabs = state.tabs.filter((tab) => tab.path !== path);
  const next = tabs[index] ?? tabs.at(-1);
  if (!next) return startTabs(HOME);
  return {
    tabs,
    active: state.active === path ? next.path : state.active,
    preview: state.preview === path ? null : state.preview,
  };
}

/** More tabs than anyone keeps, so that what's stored has an end. */
const MAX_KEPT = 50;

const isTab = (value: unknown): value is PageTab => {
  const { path, title } = (value ?? {}) as Partial<PageTab>;
  return (
    typeof path === "string" &&
    /^\/([a-z0-9-]+\/)*$/.test(path) &&
    typeof title === "string" &&
    title.length > 0 &&
    title.length <= 200
  );
};

/** The kept tabs, for the next visit. A preview isn't one. */
export const keptTabs: Setting<readonly PageTab[]> = {
  key: "uiuxengine.tabs",
  fallback: [],
  parse(raw) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return undefined;
    }
    if (!Array.isArray(parsed) || parsed.length > MAX_KEPT || !parsed.every(isTab))
      return undefined;
    if (new Set(parsed.map(({ path }) => path)).size !== parsed.length) return undefined;
    return parsed.map(({ path, title }) => ({ path, title }));
  },
  serialize: (tabs) => JSON.stringify(tabs.slice(0, MAX_KEPT)),
};
