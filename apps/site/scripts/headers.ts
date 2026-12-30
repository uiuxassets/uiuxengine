/**
 * The response headers of uiuxengine.com, as the `_headers` file Cloudflare Workers read from the
 * site's assets (ADR 0054), and how that file applies to a path, for tests that serve the site.
 */
import { createHash } from "node:crypto";

/** A year, without `preload` (ADR 0054). */
const HSTS_MAX_AGE = 31_536_000;

const SHORT = "public, max-age=300";
const IMMUTABLE = "public, max-age=31536000, immutable";

/** The paths that belong to other deployments on the same hostname, where the site has no file. */
export const RESERVED_PATHS = ["/api/", "/account/"] as const;

/** The inline scripts a page runs: `<script>` elements with no attributes, such as `src`. */
export function inlineScripts(html: string): string[] {
  return [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1] ?? "");
}

/** A CSP source that allows one inline script. */
export function scriptHash(source: string): string {
  return `'sha256-${createHash("sha256").update(source, "utf8").digest("base64")}'`;
}

/**
 * A policy that allows only the site's own files, and the inline scripts its pages run. Styles
 * added at runtime are constructed stylesheets, so only `style` attributes need `unsafe-inline`.
 * `previews` is the one other origin a page may frame, where Pro's live previews are (ADR 0059).
 */
export function contentSecurityPolicy(
  pages: readonly { html: string }[],
  previews?: string,
): string {
  const hashes = [...new Set(pages.flatMap((page) => inlineScripts(page.html).map(scriptHash)))];
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes.sort().join(" ")}`,
    "style-src 'self'",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    `frame-src ${previews ?? "'none'"}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/**
 * The `_headers` file. Cloudflare applies every rule that matches a path, in alphabetical order, and
 * joins the values of a header set twice, so a longer cache first detaches the short one.
 *
 * Rules apply to the 404 page too, so only the exact path of a file in this build, with a hash in its
 * name, gets the long cache. While a deploy rolls out, a server on the previous version answers a new
 * path with a 404, and a browser must not keep that for a year.
 */
export function siteHeaders(
  pages: readonly { html: string }[],
  hashedFiles: readonly string[],
  previews?: string,
): string {
  const longCache = hashedFiles.map(
    (path) => `
${path}
  ! Cache-Control
  Cache-Control: ${IMMUTABLE}
`,
  );
  return `/*
  Content-Security-Policy: ${contentSecurityPolicy(pages, previews)}
  Strict-Transport-Security: max-age=${HSTS_MAX_AGE}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Cache-Control: ${SHORT}
${longCache.join("")}`;
}

/** The headers a `_headers` file gives a path, as Cloudflare applies them, with lowercase names. */
export function headersFor(path: string, file: string): Record<string, string> {
  const headers: Record<string, string> = {};
  let matches = false;
  for (const line of file.split("\n")) {
    if (line.trim() === "" || line.trimStart().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      const pattern = line
        .trim()
        .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replace(/\*/g, ".*");
      matches = new RegExp(`^${pattern}$`).test(path);
      continue;
    }
    if (!matches) continue;
    const rule = line.trim();
    if (rule.startsWith("!")) {
      delete headers[rule.slice(1).trim().toLowerCase()];
      continue;
    }
    const colon = rule.indexOf(":");
    const name = rule.slice(0, colon).trim().toLowerCase();
    const value = rule.slice(colon + 1).trim();
    headers[name] = headers[name] === undefined ? value : `${headers[name]}, ${value}`;
  }
  return headers;
}
