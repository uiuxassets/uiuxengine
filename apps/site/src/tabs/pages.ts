import type { Root } from "react-dom/client";
import { RESERVED_PATHS } from "../site.ts";
import { DOCKED, PANELS, store } from "../store.ts";
import { type ShellState, type ShownPage, shell } from "./shell.ts";
import { addTab, closeTab, keepTab, keptTabs, openTab, type PageTabs } from "./state.ts";

/** A page whose content is in this document, shown or not. */
interface LoadedPage {
  page: ShownPage;
  /** The page's own part of the document: its canvas and its panels. */
  element: HTMLElement;
  documentTitle: string;
  description: string;
  canonical: string;
  /** Its islands, or undefined until it's shown for the first time. */
  roots: Root[] | undefined;
  /** Where its regions were scrolled to, when it was last shown. */
  scrolled: readonly (readonly [Element, number, number])[];
}

const CONTENT = "[data-page]";

const attribute = (from: Document, selector: string, name: string) =>
  from.querySelector(selector)?.getAttribute(name) ?? "";

/** Reads a page from its document, or nothing from a document that isn't one. */
function readPage(from: Document): LoadedPage | undefined {
  const element = from.querySelector<HTMLElement>(CONTENT);
  const { page: path, title, panels = "" } = element?.dataset ?? {};
  if (!element || !path || !title) return undefined;
  const named = panels.split(" ");
  return {
    page: { path, title, panels: PANELS.filter((panel) => named.includes(panel)) },
    element,
    documentTitle: from.title,
    description: attribute(from, 'meta[name="description"]', "content"),
    canonical: attribute(from, 'link[rel="canonical"]', "href"),
    roots: undefined,
    scrolled: [],
  };
}

/** The script and style files a document loads, as addresses. */
const filesOf = (from: Document, base: string): string =>
  [...from.querySelectorAll('script[type="module"][src], link[rel="stylesheet"]')]
    .map((file) => new URL(file.getAttribute("src") ?? file.getAttribute("href") ?? "", base).href)
    .sort()
    .join("\n");

/** The element a page scrolls in: the one around its `main`. */
function canvasOf(element: HTMLElement): Element | undefined {
  let found = element.querySelector("main")?.parentElement;
  while (found && found !== element) {
    if (/auto|scroll/.test(getComputedStyle(found).overflowY)) return found;
    found = found.parentElement;
  }
  return undefined;
}

/**
 * Opens pages in tabs (ADR 0069). Every page is a file with an address of its own. A plain click on
 * a link to one loads that file here and shows its content in the preview tab, and the address, the
 * title and the browser's history follow. What a page's script changed stays while it has a tab:
 * its content leaves the document when another is shown, and returns as it was.
 *
 * Anything unexpected, such as a page that can't be loaded or that was built with other files, is
 * left to the browser, which opens it as it would any link.
 */
