import { REPOSITORY_URL, SITE_URL } from "./config.ts";
import { Island } from "./island.tsx";
import { APPLY_SETTINGS } from "./islands/settings.tsx";
import { href, type Page, type SiteData } from "./site.ts";

/** The client bundle's files, as paths from the site's root. */
export interface Assets {
  scripts: readonly string[];
  styles: readonly string[];
}

const NAVIGATION = [
  { path: "/docs/", label: "Docs" },
  { path: "/components/", label: "Components" },
  { path: "/blocks/", label: "Blocks" },
  { path: "/changelog/", label: "Changelog" },
  { path: "/pro/", label: "Pro" },
] as const;

/** A full HTML page: metadata, the header with the theme and density switches, and the footer. */
export function Document({ page, data, assets }: { page: Page; data: SiteData; assets: Assets }) {
  const isHome = page.path === "/";
  const title = isHome ? page.title : `${page.title} · UI/UX Engine`;
  const url = `${SITE_URL}${page.path}`;
  // The 404 page answers at any depth, so its links resolve from the site's root.
  const from = page.hidden ? "/" : page.path;
  const link = (to: string) => href(from, to);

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
        {assets.scripts.map((script) => (
          <script key={script} type="module" src={link(script)} />
        ))}
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header className="site-header">
          <a className="brand" href={link("/")}>
            UI/UX Engine
          </a>
          <nav className="site-nav" aria-label="Main">
            <ul>
              {NAVIGATION.map((item) => (
                <li key={item.path}>
                  <a
                    href={link(item.path)}
                    aria-current={page.path.startsWith(item.path) ? "page" : undefined}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
              <li>
                <a href={REPOSITORY_URL}>GitHub</a>
              </li>
            </ul>
          </nav>
          <Island name="settings" props={{}} className="site-settings" />
        </header>
        <aside className="notice" aria-label="Release status">
          <strong>Early preview.</strong> This is version {data.version}. APIs may change in any
          minor version before 1.0.
          {data.preview ? " This build is from unreleased definitions." : ""}
        </aside>
        <main id="main" tabIndex={-1}>
          {page.body}
        </main>
        <footer className="site-footer">
          <p>
            UI/UX Engine is open source under the{" "}
            <a href={`${REPOSITORY_URL}/blob/main/LICENSE`}>MIT license</a>. Icons by{" "}
            <a href="https://uiuxicons.com">UI/UX Icons</a>.
          </p>
          <p>
            "UI/UX Engine" and "UI/UX Icons" are trademarks of UI/UX Assets.{" "}
            <a href={link("/docs/licensing/")}>Licensing</a> ·{" "}
            <a href={`${REPOSITORY_URL}/blob/main/SECURITY.md`}>Security</a> ·{" "}
            <a href={link("/llms.txt")}>llms.txt</a>
          </p>
        </footer>
      </body>
    </html>
  );
}
