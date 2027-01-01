import { type IconComponent, SearchItem, SearchList } from "@uiuxengine/react";
import { IconBookOpen } from "@uiuxicons/react/icons/book-open";
import { IconClock } from "@uiuxicons/react/icons/clock";
import { IconCube } from "@uiuxicons/react/icons/cube";
import { IconHouse } from "@uiuxicons/react/icons/house";
import { IconLayers } from "@uiuxicons/react/icons/layers";
import { IconPalette } from "@uiuxicons/react/icons/palette";
import { useSyncExternalStore } from "react";
import type { SearchEntry } from "../search.ts";
import { SECTIONS, type SectionIcon, sectionOf } from "../site.ts";
import { shellLink } from "../tabs/shell.ts";

const ICONS: Readonly<Record<SectionIcon, IconComponent>> = {
  house: IconHouse,
  "book-open": IconBookOpen,
  cube: IconCube,
  layers: IconLayers,
  palette: IconPalette,
  clock: IconClock,
};

/** The sections with their icons, which stand for them in the sidebar and in results. */
export const sections = SECTIONS.map(({ path, title, icon }) => ({
  path: path as string,
  title,
  icon: ICONS[icon],
}));

interface Index {
  status: "none" | "loading" | "failed" | "ready";
  entries: readonly SearchEntry[];
}

const NONE: Index = { status: "none", entries: [] };
let index = NONE;
const listeners = new Set<() => void>();

const setIndex = (next: Index) => {
  index = next;
  for (const listener of listeners) listener();
};

/** Loads what the site has to find, once, when a search is first used. A failed load can be tried again. */
export async function loadSearch(root: string): Promise<void> {
  if (index.status === "loading" || index.status === "ready") return;
  setIndex({ status: "loading", entries: [] });
  try {
    const response = await fetch(shellLink(root, "/search.json"));
    if (!response.ok) throw new Error(`${response.status}`);
    setIndex({ status: "ready", entries: (await response.json()) as SearchEntry[] });
  } catch {
    setIndex({ status: "failed", entries: [] });
  }
}

/** What there is to find, which is nothing until `loadSearch` has it. */
export const useSearchIndex = (): Index =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => index,
    () => NONE,
  );

const EMPTY: Readonly<Record<Index["status"], string>> = {
  none: "Loading…",
  loading: "Loading…",
  failed: "The search couldn't load. Type again to retry.",
  ready: "No results",
};

/** The icon of the section a page is in. */
const iconOf = (page: string) =>
  ICONS[SECTIONS.find(({ path }) => path === sectionOf(page))?.icon ?? "house"];

/** What tells two results apart: a page's props share its address. */
const keyOf = ({ kind, title, path }: SearchEntry) => `${kind} ${title} ${path}`;

/** Results, as links to where they are, or as choices for `onChoose`. */
export function Results({
  label,
  entries,
  root,
  narrow = false,
  onChoose,
}: {
  label: string;
  entries: readonly SearchEntry[];
  root: string;
  /** Leaves out what kind of page one is, which its icon says, so its whole name fits. */
  narrow?: boolean;
  onChoose?: (entry: SearchEntry) => void;
}) {
  const { status } = useSearchIndex();
  return (
    <SearchList
      accessibleLabel={label}
      emptyText={EMPTY[status]}
      onItemPress={({ value }) => {
        const entry = entries.find((candidate) => keyOf(candidate) === value);
        if (entry) onChoose?.(entry);
      }}
    >
      {entries.map((entry) => (
        <SearchItem
          key={keyOf(entry)}
          value={keyOf(entry)}
          label={entry.title}
          {...(entry.detail === undefined || (narrow && entry.kind === "page")
            ? {}
            : { detail: entry.detail })}
          icon={iconOf(entry.path)}
          {...(onChoose ? {} : { href: shellLink(root, entry.path) })}
        />
      ))}
    </SearchList>
  );
}
