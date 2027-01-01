import { Bar, Link, Panel, Text } from "@uiuxengine/react";
import { REPOSITORY_URL, SITE_URL } from "./config.ts";
import { Island } from "./island.tsx";
import { PANEL_IDS } from "./islands/panel-sizes.tsx";
import { RESTORE_LIST } from "./islands/sidebar.tsx";
import { APPLY_TOKENS } from "./islands/token-store.ts";
import { type Heading, href, type Page, type SectionLists, type SiteData } from "./site.ts";
import { APPLY_SETTINGS } from "./store.ts";
import type { ShellStart, ShownPage } from "./tabs/shell.ts";

/** The client bundle's files, as paths from the site's root. */
export interface Assets {
  scripts: readonly string[];
  styles: readonly string[];
}

/**
 * Runs at the end of the shell, once its regions are laid out: restores where the section's list was
 * scrolled to, then scrolls the current link into view if it isn't, and saves the position as the
 * list scrolls and the page is left. The sidebar asks for the same with an event when it lists another section. Storage that
 * throws leaves the list at the top.
 */
export const RESTORE_SIDEBAR = `(() => {
  const sidebar = document.getElementById("sidebar");
  const key = (list) => "uiuxengine.sidebar:" + list.dataset.section;
  const save = (list, area) => {
    try {
      sessionStorage.setItem(key(list), String(area.scrollTop));
    } catch {}
  };
  const find = () => {
    const list = sidebar.querySelector("[data-section]");
    let area = list && list.querySelector("nav");
    while (area && !/auto|scroll/.test(getComputedStyle(area).overflowY)) area = area.parentElement;
    return area && list.contains(area) ? [list, area] : [];
  };
  const restore = () => {
    const [list, area] = find();
    if (!area) return;
    try {
      const top = Number(sessionStorage.getItem(key(list)));
      if (top > 0) area.scrollTop = top;
    } catch {}
    const current = list.querySelector('[aria-current="page"]');
    if (!current) return;
    const link = current.getBoundingClientRect();
    const box = area.getBoundingClientRect();
    if (link.top < box.top || link.bottom > box.bottom) {
      area.scrollTop += link.top - box.top - (box.height - link.height) / 2;
    }
  };
  restore();
  sidebar.addEventListener("${RESTORE_LIST}", restore);
  sidebar.addEventListener("scroll", ({ target }) => {
    const list = target.closest("[data-section]");
    if (list) save(list, target);
  }, true);
  addEventListener("pagehide", () => {
    const [list, area] = find();
    if (area) save(list, area);
  });
})();`;

/** A guide's headings, in the inspector's place. */
function Outline({ headings }: { headings: readonly Heading[] }) {
  return (
    <aside className="inspector" id={PANEL_IDS.inspector} aria-labelledby="outline-title">
      <Panel bar={<Bar start={<Text id="outline-title" text="On this page" weight="strong" />} />}>
        <ul className="outline">
          {headings.map((heading) => (
            <li key={heading.id}>
              <Link href={`#${heading.id}`} label={heading.title} tone="muted" />
            </li>
          ))}
        </ul>
      </Panel>
      <Island name="panelSplitter" props={{ panel: "inspector" }} className="contents" />
    </aside>
  );
}

/** The status bar: the version and what it promises, and the links every page has. */
function StatusBar({ data, link }: { data: SiteData; link: (to: string) => string }) {
  const links = [
    { label: "Registry", to: link("/docs/registry/") },
    { label: "llms.txt", to: link("/llms.txt") },
    { label: "Legal", to: link("/legal/") },
    { label: "Security", to: `${REPOSITORY_URL}/blob/main/SECURITY.md` },
    { label: "Pro", to: link("/pro/") },
    { label: "Privacy", to: link("/legal/privacy/") },
    { label: "GitHub", to: REPOSITORY_URL },
  ];
  return (
    <footer className="status-bar">
      <div className="status-version">
        <Bar
          size="sm"
          start={
            <div className="status-text">
              <Text text={`Early preview ${data.version}.`} size="sm" weight="strong" truncate />
              <Text
                text={`APIs may change in any minor version before 1.0.${
                  data.preview ? " This build is from unreleased definitions." : ""
                }`}
                size="sm"
                truncate
              />
            </div>
          }
        />
      </div>
      <div className="status-links">
        <Bar
          size="sm"
          start={
            <ul>
              {links.map(({ label, to }) => (
                <li key={label}>
                  <Link href={to} label={label} size="sm" tone="muted" />
                </li>
              ))}
            </ul>
          }
        />
      </div>
    </footer>
  );
}

