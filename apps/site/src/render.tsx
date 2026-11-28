import { renderToStaticMarkup } from "react-dom/server";
import { type Assets, Document } from "./document.tsx";
import { definitionPages } from "./pages/definitions.tsx";
import { guidePages } from "./pages/docs.tsx";
import { homePage } from "./pages/home.tsx";
import { changelogPage, notFoundPage, proPage } from "./pages/other.tsx";
import type { Page, SiteData } from "./site.ts";

export type { Assets } from "./document.tsx";
export { fileOf } from "./site.ts";

/** Every page of the site, in sitemap order. */
export function sitePages(data: SiteData): Page[] {
  return [
    homePage(data),
    ...guidePages(data),
    ...definitionPages(data),
    changelogPage(data),
    proPage(data),
    notFoundPage(),
  ];
}

export interface RenderedPage {
  path: string;
  hidden: boolean;
  html: string;
}

export function renderSite(data: SiteData, assets: Assets): RenderedPage[] {
  return sitePages(data).map((page) => ({
    path: page.path,
    hidden: page.hidden ?? false,
    html: `<!doctype html>${renderToStaticMarkup(<Document page={page} data={data} assets={assets} />)}`,
  }));
}
