import { useMemo, useSyncExternalStore } from "react";
import type { Panel } from "../store.ts";
import { type PageTabs, startTabs } from "./state.ts";

/** What the shell needs to know of the page that is shown. */
export interface ShownPage {
  /** Its path from the site's root. */
  path: string;
  /** Its tab's title. */
  title: string;
  /** The panels it has beside the canvas. */
  panels: readonly Panel[];
}

export interface ShellState {
  page: ShownPage;
  tabs: PageTabs;
  /**
   * The site's root, as links start with it: relative to the page in the HTML, and absolute once
   * the script runs, because the address then changes under links that stay.
   */
  root: string;
}

/** What the HTML of a page says of it, which its islands start from. */
export type ShellStart = Pick<ShellState, "page" | "root">;

export interface ShellActions {
  /** Shows a page that is open, or opens it. */
  show(path: string): void;
  /** Shows a page in a kept tab of its own. */
  add(path: string): void;
  keep(path: string): void;
  close(path: string): void;
}

const NO_ACTIONS: ShellActions = { show() {}, add() {}, keep() {}, close() {} };

let state: ShellState | undefined;
let actions = NO_ACTIONS;
const listeners = new Set<() => void>();

/** The shell's state, which only `pages.ts` sets. It's undefined on a page without tabs. */
export const shell = {
  start(initial: ShellState, handlers: ShellActions): void {
    state = initial;
    actions = handlers;
  },
  set(next: ShellState): void {
    state = next;
    for (const listener of listeners) listener();
  },
};

export const showPage = (path: string) => actions.show(path);
export const addPage = (path: string) => actions.add(path);
export const keepPage = (path: string) => actions.keep(path);
export const closePage = (path: string) => actions.close(path);

/** Keeps the page that is shown, because a person changed something in it. */
export function keepShownPage(): void {
  if (state) actions.keep(state.page.path);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The shell's state. While the page hydrates it's what the HTML says, as on the server. */
export function useShell(start: ShellStart): ShellState {
  const { page, root } = start;
  // biome-ignore lint/correctness/useExhaustiveDependencies: an island's props never change
  const initial = useMemo<ShellState>(() => ({ page, root, tabs: startTabs(page) }), []);
  return useSyncExternalStore(
    subscribe,
    () => state ?? initial,
    () => initial,
  );
}

/** A link from the shell to a path on the site. */
export const shellLink = (root: string, path: string) => `${root}${path.slice(1)}` || "./";
