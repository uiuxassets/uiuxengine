import type { AgentIndex, RegistryIndex, RegistryItem } from "@uiuxengine/cli";
import type { ComponentContract, SpecNode } from "@uiuxengine/core";

/** What the build reads from the repository and hands to the renderer. */
export interface SiteData {
  /** The Engine version the site documents. */
  version: string;
  /** Released versions with a registry snapshot, oldest first. */
  released: readonly string[];
  /** The registry the site serves at `/r/`: the latest snapshot, or the working one in a preview. */
  registry: { index: RegistryIndex; items: readonly RegistryItem[]; agents: AgentIndex };
  /** Markdown sources, by name: the guides under `content/docs/`, `CHANGELOG.md` and the rest. */
  content: Readonly<Record<string, string>>;
  /** True for a build from definitions that aren't released. Such a build is never deployed. */
  preview: boolean;
  /** Whether the title bar links to accounts (ADR 0056). */
  accounts: boolean;
  /** The Pro items to list, or none (ADR 0059). */
  pro: readonly ProItem[];
  /** What the same catalogue says of the membership, or undefined without one. */
  offer: ProOffer | undefined;
}

/** A year's price before tax, in whole units of each currency. */
export type Price = Readonly<Record<"eur" | "usd", number>>;

/** What the catalogue says besides its items: the prices, and where the live previews are. */
export interface ProOffer {
  prices: Readonly<Record<"solo" | "team", Price>>;
  /** The previews' own origin, such as `https://preview.uiuxengine.com`. */
  previews: string;
}

/**
 * What the site knows of a Pro item: this, and a light and a dark image of it. Its contract is
 * public. Its design and its React source are for members, so the site never has them.
 */
export interface ProItem {
  name: string;
  title: string;
  description: string;
  kind: "block";
  engineRange: string;
  contract: ComponentContract;
  /** A valid spec of the item, which its page starts from. */
  example: SpecNode;
  /** The images' size, in pixels. */
  image: { width: number; height: number };
}

/** The paths that belong to other deployments on the same hostname, where the site has no file. */
export const RESERVED_PATHS = ["/api/", "/account/"] as const;

/** A heading of a page's own, which links go to. */
export interface Heading {
  id: string;
  title: string;
}

export interface Page {
  /** The URL path, starting and ending with `/`, or a file such as `/404.html`. */
  path: string;
  title: string;
  description: string;
  body: React.ReactNode;
  /** Pages that aren't in the sitemap, such as the 404 page. */
  hidden?: boolean;
  /** The title of its tab, when that isn't the page's. */
  tab?: string;
  /** What it is, as search results say, such as `Component` or `Guide`. */
  kind?: string;
  /** The contract it documents, whose props, slots and events search finds. */
  contract?: ComponentContract;
  /**
   * What the page has beside its canvas. Its body is then an island that holds the canvas too: a
   * workbench with an output and an inspector, or the token editor with an inspector.
   */
  panels?: readonly ("inspector" | "bottom")[];
  /** The headings the inspector lists as the page's outline, on pages that are only a canvas. */
  outline?: readonly Heading[];
  /** The headings search finds, when they aren't the outline's. */
  headings?: readonly Heading[];
}

/** A link in the sidebar. */
export interface NavEntry {
  path: string;
  title: string;
}

/** Links in the sidebar's list, in a group that closes when they have a title. */
export interface NavGroup {
  title?: string;
  entries: NavEntry[];
}

/** What the sidebar lists for each section, by the section's path. */
export type SectionLists = Readonly<Record<string, readonly NavGroup[]>>;

/** The sections, in order, with the UI/UX Icons id of each. */
export const SECTIONS = [
  { path: "/", title: "Home", icon: "house" },
  { path: "/docs/", title: "Docs", icon: "book-open" },
  { path: "/components/", title: "Components", icon: "cube" },
  { path: "/blocks/", title: "Blocks", icon: "layers" },
  { path: "/tokens/", title: "Tokens", icon: "palette" },
  { path: "/changelog/", title: "Changelog", icon: "clock" },
] as const;

