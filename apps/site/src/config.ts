/**
 * The site's public address, the one host-specific setting. Canonical links, Open Graph tags and
 * the sitemap come from it. Links between pages are relative, so the output works under any
 * host or path.
 */
export const SITE_URL = (process.env.SITE_URL ?? "https://uiuxengine.com").replace(/\/$/, "");

/** Whether the top bar links to accounts, which another deployment serves (ADR 0056). */
export const SITE_ACCOUNTS = process.env.SITE_ACCOUNTS === "on";

export const REPOSITORY_URL = "https://github.com/uiuxassets/uiuxengine";
