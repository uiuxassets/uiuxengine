/**
 * The response headers of uiuxengine.com, as the `_headers` file Cloudflare Workers read from the
 * site's assets (ADR 0054), and how that file applies to a path, for tests that serve the site.
 */
import { createHash } from "node:crypto";

/** One day while the move to Cloudflare settles. ADR 0054 raises it to a year once it has held. */
const HSTS_MAX_AGE = 86_400;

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
 */
export function contentSecurityPolicy(pages: readonly { html: string }[]): string {
  const hashes = [...new Set(pages.flatMap((page) => inlineScripts(page.html).map(scriptHash)))];
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes.sort().join(" ")}`,
    "style-src 'self'",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self'",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/**
 * The `_headers` file. Cloudflare applies every rule that matches a path, in order, and joins the
 * values of a header set twice, so a longer cache first detaches the short one.
 */
export function siteHeaders(pages: readonly { html: string }[]): string {
  return `/*
  Content-Security-Policy: ${contentSecurityPolicy(pages)}
  Strict-Transport-Security: max-age=${HSTS_MAX_AGE}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Cache-Control: ${SHORT}

/assets/*
  ! Cache-Control
  Cache-Control: ${IMMUTABLE}

/r/v/*
  ! Cache-Control
  Cache-Control: ${IMMUTABLE}
`;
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