export function startPages(hydrate: (container: ParentNode) => Root[]): void {
  const first = readPage(document);
  // The 404 page answers at any address, so it has no tabs.
  if (!first) return;
  const root = new URL(first.element.dataset.root ?? "./", location.href);
  const files = filesOf(document, location.href);
  const docked = matchMedia(DOCKED);

  const loaded = new Map([[first.page.path, first]]);
  /** Where the canvas of a page that has no tab was, for the browser's back button. */
  const left = new Map<string, number>();
  let shown = first;
  let tabs = openTab({ tabs: store.get(keptTabs), active: "", preview: null }, first.page);
  /** The page being loaded. A later one replaces it. */
  let pending: { path: string; keep: boolean } | undefined;

  const state = (): ShellState => ({ page: shown.page, tabs, root: root.pathname });
  const publish = (next: PageTabs) => {
    tabs = next;
    store.set(
      keptTabs,
      tabs.tabs.filter(({ path }) => path !== tabs.preview),
    );
    for (const [path, { roots }] of loaded) {
      if (path === shown.page.path || tabs.tabs.some((tab) => tab.path === path)) continue;
      loaded.delete(path);
      // React can't remove a root while it renders one, and a click may come from inside it.
      setTimeout(() => {
        for (const island of roots ?? []) island.unmount();
      });
    }
    shell.set(state());
  };

  const addressOf = (path: string) => new URL(path.slice(1), root).href;

  /** A page's path from the site's root, or nothing for an address that isn't a page's. */
  const pathOf = (url: URL | Location): string | undefined => {
    if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return undefined;
    const path = `/${url.pathname.slice(root.pathname.length)}`;
    const reserved = RESERVED_PATHS.some((folder) => path.startsWith(folder));
    return path.endsWith("/") && !reserved ? path : undefined;
  };

  const load = async (path: string): Promise<LoadedPage | undefined> => {
    try {
      const response = await fetch(addressOf(path));
      if (!response.ok || !response.headers.get("content-type")?.includes("html")) return undefined;
      const parsed = new DOMParser().parseFromString(await response.text(), "text/html");
      if (filesOf(parsed, response.url) !== files) return undefined;
      const page = readPage(parsed);
      return page?.page.path === path ? page : undefined;
    } catch {
      return undefined;
    }
  };

  /** Puts a page's content in the place of the one that is shown. */
  const swap = (next: LoadedPage) => {
    const canvas = canvasOf(shown.element);
    if (canvas) left.set(shown.page.path, canvas.scrollTop);
    shown.scrolled = [...shown.element.querySelectorAll("*")]
      .filter((element) => element.scrollTop !== 0 || element.scrollLeft !== 0)
      .map((element) => [element, element.scrollLeft, element.scrollTop] as const);
    shown.element.replaceWith(next.element);
    shown = next;
    for (const [element, x, y] of next.scrolled) element.scrollTo(x, y);
    document.title = next.documentTitle;
    document.querySelector('meta[name="description"]')?.setAttribute("content", next.description);
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", next.canonical);
  };

  /**
   * Shows a page, in the place of the tab that is `closing` if there is one, or in a tab of its `own`.
   * `visited` is whether the browser already has the address, as after its back button.
   */
  const show = async (
    path: string,
    {
      closing,
      hash = "",
      own = false,
      visited = false,
    }: { closing?: string; hash?: string; own?: boolean; visited?: boolean } = {},
  ) => {
    const request = { path, keep: false };
    pending = request;
    const next = path === shown.page.path ? shown : (loaded.get(path) ?? (await load(path)));
    if (pending !== request) return;
    pending = undefined;
    if (!next) {
      if (visited) location.reload();
      else location.assign(`${addressOf(path)}${hash}`);
      return;
    }
    loaded.set(path, next);
    if (next !== shown) {
      // The address comes first, because the page's own links and images are relative to it.
      if (!visited) history.pushState(null, "", addressOf(path));
      swap(next);
      if (!next.roots) {
        next.roots = hydrate(next.element);
        const top = visited && !location.hash ? left.get(path) : undefined;
        if (top) canvasOf(next.element)?.scrollTo(0, top);
      }
    }
    const open = closing === undefined ? tabs : closeTab(tabs, closing);
    const opened = (own ? addTab : openTab)(open, next.page);
    publish(request.keep ? keepTab(opened, path) : opened);
    // The browser goes to the heading itself, so that `:target` and `hashchange` work.
    if (hash) location.replace(hash);
    else if (visited && location.hash) {
      document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
    }
    // Focus that was in the page that left goes to the one that came, and any other stays.
    if (document.activeElement === null || document.activeElement === document.body) {
      next.element.querySelector("main")?.focus({ preventScroll: true });
    }
  };

  const keep = (path: string) => {
    if (pending?.path === path) pending.keep = true;
    const next = keepTab(tabs, path);
    if (next !== tabs) publish(next);
  };

  const close = (path: string) => {
    const next = closeTab(tabs, path);
    if (next.active === shown.page.path) publish(next);
    else void show(next.active, { closing: path });
  };

  /** The page a click on a link asks for, when it's a plain click that a tab can answer. */
  const linkOf = (event: MouseEvent) => {
    if (event.defaultPrevented || event.button !== 0) return undefined;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return undefined;
    const link = (event.target as Element | null)?.closest?.("a[href]");
    if (!(link instanceof HTMLAnchorElement) || link.target || link.hasAttribute("download")) {
      return undefined;
    }
    const url = new URL(link.href);
    const path = url.search ? undefined : pathOf(url);
    return path === undefined ? undefined : { path, hash: url.hash };
  };

  document.addEventListener("click", (event) => {
    const link = docked.matches ? linkOf(event) : undefined;
    if (!link) return;
    // A heading of the page that is shown is the browser's to go to.
    if (link.path === shown.page.path && link.hash) return;
    event.preventDefault();
    void show(link.path, { hash: link.hash });
  });
  document.addEventListener("dblclick", (event) => {
    const link = docked.matches ? linkOf(event) : undefined;
    if (link) keep(link.path);
  });
  window.addEventListener("popstate", () => {
    const path = pathOf(location);
    // A change of heading is one too, and needs nothing. A page still loading is no longer wanted.
    if (path === shown.page.path) pending = undefined;
    else if (path) void show(path, { visited: true });
    else location.reload();
  });

  // The shell's own links stay while the address changes, so they stop being relative to it.
  for (const link of document.querySelectorAll<HTMLAnchorElement>("footer a[href]")) {
    link.href = link.getAttribute("href")?.startsWith("#") ? link.hash : link.href;
  }

  shell.start(state(), {
    show: (path) => void show(path),
    add: (path) => void show(path, { own: true }),
    keep,
    close,
  });
  first.roots = hydrate(first.element);
}
