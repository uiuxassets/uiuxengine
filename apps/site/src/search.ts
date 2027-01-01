/** What a search can find: a page, or something with a place of its own on one. */
export type SearchKind = "page" | "heading" | "version" | "prop" | "slot" | "event" | "token";

/** One thing to find, as `search.json` has it. */
export interface SearchEntry {
  kind: SearchKind;
  title: string;
  /** What it is or belongs to, such as `Component` or `Button prop`. */
  detail?: string;
  /** Its path from the site's root, with a `#` when it isn't a page. */
  path: string;
}

/** Among equally good matches, a page comes before its parts. */
const ORDER: readonly SearchKind[] = [
  "page",
  "version",
  "heading",
  "prop",
  "slot",
  "event",
  "token",
];

/** More than anyone reads before typing another letter. */
const MAX_RESULTS = 50;

/** `valueChange` as `value` and `Change`, and `color.bg.canvas` as its three parts. */
const WORD_BREAK = /[^\p{L}\p{N}]+|(?<=[\p{Ll}\p{N}])(?=\p{Lu})/u;

/** How well a name matches, where 0 is best, or nothing when it doesn't. */
function match(title: string, detail: string, words: readonly string[], query: string) {
  const name = title.toLowerCase();
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  const parts = title.split(WORD_BREAK).map((part) => part.toLowerCase());
  if (words.every((word) => parts.some((part) => part.startsWith(word)))) return 2;
  if (words.every((word) => name.includes(word))) return 3;
  const all = `${name} ${detail.toLowerCase()}`;
  if (!words.every((word) => all.includes(word))) return undefined;
  return words.some((word) => name.includes(word)) ? 4 : 5;
}

/**
 * The entries every word of a query is in, best first: the name itself, then names that start with
 * it, names with words that do, names that contain it, and last what belongs to something so named.
 */
export function searchEntries(
  entries: readonly SearchEntry[],
  text: string,
  limit = MAX_RESULTS,
): SearchEntry[] {
  const query = text.trim().toLowerCase().replace(/\s+/g, " ");
  if (query === "") return [];
  const words = query.split(" ");
  return entries
    .flatMap((entry) => {
      const { kind, title, detail = "" } = entry;
      // React calls the event `valueChange` by its prop, `onValueChange`.
      const names = kind === "event" ? [title, `on${title}`] : [title];
      const found = names.flatMap((name) => match(name, detail, words, query) ?? []);
      return found.length > 0 ? [{ entry, rank: Math.min(...found) }] : [];
    })
    .sort((a, b) => a.rank - b.rank || ORDER.indexOf(a.entry.kind) - ORDER.indexOf(b.entry.kind))
    .slice(0, limit)
    .map(({ entry }) => entry);
}
