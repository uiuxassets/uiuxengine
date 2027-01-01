import { renderToStaticMarkup } from "react-dom/server";
import { type Assets, Document } from "./document.tsx";
import { definitionPages } from "./pages/definitions.tsx";
import { guidePages } from "./pages/docs.tsx";
import { homePage } from "./pages/home.tsx";
import { changelogPage, legalPages, notFoundPage, proPage } from "./pages/other.tsx";
import { tokensPage } from "./pages/tokens.tsx";
import type { SearchEntry } from "./search.ts";
import { searchIndex } from "./search-index.ts";
import { navigation, type Page, type SiteData } from "./site.ts";

export type { Assets } from "./document.tsx";
export { fileOf } from "./site.ts";

/** Every page of the site, in sitemap order. */
export function sitePages(data: SiteData): Page[] {
  return [
    homePage(data),
    ...guidePages(data),
    ...definitionPages(data),
    tokensPage(),
    changelogPage(data),
    proPage(data),
    ...legalPages(data),
    notFoundPage(),
  ];
}

/** What the site's search finds, as `search.json` holds it. */
export const siteSearch = (data: SiteData): SearchEntry[] => searchIndex(sitePages(data));

export interface RenderedPage {
  path: string;
  hidden: boolean;
  html: string;
}

export function renderSite(data: SiteData, assets: Assets): RenderedPage[] {
  const pages = sitePages(data);
  const nav = navigation(pages);
  return pages.map((page) => ({
    path: page.path,
    hidden: page.hidden ?? false,
    html: `<!doctype html>${renderToStaticMarkup(<Document page={page} data={data} assets={assets} nav={nav} />)}`,
  }));
}
