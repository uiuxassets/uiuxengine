import type { AgentIndex, RegistryIndex, RegistryItem } from "@uiuxengine/cli";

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
}

/** The groups of the workspace's sidebar, in the order it shows them. */
export const SECTIONS = ["guides", "components", "blocks", "tokens"] as const;
export type SectionName = (typeof SECTIONS)[number];

export interface Page {
  /** The URL path, starting and ending with `/`, or a file such as `/404.html`. */
  path: string;
  title: string;
  description: string;
  body: React.ReactNode;
  /** Pages that aren't in the sitemap, such as the 404 page. */
  hidden?: boolean;
  /** The sidebar group the page belongs to. Pages with one are laid out as a workspace. */
  section?: SectionName;
  /** The group's own page, such as `/components/`, which its heading links to. */
  sectionIndex?: boolean;
  /** Whether `main` has an inspector column next to its content. */
  inspector?: boolean;
}

/** A link in the sidebar. */
export interface NavEntry {
  path: string;
  title: string;
}

export interface NavGroup {
  section: SectionName;
  title: string;
  /** The group's own page, when it has one. */
  path?: string;
  entries: NavEntry[];
}

const SECTION_TITLES: Record<SectionName, string> = {
  guides: "Guides",
  components: "Components",
  blocks: "Blocks",
  tokens: "Tokens",
};

/** The sidebar: every page with a section, grouped, in page order. */
export function navigation(pages: readonly Page[]): NavGroup[] {
  return SECTIONS.map((section) => {
    const members = pages.filter((page) => page.section === section);
    const index = members.find((page) => page.sectionIndex);
    const group: NavGroup = {
      section,
      title: SECTION_TITLES[section],
      entries: members
        .filter((page) => !page.sectionIndex)
        .map(({ path, title }) => ({ path, title })),
    };
    if (index) group.path = index.path;
    return group;
  }).filter((group) => group.entries.length > 0 || group.path !== undefined);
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
