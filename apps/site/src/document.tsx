import type { IconComponent } from "@uiuxengine/react";
import { IconBookOpen } from "@uiuxicons/react/icons/book-open";
import { IconClock } from "@uiuxicons/react/icons/clock";
import { IconCube } from "@uiuxicons/react/icons/cube";
import { IconHouse } from "@uiuxicons/react/icons/house";
import { IconLayers } from "@uiuxicons/react/icons/layers";
import { IconMenu } from "@uiuxicons/react/icons/menu";
import { IconPalette } from "@uiuxicons/react/icons/palette";
import { REPOSITORY_URL, SITE_URL } from "./config.ts";
import { Island } from "./island.tsx";
import { PANEL_IDS } from "./islands/panel-sizes.tsx";
import type { PagePanel } from "./islands/settings.tsx";
import { APPLY_TOKENS } from "./islands/token-store.ts";
import { href, type NavGroup, type Page, RAIL, railSection, type SiteData } from "./site.ts";
import { APPLY_SETTINGS } from "./store.ts";

/** The client bundle's files, as paths from the site's root. */
export interface Assets {
  scripts: readonly string[];
  styles: readonly string[];
}

const RAIL_ICONS: Readonly<Record<(typeof RAIL)[number]["icon"], IconComponent>> = {
  house: IconHouse,
  "book-open": IconBookOpen,
  cube: IconCube,
  layers: IconLayers,
  palette: IconPalette,
  clock: IconClock,
};

