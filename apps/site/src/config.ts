/**
 * The site's public address, the one host-specific setting. Canonical links, Open Graph tags and
 * the sitemap come from it. Links between pages are relative, so the output works under any
 * host or path.
 */
export const SITE_URL = (process.env.SITE_URL ?? "https://uiuxengine.com").replace(/\/$/, "");

/** Whether the top bar links to accounts, which another deployment serves (ADR 0056). */
export const SITE_ACCOUNTS = process.env.SITE_ACCOUNTS === "on";

/** A folder with a catalogue of Pro items for the site to list (ADR 0059). None by default. */
export const SITE_CATALOGUE = process.env.SITE_CATALOGUE || undefined;

/** The registry that Pro items are installed from, which another deployment serves (ADR 0055). */
export const PRO_REGISTRY_URL = `${SITE_URL}/api/r`;

export const REPOSITORY_URL = "https://github.com/uiuxassets/uiuxengine";
