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
  /** Whether the top bar links to accounts (ADR 0056). */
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

/** The sections that have a sidebar of their own. */
export const SECTIONS = ["guides", "components", "blocks", "tokens"] as const;
export type SectionName = (typeof SECTIONS)[number];

/** A heading of a page's own, which its outline links to. */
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
  /** The section the page belongs to, whose links the sidebar shows. */
  section?: SectionName;
  /** The section's own page, such as `/components/`. */
  sectionIndex?: boolean;
  /** Whether `main` has an inspector column next to its content. */
  inspector?: boolean;
  /** Whether the page has a workbench, whose output is in the bottom panel. */
  workbench?: boolean;
  /** The headings the inspector lists as the page's outline, on pages without a workbench. */
  outline?: readonly Heading[];
  /** Links within the page that the sidebar shows, for a section with one page. */
  anchors?: readonly Heading[];
}

/** A link in the sidebar. */
export interface NavEntry {
  path: string;
  title: string;
}

export interface NavGroup {
  title: string;
  entries: NavEntry[];
}

/** The sections in the rail, in order, with the UI/UX Icons id of each. */
export const RAIL = [
  { path: "/", label: "Home", icon: "house" },
  { path: "/docs/", label: "Docs", icon: "book-open" },
  { path: "/components/", label: "Components", icon: "cube" },
  { path: "/blocks/", label: "Blocks", icon: "layers" },
  { path: "/tokens/", label: "Tokens", icon: "palette" },
  { path: "/changelog/", label: "Changelog", icon: "clock" },
] as const;

/** The rail's section a page belongs to, if any. */
export function railSection(path: string): (typeof RAIL)[number] | undefined {
  return RAIL.find((item) => (item.path === "/" ? path === "/" : path.startsWith(item.path)));
}

/**
 * The groups of the components' sidebar, by the last segment of each page's path. They are the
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
  { title: "Overlays", names: ["dialog", "tooltip"] },
  { title: "Layout", names: ["stack", "panel", "bar", "splitter"] },
];

/** The group for components that aren't in one yet. A test keeps it empty. */
export const UNGROUPED = "More";

const nameOf = (path: string) => path.split("/").filter(Boolean).at(-1) ?? "";

/** The sidebar of the page's section: its own page first, then its pages, grouped. */
export function navigation(pages: readonly Page[], page: Page): NavGroup[] {
  const { section } = page;
  if (!section) return [];
  const members = pages.filter((candidate) => candidate.section === section);
  const index = members.find((candidate) => candidate.sectionIndex);
  const entries = members
    .filter((candidate) => !candidate.sectionIndex)
    .map(({ path, title }) => ({ path, title }));
  const overview: NavGroup[] = index
    ? [{ title: "", entries: [{ path: index.path, title: "Overview" }] }]
    : [];
  if (section === "components") {
    const grouped = new Set(COMPONENT_GROUPS.flatMap((group) => group.names));
    const groups = [
      ...COMPONENT_GROUPS.map(({ title, names }) => ({
        title,
        entries: names.flatMap((name) => entries.filter(({ path }) => nameOf(path) === name)),
      })),
      { title: UNGROUPED, entries: entries.filter(({ path }) => !grouped.has(nameOf(path))) },
    ];
    return [...overview, ...groups.filter((group) => group.entries.length > 0)];
  }
  if (section === "tokens" && index?.anchors) {
    return [
      ...overview,
      {
        title: "Collections",
        entries: index.anchors.map(({ id, title }) => ({ path: `${index.path}#${id}`, title })),
      },
    ];
  }
  const titles: Record<SectionName, string> = {
    guides: "Guides",
    components: "Components",
    blocks: "Blocks",
    tokens: "Tokens",
  };
  return [...overview, ...(entries.length > 0 ? [{ title: titles[section], entries }] : [])];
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
