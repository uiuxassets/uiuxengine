/**
 * The site's public address, the one host-specific setting. Canonical links, Open Graph tags, the
 * sitemap and `CNAME` come from it. Links between pages are relative, so the output works under any
 * host or path.
 */
export const SITE_URL = (process.env.SITE_URL ?? "https://uiuxengine.com").replace(/\/$/, "");

export const REPOSITORY_URL = "https://github.com/uiuxassets/uiuxengine";