export type SectionIcon = (typeof SECTIONS)[number]["icon"];

/** The path of the section a page is in, or nothing for a file such as `/404.html`. */
export function sectionOf(path: string): string | undefined {
  if (!path.replace(/#.*$/, "").endsWith("/")) return undefined;
  return (
    SECTIONS.find((section) => section.path !== "/" && path.startsWith(section.path))?.path ?? "/"
  );
}

/**
 * The sidebar's groups of components, by the last segment of each page's path. They are the
 * site's data: contracts get no field that only the documentation reads (ADR 0038).
 */
export const COMPONENT_GROUPS: readonly { title: string; names: readonly string[] }[] = [
  { title: "Actions", names: ["button", "link-button", "link"] },
  { title: "Menus", names: ["menu", "menu-item"] },
  {
    title: "Forms",
    names: [
      "field",
      "input",
      "textarea",
      "select",
      "option",
      "checkbox",
      "segmented-control",
      "segment",
    ],
  },
  {
    title: "Navigation",
    names: [
      "nav",
      "nav-group",
      "nav-item",
      "document-tab-list",
      "document-tab",
      "tab-list",
      "tab",
      "tab-panel",
      "toolbar",
    ],
  },
  { title: "Content", names: ["heading", "text", "badge", "code-block", "disclosure"] },
  { title: "Search", names: ["search-field", "search-list", "search-item"] },
  { title: "Overlays", names: ["dialog", "popover", "tooltip"] },
  { title: "Layout", names: ["stack", "panel", "bar", "splitter"] },
];

/** The group for components that aren't in one yet. A test keeps it empty. */
export const UNGROUPED = "More";

const nameOf = (path: string) => path.split("/").filter(Boolean).at(-1) ?? "";

/** What the sidebar lists for each section. The section's icon opens its own page (ADR 0069). */
export function navigation(pages: readonly Page[]): SectionLists {
  const pagesIn = (section: string) =>
    pages.filter((page) => !page.hidden && sectionOf(page.path) === section);
  const entries = (section: string): NavEntry[] =>
    pagesIn(section).map(({ path, title }) => ({ path, title: path === "/" ? "Home" : title }));
  /** The pages of a section without its own. */
  const below = (section: string) => entries(section).filter(({ path }) => path !== section);
  /** The headings of a section that is one page. */
  const headings = (section: string) =>
    pagesIn(section).flatMap(({ path, headings = [] }) =>
      headings.map(({ id, title }) => ({ path: `${path}#${id}`, title })),
    );
  const components = below("/components/");
  const grouped = new Set(COMPONENT_GROUPS.flatMap((group) => group.names));
  const lists: Record<(typeof SECTIONS)[number]["path"], NavGroup[]> = {
    // The legal pages are in the footer, and in the search.
    "/": [{ entries: entries("/").filter(({ path }) => !path.startsWith("/legal/")) }],
    "/docs/": [{ entries: entries("/docs/") }],
    "/components/": [
      ...COMPONENT_GROUPS.map(({ title, names }) => ({
        title,
        entries: names.flatMap((name) => components.filter(({ path }) => nameOf(path) === name)),
      })),
      { title: UNGROUPED, entries: components.filter(({ path }) => !grouped.has(nameOf(path))) },
    ].filter((group) => group.entries.length > 0),
    "/blocks/": [{ entries: below("/blocks/") }],
    "/tokens/": [{ entries: headings("/tokens/") }],
    "/changelog/": [{ entries: headings("/changelog/") }],
  };
  return lists;
}

/** The page's file in the output: `/docs/` is `docs/index.html`. */
export function fileOf(path: string): string {
  return path.endsWith("/") ? `${path.slice(1)}index.html` : path.slice(1);
}

/** A relative link from one page to a path on the site, so the output works under any base. */
export function href(from: string, to: string): string {
  const directory = from.endsWith("/") ? from : from.slice(0, from.lastIndexOf("/") + 1);
  const up = directory.split("/").filter(Boolean).length;
  const target = to.replace(/^\//, "");
  const link = `${"../".repeat(up)}${target}`;
  return link === "" ? "./" : link;
}
