import { collections } from "@uiuxengine/tokens";
import { designs } from "./definitions.ts";
import type { SearchEntry, SearchKind } from "./search.ts";
import { type Page, sectionOf } from "./site.ts";
import { tokenIndex } from "./workbench/tokens.ts";

/** What `search.json` holds: the pages in order, each followed by what it has. */
export function searchIndex(pages: readonly Page[]): SearchEntry[] {
  return pages
    .filter((page) => !page.hidden)
    .flatMap((page): SearchEntry[] => {
      const { path, contract } = page;
      // The title a tab has, since the home page's own is a sentence.
      const title = path === "/" ? "Home" : page.title;
      const isChangelog = sectionOf(path) === "/changelog/";
      const headings = (page.headings ?? page.outline ?? []).map((heading) => ({
        kind: isChangelog ? ("version" as const) : ("heading" as const),
        title: heading.title,
        detail: title,
        path: `${path}#${heading.id}`,
      }));
      const named = (kind: SearchKind, names: object | undefined, section: string) =>
        Object.keys(names ?? {}).map((name) => ({
          kind,
          title: name,
          detail: `${title} ${kind}`,
          path: `${path}#${section}`,
        }));
      const tokens =
        sectionOf(path) === "/tokens/"
          ? [...tokenIndex(collections, designs.values()).values()].map((token) => ({
              kind: "token" as const,
              title: token.path,
              path: `${path}#${token.path}`,
            }))
          : [];
      return [
        { kind: "page", title, ...(page.kind ? { detail: page.kind } : {}), path },
        ...headings,
        ...named("prop", contract?.props, "props"),
        ...named("slot", contract?.slots, "slots"),
        ...named("event", contract?.events, "events"),
        ...tokens,
      ];
    });
}