/**
 * A full HTML page in the application's shell (ADR 0069): the title bar, the sidebar, the strip of
 * page tabs, the page itself and the status bar. The page is the one part that changes when a tab
 * shows another: its canvas, and the panels it has under and beside that.
 */
export function Document({
  page,
  data,
  assets,
  nav,
}: {
  page: Page;
  data: SiteData;
  assets: Assets;
  nav: SectionLists;
}) {
  const isHome = page.path === "/";
  const title = isHome ? page.title : `${page.title} · UI/UX Engine`;
  const url = `${SITE_URL}${page.path}`;
  // The 404 page answers at any depth, so its links resolve from the site's root.
  const from = page.hidden ? "/" : page.path;
  const link = (to: string) => href(from, to);
  const outline = !page.panels && page.outline?.length ? page.outline : undefined;
  const shown: ShownPage = {
    path: page.path,
    title: page.tab ?? page.title,
    panels: page.panels ?? (outline ? ["inspector"] : []),
  };
  const start: ShellStart = { page: shown, root: link("/") };

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        <meta name="description" content={page.description} />
        {page.hidden ? (
          <>
            <base href={`${SITE_URL}/`} />
            <meta name="robots" content="noindex" />
          </>
        ) : (
          <link rel="canonical" href={url} />
        )}
        <meta property="og:type" content={isHome ? "website" : "article"} />
        <meta property="og:site_name" content="UI/UX Engine" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={page.description} />
        <meta property="og:url" content={url} />
        <meta property="og:image" content={`${SITE_URL}/images/figma-button.png`} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="color-scheme" content="light dark" />
        <link rel="icon" href={link("/favicon.svg")} type="image/svg+xml" />
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a constant that applies saved settings before paint. */}
        <script dangerouslySetInnerHTML={{ __html: APPLY_SETTINGS }} />
        {assets.styles.map((style) => (
          <link key={style} rel="stylesheet" href={link(style)} />
        ))}
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a constant that applies saved token overrides before paint. */}
        <script dangerouslySetInnerHTML={{ __html: APPLY_TOKENS }} />
        {assets.scripts.map((script) => (
          <script key={script} type="module" src={link(script)} />
        ))}
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <div className="shell">
          <header className="title-bar">
            <Island
              name="titleBar"
              props={{ start, title: `uiuxengine-v-${data.version}`, accounts: data.accounts }}
            />
          </header>
          <aside className="navigation" id={PANEL_IDS.sidebar} aria-label="Sidebar" popover="auto">
            <Island name="sidebar" props={{ start, lists: nav }} className="contents" />
          </aside>
          {page.hidden ? null : (
            <section className="page-tabs" aria-label="Tabs">
              <Island name="pageTabs" props={{ start }} />
            </section>
          )}
          <div
            className="contents"
            {...(page.hidden
              ? {}
              : {
                  "data-page": shown.path,
                  "data-title": shown.title,
                  "data-panels": shown.panels.join(" "),
                  "data-root": start.root,
                })}
          >
            {page.panels ? (
              page.body
            ) : (
              <>
                <Panel className="canvas" padding="none">
                  <main id="main" tabIndex={-1}>
                    {page.body}
                  </main>
                </Panel>
                {outline ? <Outline headings={outline} /> : null}
              </>
            )}
          </div>
          <StatusBar data={data} link={link} />
          {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a constant that restores the sidebar's scroll position once the shell is laid out. */}
          <script dangerouslySetInnerHTML={{ __html: RESTORE_SIDEBAR }} />
        </div>
      </body>
    </html>
  );
}