/** The sections, each a link with an icon and a visible label. */
function Rail({ page, link }: { page: Page; link: (to: string) => string }) {
  const current = railSection(page.path);
  return (
    <nav className="rail" aria-label="Sections">
      <ul>
        {RAIL.map((item) => {
          const Icon = RAIL_ICONS[item.icon];
          return (
            <li key={item.path}>
              <a
                href={link(item.path)}
                aria-current={
                  item.path === page.path ? "page" : item === current ? "true" : undefined
                }
              >
                <Icon aria-hidden focusable="false" />
                <span>{item.label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The current section's links, in groups. */
function Sidebar({
  nav,
  page,
  label,
  link,
}: {
  nav: NavGroup[];
  page: Page;
  label: string;
  link: (to: string) => string;
}) {
  const current = (path: string) => (path === page.path ? "page" : undefined);
  return (
    <nav className="sidebar" id={PANEL_IDS.sidebar} aria-label={label}>
      {nav.map((group, index) => {
        const id = `nav-${index}`;
        return (
          <div key={group.title || id} className="sidebar-group">
            {group.title ? (
              <p className="sidebar-heading" id={id}>
                {group.title}
              </p>
            ) : null}
            <ul aria-labelledby={group.title ? id : undefined}>
              {group.entries.map((entry) => (
                <li key={entry.path}>
                  <a href={link(entry.path)} aria-current={current(entry.path)}>
                    {entry.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {/* Positioned by the navigation element, so the sidebar's scrolling doesn't move it. */}
      <Island name="panelSplitter" props={{ panel: "sidebar" }} className="sidebar-splitter" />
    </nav>
  );
}

/**
 * Opts out of cross-document view transitions under an Electron user agent. Cursor's built-in browser
 * (Electron 43, Chrome 150) stops drawing after one; other Electron apps are untested. The rule is
 * an adopted stylesheet, which follows the document's, since the last `@view-transition` rule wins
 * and the content security policy allows no inline styles.
 */
export const NO_ELECTRON_TRANSITIONS = `if(/\\bElectron\\//.test(navigator.userAgent)){var v=new CSSStyleSheet();v.replaceSync("@view-transition{navigation:none}");document.adoptedStyleSheets=document.adoptedStyleSheets.concat(v)}`;

/**
 * Runs at the end of the shell, once its regions are laid out: restores where the sidebar of this section was
 * scrolled to, then scrolls the current link into view if it isn't, and saves the position when
 * the page is left. Storage that throws leaves the sidebar at the top.
 */
export const RESTORE_SIDEBAR = `(() => {
  const sidebar = document.getElementById("sidebar");
  if (!sidebar) return;
  const key = "uiuxengine.sidebar." + sidebar.getAttribute("aria-label");
  try {
    const top = Number(sessionStorage.getItem(key));
    if (top > 0) sidebar.scrollTop = top;
  } catch {}
  const current = sidebar.querySelector('[aria-current="page"]');
  if (current) {
    const link = current.getBoundingClientRect();
    const area = sidebar.getBoundingClientRect();
    if (link.top < area.top || link.bottom > area.bottom) {
      sidebar.scrollTop += link.top - area.top - (area.height - link.height) / 2;
    }
  }
  addEventListener("pagehide", () => {
    try {
      sessionStorage.setItem(key, String(sidebar.scrollTop));
    } catch {}
  });
})();`;

/** The panels a page has, for the toggles in the top bar, and which of them have a Splitter. */
function panelsOf(page: Page, hasSidebar: boolean): PagePanel[] {
  const panels: PagePanel[] = [];
  if (hasSidebar) panels.push({ panel: "sidebar", label: "Sidebar", resizable: true });
  if (page.inspector) {
    panels.push({ panel: "inspector", label: "Inspector", resizable: page.workbench === true });
  } else if (page.outline?.length) panels.push({ panel: "inspector", label: "Outline" });
  if (page.workbench) panels.push({ panel: "bottom", label: "Output", resizable: true });
  return panels;
}

/**
 * A full HTML page in the application shell: the top bar, the rail and the sidebar, the page in
 * `main`, the outline of a guide, and the status bar.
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
  nav: NavGroup[];
}) {
  const isHome = page.path === "/";
  const title = isHome ? page.title : `${page.title} · UI/UX Engine`;
  const url = `${SITE_URL}${page.path}`;
  // The 404 page answers at any depth, so its links resolve from the site's root.
  const from = page.hidden ? "/" : page.path;
  const link = (to: string) => href(from, to);
  const section = railSection(page.path);
  const hasSidebar = nav.length > 0;
  const outline = !page.inspector && page.outline?.length ? page.outline : undefined;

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
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a constant that opts an Electron user agent out of view transitions before the first navigation. */}
        <script dangerouslySetInnerHTML={{ __html: NO_ELECTRON_TRANSITIONS }} />
        {assets.scripts.map((script) => (
          <script key={script} type="module" src={link(script)} />
        ))}
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <div
          className="shell"
          data-sidebar={hasSidebar ? undefined : "none"}
          data-outline={outline ? "" : undefined}
        >
          <header className="top-bar">
            <button
              type="button"
              className="menu-button"
              popoverTarget="navigation"
              aria-label="Menu"
            >
              <IconMenu aria-hidden focusable="false" />
            </button>
            <a className="brand" href={link("/")}>
              UI/UX Engine
            </a>
            {section && section.path !== "/" ? (
              <span className="top-bar-section">{section.label}</span>
            ) : null}
            <Island
              name="settings"
              props={{ panels: panelsOf(page, hasSidebar) }}
              className="site-settings"
            />
            {data.accounts ? <Island name="signIn" props={{}} /> : null}
          </header>
          <div className="navigation" id="navigation" popover="auto">
            <Rail page={page} link={link} />
            {hasSidebar ? (
              <Sidebar nav={nav} page={page} label={section?.label ?? page.title} link={link} />
            ) : null}
          </div>
          <main
            id="main"
            tabIndex={-1}
            className={page.inspector ? "with-inspector" : undefined}
            data-workbench={page.workbench ? "" : undefined}
          >
            {page.body}
          </main>
          {outline ? (
            <aside className="outline" id={PANEL_IDS.inspector} aria-labelledby="outline-title">
              <p className="outline-title" id="outline-title">
                On this page
              </p>
              <ul>
                {outline.map((heading) => (
                  <li key={heading.id}>
                    <a href={`#${heading.id}`}>{heading.title}</a>
                  </li>
                ))}
              </ul>
            </aside>
          ) : null}
          <footer className="status-bar">
            <p className="status-version">
              <strong>Early preview {data.version}.</strong> APIs may change in any minor version
              before 1.0.
              {data.preview ? " This build is from unreleased definitions." : ""}
            </p>
            <ul className="status-links">
              <li>
                <a href={link("/docs/registry/")}>Registry</a>
              </li>
              <li>
                <a href={link("/llms.txt")}>llms.txt</a>
              </li>
              <li>
                <a href={link("/docs/licensing/")}>Licensing</a>
              </li>
              <li>
                <a href={`${REPOSITORY_URL}/blob/main/SECURITY.md`}>Security</a>
              </li>
              <li>
                <a href={link("/pro/")}>Pro</a>
              </li>
              <li>
                <a href={link("/privacy/")}>Privacy</a>
              </li>
              <li>
                <a href={REPOSITORY_URL}>GitHub</a>
              </li>
            </ul>
          </footer>
          {hasSidebar ? (
            // biome-ignore lint/security/noDangerouslySetInnerHtml: a constant that restores the sidebar's scroll position once the shell is laid out.
            <script dangerouslySetInnerHTML={{ __html: RESTORE_SIDEBAR }} />
          ) : null}
        </div>
      </body>
    </html>
  );
}
