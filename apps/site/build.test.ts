import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, extname, join, posix } from "node:path";
import { ENGINE_VERSION } from "@uiuxengine/components";
import {
  type Browser,
  type BrowserContext,
  chromium,
  firefox,
  type Page,
  webkit,
} from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  type BuiltSite,
  buildSite,
  releasedVersions,
  releasesFolder,
  SNAPSHOT_FILE,
  schemaFiles,
  schemaFolder,
  siteRoot,
} from "./scripts/build.ts";
import { readCatalogue } from "./scripts/catalogue.ts";
import { headersFor, inlineScripts, scriptHash } from "./scripts/headers.ts";
import { liveProblems } from "./scripts/live-check.ts";
import { serveSite } from "./scripts/serve.ts";
import { SITE_URL } from "./src/config.ts";
import { islands } from "./src/islands/index.tsx";
import { TOKEN_SHEET } from "./src/islands/token-store.ts";
import { LEGAL } from "./src/pages/other.tsx";
import type { SearchEntry } from "./src/search.ts";
import { href, RESERVED_PATHS, SECTIONS, UNGROUPED } from "./src/site.ts";

const released = releasedVersions();
const generated = join(siteRoot, "../../registry/generated");

/** Whether the registry `pnpm generate` writes is, byte for byte, the snapshot of a release. */
function isSnapshot(version: string): boolean {
  return readdirSync(generated)
    .filter((file) => SNAPSHOT_FILE.test(file))
    .every((file) => {
      const snapshot = join(releasesFolder, version, file);
      return (
        existsSync(snapshot) && readFileSync(snapshot).equals(readFileSync(join(generated, file)))
      );
    });
}

/** What a release deploys: the latest snapshot when nothing changed since, or else a preview. */
const latest = released.at(-1);
const preview = latest !== ENGINE_VERSION || !isSnapshot(latest);
const out = mkdtempSync(join(tmpdir(), "uiuxengine-site-"));
/** The same site with accounts switched on (ADR 0056). */
const withAccounts = mkdtempSync(join(tmpdir(), "uiuxengine-site-accounts-"));
/** The same site with a catalogue of Pro items (ADR 0059), and that catalogue. */
const withPro = mkdtempSync(join(tmpdir(), "uiuxengine-site-pro-"));
const catalogue = mkdtempSync(join(tmpdir(), "uiuxengine-catalogue-"));
let site: BuiltSite;

/** A transparent PNG, 1 by 1. */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const proItem = {
  name: "test-panel",
  title: "Test Panel",
  description: "Shows a <test> & says so.",
  kind: "block",
  engineRange: "^0.11.0",
  contract: {
    id: "uiux.test-panel",
    name: "testPanel",
    version: "0.4.0",
    description: "Shows a <test> & says so.",
    guidelines: ["Use one for each test."],
    props: {
      layout: { kind: "enum", values: ["stacked", "row"], default: "stacked" },
      open: { kind: "boolean", default: false },
      title: { kind: "text", required: true, maxLength: 20 },
    },
    slots: { action: { kind: "content", accepts: ["uiux.button"] } },
    events: { clear: { description: "The panel was cleared." } },
    semantics: { role: "region", label: "title" },
  },
  example: {
    component: "uiux.test-panel",
    props: { title: "A test" },
    slots: { action: { component: "uiux.button", props: { label: "Run" } } },
  },
};

/** Stands for the previews' own site: a page that says which modes its address asks for. */
const PREVIEW_PAGE = `<!doctype html><html lang="en"><title>Preview</title><input aria-label="Search">
<output></output><script src="/show.js"></script></html>`;
const PREVIEW_SCRIPT = `const show = () => { document.querySelector("output").textContent = location.hash; };
addEventListener("hashchange", show); show();`;
let previews: { origin: string; close: () => void };

async function servePreviews(): Promise<typeof previews> {
  const server = createServer((request, response) => {
    const script = request.url === "/show.js";
    response.setHeader("content-type", script ? "text/javascript" : "text/html");
    response.end(script ? PREVIEW_SCRIPT : PREVIEW_PAGE);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return { origin: `http://127.0.0.1:${port}`, close: () => server.close() };
}

const prices = { solo: { eur: 11, usd: 12 }, team: { eur: 2200, usd: 23 } };
/** A whole catalogue with these items. */
const withItems = (items: unknown) => ({ items, prices, previews: previews.origin });

function writeCatalogue(content: unknown, image: Buffer | string = PNG): void {
  writeFileSync(join(catalogue, "pro-catalogue.json"), JSON.stringify(content));
  for (const mode of ["light", "dark"]) {
    writeFileSync(join(catalogue, `test-panel-${mode}.png`), image);
  }
}

beforeAll(async () => {
  site = await buildSite({ preview, outDir: out, accounts: false, catalogue: undefined });
  await buildSite({ preview, outDir: withAccounts, accounts: true, catalogue: undefined });
  previews = await servePreviews();
  writeCatalogue(withItems([proItem]));
  await buildSite({ preview, outDir: withPro, accounts: true, catalogue });
}, 120_000);

afterAll(() => {
  previews.close();
  rmSync(out, { recursive: true, force: true });
  rmSync(withPro, { recursive: true, force: true });
  rmSync(catalogue, { recursive: true, force: true });
  rmSync(withAccounts, { recursive: true, force: true });
});

/** Every file in a folder, relative to it, with `/` separators. */
function filesUnder(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      posix.join(
        entry.parentPath
          .slice(folder.length + 1)
          .split("\\")
          .join("/"),
        entry.name,
      ),
    )
    .sort();
}

/** Logs each content security policy violation as an error, so a page's errors include it. */
function reportViolations(): void {
  document.addEventListener("securitypolicyviolation", (event) =>
    console.error(
      `Content security policy: ${event.effectiveDirective} refused ${event.blockedURI}`,
    ),
  );
}

const html = (path: string) =>
  readFileSync(join(out, path.endsWith("/") ? `${path}index.html` : path), "utf8");

function unescapeHtml(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

describe("the built site", () => {
  it("renders every page", () => {
    const paths = site.pages.map(({ path }) => path);
    expect(paths).toEqual(
      expect.arrayContaining([
        "/",
        "/docs/",
        "/components/button/",
        "/blocks/empty-state/",
        "/changelog/",
        "/pro/",
        "/legal/",
        "/legal/notice/",
        "/legal/privacy/",
        "/legal/pro-license/",
        "/legal/terms-of-sale/",
        "/404.html",
      ]),
    );
    for (const path of paths) expect(html(path)).toMatch(/^<!doctype html>/i);
  });

  it("reaches every legal text from the hub, and the hub from every page", () => {
    const files = readdirSync(join(siteRoot, "content/legal")).map((file) => file.slice(0, -3));
    expect(files.sort()).toEqual(LEGAL.map(({ name }) => name as string).sort());
    for (const { path } of LEGAL.slice(1)) {
      expect(html("/legal/"), path).toContain(`href="..${path}"`);
    }
    for (const { path, hidden } of site.pages) {
      const to = hidden ? "legal/" : href(path, "/legal/");
      const footer = html(path).match(/<footer.*?<\/footer>/s)?.[0];
      expect(footer, path).toMatch(new RegExp(`<a [^>]*href="${to}"[^>]*>(<[^>]*>)*Legal<`));
    }
  });

  it("lists Home and Pro under Home, and leaves the legal pages to the footer", () => {
    for (const path of ["/", "/legal/"]) {
      const list = html(path).match(/<div [^>]*data-section="\/".*?<\/nav>/s)?.[0] ?? "";
      const labels = [...list.matchAll(/<a [^>]*>(.*?)<\/a>/gs)].map(([, label = ""]) =>
        label.replaceAll(/<[^>]*>/g, ""),
      );
      expect(labels, path).toEqual(["Home", "Pro"]);
    }
  });

  it("puts every component in a group of the sidebar", () => {
    const sidebar = html("/components/").match(/<div [^>]*data-section=.*?<\/nav>/s)?.[0] ?? "";
    expect(sidebar).not.toContain(`>${UNGROUPED}<`);
    for (const { path } of site.pages) {
      if (path.startsWith("/components/") && path !== "/components/") {
        expect(sidebar, path).toContain(`href="..${path}"`);
      }
    }
  });

  it("lists a section's pages beside the sections, and everything under one of them", () => {
    const listed = (path: string) => {
      const list = html(path).match(/<div [^>]*data-section="([^"]*)".*?<\/nav>/s);
      const links = [...(list?.[0] ?? "").matchAll(/href="([^"]*)"/g)].map(([, to]) =>
        new URL(to ?? "", `${SITE_URL}${path}`).href.slice(SITE_URL.length),
      );
      return { section: list?.[1], links };
    };
    expect(listed("/pro/")).toEqual({
      section: "/",
      links: ["/", "/pro/"],
    });
    expect(listed("/docs/theming/").links).toEqual(
      site.pages.map(({ path }) => path).filter((path) => path.startsWith("/docs/")),
    );
    expect(listed("/tokens/").links).toContain("/tokens/#collection-density");
    expect(listed("/changelog/").links[0]).toMatch(/^\/changelog\/#\d/);
    // The legal pages are in the footer only.
    const all = [
      ...SECTIONS.flatMap(({ path }) => [path, ...listed(path).links]),
      ...LEGAL.map(({ path }) => path),
    ];
    for (const { path, hidden } of site.pages) {
      if (!hidden) expect(all, path).toContain(path);
    }
  });

  it("writes what the search finds, with an address that exists for each", () => {
    const entries: SearchEntry[] = JSON.parse(readFileSync(join(out, "search.json"), "utf8"));
    expect(new Set(entries.map(({ kind }) => kind))).toEqual(
      new Set(["page", "heading", "version", "prop", "slot", "event", "token"]),
    );
    expect(entries.filter(({ kind }) => kind === "page").map(({ path }) => path)).toEqual(
      site.pages.filter(({ hidden }) => !hidden).map(({ path }) => path),
    );
    const documents = new Map<string, Set<string>>();
    for (const { path: to, title } of entries) {
      const [path = "", id] = to.split("#");
      const ids =
        documents.get(path) ??
        new Set([...html(path).matchAll(/ id="([^"]+)"/g)].map((match) => match[1] ?? ""));
      documents.set(path, ids);
      if (id !== undefined) expect(ids.has(id), `${title} at ${to}`).toBe(true);
    }
    const keys = entries.map(({ kind, title, path }) => `${kind} ${title} ${path}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("links each component and block to its source folder", () => {
    const repository = join(siteRoot, "../..");
    for (const { path } of site.pages) {
      if (!/^\/(components|blocks)\/[^/]+\/$/.test(path)) continue;
      const folder = html(path).match(
        /href="https:\/\/github\.com\/[^/]+\/[^/]+\/tree\/main\/([^"]+)">Source</,
      )?.[1];
      expect(folder, path).toBeDefined();
      expect(existsSync(join(repository, folder ?? "")), folder).toBe(true);
    }
  });

  it("gives every page its title, description and social metadata", () => {
    for (const { path, hidden } of site.pages) {
      const page = html(path);
      expect(page, path).toMatch(/<title>[^<]*UI\/UX Engine[^<]*<\/title>/);
      expect(page, path).toMatch(/<meta name="description" content="[^"]{20,}"/);
      expect(page, path).toContain('<html lang="en"');
      if (hidden) {
        expect(page, path).toContain('<meta name="robots" content="noindex"');
      } else {
        expect(page, path).toContain(`<link rel="canonical" href="${SITE_URL}${path}"`);
        expect(page, path).toContain(`<meta property="og:url" content="${SITE_URL}${path}"`);
      }
    }
  });

  it("links only to files and anchors that exist", () => {
    const broken: string[] = [];
    for (const { path } of site.pages) {
      const page = html(path);
      const base = page.includes("<base href=")
        ? "/"
        : path.endsWith("/")
          ? path
          : `${posix.dirname(path)}/`;
      for (const [, attribute] of page.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
        const target = unescapeHtml(attribute ?? "");
        if (/^(https?:|mailto:)/.test(target)) continue;
        const url = new URL(target, `https://site.test${base}`);
        const file = url.pathname.endsWith("/") ? `${url.pathname}index.html` : url.pathname;
        if (!existsSync(join(out, file))) {
          broken.push(`${path} → ${target}`);
          continue;
        }
        const anchor = url.hash.slice(1);
        if (
          anchor &&
          extname(file) === ".html" &&
          !readFileSync(join(out, file), "utf8").includes(`id="${anchor}"`)
        ) {
          broken.push(`${path} → ${target}`);
        }
      }
    }
    expect(broken).toEqual([]);
  });

  it("links to the site itself only through relative links and SITE_URL metadata", () => {
    for (const { path } of site.pages) {
      const absolute = [
        ...html(path).matchAll(/<a [^>]*href="(https:\/\/uiuxengine\.com[^"]*)"/g),
      ].map((match) => match[1]);
      // These are also read outside the site: the license is a file in each Pro block.
      const kept = ["/legal/pro-license/", "/legal/terms-of-sale/"].includes(path);
      if (!kept) expect(absolute, path).toEqual([]);
    }
  });

  it("prerenders islands with props the client can read", () => {
    for (const { path } of site.pages) {
      for (const [, name, props] of html(path).matchAll(
        /data-island="([a-z]+)" data-prefix="[^"]+" data-props="([^"]*)"/g,
      )) {
        expect(Object.keys(islands), path).toContain(name);
        expect(() => JSON.parse(unescapeHtml(props ?? ""))).not.toThrow();
      }
    }
  });

  it("serves the registry at /r/ byte for byte", () => {
    const expected = preview
      ? readdirSync(site.registry).filter((file) => SNAPSHOT_FILE.test(file))
      : readdirSync(site.registry);
    const served = filesUnder(join(out, "r")).filter((file) => !file.startsWith("v/"));
    expect(served).toEqual([...expected].sort());
    for (const file of served) {
      expect(readFileSync(join(out, "r", file)), file).toEqual(
        readFileSync(join(site.registry, file)),
      );
    }
  });

  it("serves every release's snapshot, unchanged, at /r/v/<version>/", () => {
    const served = existsSync(join(out, "r/v")) ? readdirSync(join(out, "r/v")).sort() : [];
    expect(served).toEqual([...released].sort());
    for (const version of released) {
      const files = filesUnder(join(releasesFolder, version));
      expect(filesUnder(join(out, "r/v", version))).toEqual(files);
      for (const file of files) {
        expect(readFileSync(join(out, "r/v", version, file))).toEqual(
          readFileSync(join(releasesFolder, version, file)),
        );
      }
    }
  });

  it("serves the JSON Schemas at /schema/ byte for byte", () => {
    expect(schemaFiles()).toEqual(
      expect.arrayContaining([
        "tokens-v3/token-overrides.json",
        "v2/registry-item.json",
        "v2/registry.json",
        "v3/registry-item.json",
        "v3/registry.json",
      ]),
    );
    expect(filesUnder(join(out, "schema"))).toEqual(schemaFiles());
    for (const file of schemaFiles()) {
      expect(readFileSync(join(out, "schema", file)), file).toEqual(
        readFileSync(join(schemaFolder, file)),
      );
    }
  });

  it("restyles no Engine component", () => {
    for (const file of ["shell.css", "site.css"]) {
      const css = readFileSync(join(siteRoot, "src", file), "utf8");
      expect(css.match(/\.uiux-[\w-]+|data-uiux-part[^\]]*/g) ?? [], file).toEqual([]);
    }
  });

  it("publishes no secrets, sources or Pro files", () => {
    const files = filesUnder(out);
    expect(files.filter((file) => /\.env|\.npmrc|\.tsx?$|\.map$|\.pem$|\.key$/.test(file))).toEqual(
      [],
    );
    for (const file of files.filter((name) => name.startsWith("r/") && name.endsWith(".json"))) {
      expect(readFileSync(join(out, file), "utf8"), file).not.toMatch(/"access":\s*"pro"/);
    }
  });

  it("says where to report a vulnerability, for less than a year", () => {
    const text = readFileSync(join(out, ".well-known/security.txt"), "utf8");
    expect(text).toContain("Contact: mailto:hello@uiuxengine.com\n");
    expect(text).toContain(`Canonical: ${SITE_URL}/.well-known/security.txt\n`);
    const expires = Date.parse(/^Expires: (\S+)$/m.exec(text)?.[1] ?? "");
    const days = (expires - Date.now()) / (24 * 60 * 60 * 1000);
    expect(days).toBeGreaterThan(300);
    expect(days).toBeLessThan(365);
  });

  it("leaves the paths of other deployments empty", () => {
    const files = filesUnder(out).map((file) => `/${file}`);
    for (const reserved of RESERVED_PATHS) {
      expect(
        files.filter((file) => file.startsWith(reserved)),
        reserved,
      ).toEqual([]);
    }
  });

  it("links to accounts only when they're switched on, from the same files", () => {
    for (const { path } of site.pages) {
      const file = path.endsWith("/") ? `${path}index.html` : path;
      const page = readFileSync(join(withAccounts, file), "utf8");
      const island = page.match(/<header.*?<\/header>/s)?.[0] ?? "";
      expect(island, path).toMatch(/<a [^>]*href="\/account\/"/);
      expect(island, path).toContain("Sign in");
      // The Terms of Sale say where to buy and cancel, whatever the build.
      if (!path.startsWith("/legal/")) expect(html(path), path).not.toContain("/account/");
    }
    expect(filesUnder(withAccounts)).toEqual(filesUnder(out));
  });

  it("allows exactly the inline scripts its pages run, and no inline styles but attributes", () => {
    const policy = headersFor("/", readFileSync(join(out, "_headers"), "utf8"))[
      "content-security-policy"
    ];
    const directives = new Map(
      (policy ?? "").split("; ").map((directive) => {
        const [name = "", ...sources] = directive.split(" ");
        return [name, sources];
      }),
    );
    const run = new Set(
      site.pages.flatMap(({ path }) => inlineScripts(html(path)).map(scriptHash)),
    );
    expect(run.size).toBeGreaterThan(0);
    const hashes = directives.get("script-src")?.filter((source) => source.startsWith("'sha256-"));
    expect(hashes?.sort()).toEqual([...run].sort());
    for (const name of ["default-src", "script-src", "style-src"]) {
      expect(directives.get(name), name).not.toContain("'unsafe-inline'");
      expect(directives.get(name), name).not.toContain("'unsafe-eval'");
    }
    expect(directives.get("style-src-attr")).toEqual(["'unsafe-inline'"]);
    expect(directives.get("frame-ancestors")).toEqual(["'none'"]);
    expect(directives.get("frame-src")).toEqual(["'none'"]);
  });

  it("caches hashed assets for a year, and the rest for 5 minutes, with paths it has no file for", () => {
    const rules = readFileSync(join(out, "_headers"), "utf8");
    const short = "public, max-age=300";
    const year = "public, max-age=31536000, immutable";
    const assets = filesUnder(join(out, "assets"));
    expect(assets.length).toBeGreaterThan(0);
    const cases: [string, string][] = [
      ["/", short],
      ["/docs/", short],
      ["/r/registry.json", short],
      [`/r/v/${released.at(-1)}/registry.json`, short],
      ...assets.map((asset): [string, string] => [`/assets/${asset}`, year]),
      // A server still on the previous version answers these with a 404 during a deploy.
      ["/assets/client-next.js", short],
      ["/r/v/999.0.0/registry.json", short],
    ];
    for (const [path, cache] of cases) {
      const headers = headersFor(path, rules);
      expect(headers["cache-control"], path).toBe(cache);
      expect(headers["content-security-policy"], path).toMatch(/^default-src 'self'; /);
      expect(headers["strict-transport-security"], path).toBe("max-age=31536000");
      expect(headers["x-content-type-options"], path).toBe("nosniff");
      expect(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
    }
    expect(headersFor("/a", "/*\n  X: 1\n/a\n  X: 2\n/b\n  X: 3\n")).toEqual({ x: "1, 2" });
    expect(headersFor("/a", "/*\n  X: 1\n/a\n  ! X\n  X: 2\n")).toEqual({ x: "2" });
  });

  it("writes the sitemap, robots.txt and llms.txt, and no file for GitHub Pages", () => {
    const sitemap = readFileSync(join(out, "sitemap.xml"), "utf8");
    for (const { path, hidden } of site.pages) {
      expect(sitemap.includes(`<loc>${SITE_URL}${path}</loc>`), path).toBe(!hidden);
    }
    expect(readFileSync(join(out, "robots.txt"), "utf8")).toContain(
      `Sitemap: ${SITE_URL}/sitemap.xml`,
    );
    expect(existsSync(join(out, "CNAME"))).toBe(false);
    expect(existsSync(join(out, ".nojekyll"))).toBe(false);
    const llms = readFileSync(join(out, "llms.txt"), "utf8");
    expect(llms.startsWith(readFileSync(join(site.registry, "llms.txt"), "utf8").trimEnd())).toBe(
      true,
    );
    for (const { path } of site.pages.filter(({ path }) => path.startsWith("/docs/"))) {
      expect(llms).toContain(`(${SITE_URL}${path})`);
    }
  });

  it("marks a preview as one, and a release build as the release", () => {
    expect(html("/").includes("This build is from unreleased definitions.")).toBe(preview);
  });
});

const isBlockPage = ({ path }: { path: string }) => /^\/blocks\/[^/]+\/$/.test(path);

describe("Pro items", () => {
  const read = (file: string) => readFileSync(join(withPro, file), "utf8");

  it("are listed only from a catalogue, which adds their pages and images and nothing else", () => {
    const own = new Set(filesUnder(out));
    expect(
      filesUnder(withPro)
        .filter((file) => !own.has(file))
        .sort(),
    ).toEqual([
      "blocks/test-panel/index.html",
      "images/pro/test-panel-dark.png",
      "images/pro/test-panel-light.png",
      "r/catalogue.json",
    ]);
    expect(html("/blocks/")).not.toContain("uiux-badge");
    expect(readFileSync(join(out, "llms.txt"), "utf8")).not.toContain("## Pro blocks");
  });

  it("are in the registry's catalogue, as agents read definitions, with their contracts only", () => {
    const { definitions } = JSON.parse(read("r/catalogue.json"));
    expect(definitions).toEqual([
      expect.objectContaining({
        id: "uiux.test-panel",
        version: "0.4.0",
        source: "registry",
        access: "pro",
        example: proItem.example,
        install: `npx @uiuxengine/cli add test-panel --registry ${SITE_URL}/api/r`,
      }),
    ]);
    expect(read("r/registry.json")).not.toContain("test-panel");
  });

  it("have a badge, an image, their range, the install commands and a link to /pro/", () => {
    const index = read("blocks/index.html");
    expect(index).toContain('href="../blocks/test-panel/"');
    expect(index).toContain('version 0.4.0 · <span class="uiux-badge">');
    const page = read("blocks/test-panel/index.html");
    expect(page).toContain('src="../../images/pro/test-panel-light.png"');
    expect(page).toContain('href="../../pro/"');
    expect(page).toContain("^0.11.0");
    expect(page).toContain("Shows a &lt;test&gt; &amp; says so.");
    expect(page).toContain("<code>uiux.test-panel</code> · version 0.4.0");
    expect(page).toContain("<li>Use one for each test.</li>");
    for (const id of ["props", "slots", "events", "accessibility", "usage", "spec", "item"]) {
      expect(page, id).toContain(`id="${id}"`);
    }
    expect(page).toContain("Comes with the source");
    expect(index).toContain(`There are ${site.pages.filter(isBlockPage).length + 1} blocks`);
    expect(read("llms.txt")).toContain("- Use one for each test.");
    expect(read("llms.txt")).toContain("`layout` (`stacked` or `row`)");
    expect(read("llms.txt")).toContain("`title` (text, required)");
    const install = `npx @uiuxengine/cli add test-panel --registry ${SITE_URL}/api/r`;
    expect(page.replace(/<[^>]+>/g, "")).toContain(install);
    expect(read("llms.txt")).toContain(install);
    expect(read("llms.txt")).toContain(`npx @uiuxengine/cli login ${SITE_URL}/api/r`);
    expect(read("sitemap.xml")).toContain(`${SITE_URL}/blocks/test-panel/`);
  });

  it("give every card a preview of the same kind of area, and the same line about it", () => {
    for (const kind of ["blocks", "components"]) {
      const cards = read(`${kind}/index.html`).split('<li class="card">').slice(1);
      expect(cards.length).toBeGreaterThan(1);
      for (const card of cards) {
        expect(card).toMatch(/^<div class="card-preview">(<img |<div inert="">.)/);
        expect(card).toMatch(/<code>uiux\.[a-z-]+<\/code> · version [\d.]+ · (Free|<span)/);
      }
    }
  });

  it("have a live preview that the policy allows, and no code in the page", () => {
    const policy = headersFor("/", read("_headers"))["content-security-policy"];
    expect(policy).toContain(`; frame-src ${previews.origin};`);
    const page = read("blocks/test-panel/index.html");
    expect(unescapeHtml(page)).toContain(`"preview":"${previews.origin}/test-panel/"`);
    expect(page).not.toContain("<iframe");
    expect(page).not.toContain("/api/source");
  });

  it("come with the prices on /pro/, which has none without a catalogue", () => {
    const page = read("pro/index.html");
    const text = page.replace(/<[^>]+>/g, "");
    expect(text).toContain("€11 or $12 a year, before tax");
    expect(text).toContain("€2,200 or $23 a year, before tax");
    expect(text).toContain(
      "Pro is available to businesses and independent professionals for professional use.",
    );
    expect(page).toContain('href="../account/buy?size=solo"');
    expect(page).toContain('href="../account/buy?size=team"');
    expect(page).toContain('href="../legal/pro-license/#2-what-you-acquire"');
    expect(html("/pro/").replace(/<[^>]+>/g, "")).not.toMatch(/[€$]\d|\ba year, before tax/);
  });

  it("link from /pro/ to clauses the legal pages have", () => {
    const links = [...html("/pro/").matchAll(/href="\.\.(\/legal\/[a-z-]+\/)#([^"]+)"/g)];
    expect(links.length).toBeGreaterThan(8);
    for (const [, path = "", id] of links) expect(html(path)).toContain(` id="${id}"`);
  });

  it("leave the registry as it is", () => {
    for (const file of filesUnder(join(out, "r"))) {
      expect(read(`r/${file}`), file).toBe(readFileSync(join(out, "r", file), "utf8"));
    }
  });

  const whole = { items: [proItem], prices, previews: "https://preview.example.com" };
  const item = (changes: object) => ({ ...whole, items: [{ ...proItem, ...changes }] });

  const contract = (changes: object) => item({ contract: { ...proItem.contract, ...changes } });

  it.each<[string, unknown, (Buffer | string)?]>([
    ["another field", item({ source: "export {}" })],
    ["no contract", item({ contract: undefined })],
    ["no example", item({ example: undefined })],
    ["a design in the contract", contract({ design: {} })],
    ["a contract that isn't valid", contract({ version: "next" })],
    ["another item's contract", contract({ id: "uiux.other", name: "other" })],
    ["an example of something else", item({ example: { component: "uiux.button" } })],
    [
      "an example that isn't valid",
      item({ example: { component: "uiux.test-panel", props: { title: "A", layout: "grid" } } }),
    ],
    ["another field beside the list", { ...whole, definition: {} }],
    ["a missing field", item({ title: undefined })],
    ["a field that isn't text", item({ description: { text: "" } })],
    ["a name that is a path", item({ name: "../secret" })],
    ["a free block's name", item({ name: "empty-state" })],
    ["an item twice", { ...whole, items: [proItem, proItem] }],
    ["another kind", item({ kind: "template" })],
    ["a range the CLI can't read", item({ engineRange: "latest" })],
    ["no prices", { ...whole, prices: undefined }],
    ["one price missing", { ...whole, prices: { solo: prices.solo } }],
    ["a third size", { ...whole, prices: { ...prices, enterprise: prices.team } }],
    ["a price with cents", { ...whole, prices: { ...prices, solo: { eur: 11.5, usd: 12 } } }],
    ["a price that is text", { ...whole, prices: { ...prices, solo: { eur: "11", usd: 12 } } }],
    ["previews at a path", { ...whole, previews: "https://preview.example.com/a" }],
    ["previews without HTTPS", { ...whole, previews: "http://preview.example.com" }],
    ["previews at another directive", { ...whole, previews: "https://a.example; script-src *" }],
    ["an image that isn't a PNG", whole, "export const secret = 1;"],
    ["an image over 1 MB", whole, Buffer.concat([PNG, Buffer.alloc(1_000_000)])],
  ])("stop the build with %s", (_case, content, image) => {
    writeCatalogue(content, image);
    expect(() => readCatalogue(catalogue, ["empty-state"])).toThrow();
  });

  it("stop the build with an image that links elsewhere", () => {
    writeCatalogue(whole);
    expect(readCatalogue(catalogue, []).items).toHaveLength(1);
    const image = join(catalogue, "test-panel-dark.png");
    rmSync(image);
    symlinkSync(join(catalogue, "test-panel-light.png"), image);
    expect(() => readCatalogue(catalogue, [])).toThrow("isn't a regular file");
  });
});

describe("the live check", () => {
  const releases = mkdtempSync(join(tmpdir(), "uiuxengine-releases-"));
  const schemas = mkdtempSync(join(tmpdir(), "uiuxengine-schemas-"));
  const hashes = { version: "1.2.3", files: { "registry.json": "a".repeat(64) } };
  const index = '{ "name": "uiuxengine", "items": [] }\n';
  const schema = { $id: "https://uiuxengine.com/schema/v9/registry.json" };
  mkdirSync(join(releases, "1.2.3"));
  writeFileSync(join(releases, "1.2.3/hashes.json"), JSON.stringify(hashes, null, 2));
  writeFileSync(join(releases, "1.2.3/registry.json"), index);
  mkdirSync(join(schemas, "v9"));
  writeFileSync(join(schemas, "v9/registry.json"), JSON.stringify(schema));
  afterAll(() => {
    rmSync(releases, { recursive: true, force: true });
    rmSync(schemas, { recursive: true, force: true });
  });

  /** A site that serves these paths, with JSON bodies stringified, and 404 for others. */
  const site = (files: Record<string, unknown>, deployed = false) => ({
    releases,
    schemas,
    deployed,
    fetcher: (async (url: string) => {
      const body = files[new URL(url).pathname];
      if (typeof body === "number") return new Response(null, { status: body });
      if (body === undefined) return new Response(null, { status: 404 });
      return new Response(typeof body === "string" ? body : JSON.stringify(body));
    }) as typeof fetch,
  });
  const everything = {
    "/r/v/1.2.3/hashes.json": hashes,
    "/r/v/1.2.3/registry.json": index,
    "/r/registry.json": index,
    "/schema/v9/registry.json": schema,
  };

  it("accepts files the site doesn't serve yet, and ones it serves unchanged", async () => {
    expect(await liveProblems(["1.2.3"], site({}))).toEqual([]);
    expect(await liveProblems(["1.2.3"], site(everything))).toEqual([]);
  });

  it("stops on served hashes or schemas that differ, and on errors", async () => {
    const changed = { ...hashes, files: { "registry.json": "b".repeat(64) } };
    expect(await liveProblems(["1.2.3"], site({ "/r/v/1.2.3/hashes.json": changed }))).toHaveLength(
      1,
    );
    expect(await liveProblems(["1.2.3"], site({ "/r/v/1.2.3/hashes.json": 500 }))).toHaveLength(1);
    const edited = { "/schema/v9/registry.json": { ...schema, title: "edited" } };
    expect(await liveProblems(["1.2.3"], site(edited))).toEqual([
      { version: "v9/registry.json", message: expect.stringContaining("differs") },
    ]);
  });

  it("after a deploy, needs every snapshot, schema and the latest registry served", async () => {
    expect(await liveProblems(["1.2.3"], site(everything, true))).toEqual([]);
    const { "/r/registry.json": _latest, ...missing } = everything;
    expect(await liveProblems(["1.2.3"], site(missing, true))).toEqual([
      { version: "1.2.3", message: expect.stringContaining("/r/registry.json answered 404") },
    ]);
    expect(await liveProblems(["1.2.3"], site({}, true))).toHaveLength(4);
  });
});

const engines = { chromium, firefox, webkit };

// Each test drives a real browser, several times slower on CI runners than on a laptop.
describe.for(Object.keys(engines) as (keyof typeof engines)[])(
  "the site in %s",
  { timeout: 30_000 },
  (name) => {
    const engine = engines[name];
    const isChromium = name === "chromium";
    let server: Awaited<ReturnType<typeof serveSite>> | undefined;
    let browser: Browser;
    let context: BrowserContext;
    let origin = "";

    beforeAll(async () => {
      server = await serveSite(out);
      origin = server.origin;
      browser = await engine.launch();
      context = await browser.newContext();
      // Only Chromium lets a test grant clipboard access.
      if (isChromium) {
        await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
      }
    }, 60_000);

    afterAll(async () => {
      await browser?.close();
      await server?.close();
    });

    /**
     * Opens a page and collects the errors it logs, hydration mismatches and content security
     * policy violations included.
     */
    async function open(path: string): Promise<{ page: Page; errors: string[] }> {
      const page = await context.newPage();
      await page.addInitScript(reportViolations);
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(`${origin}${path}`);
      await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
      return { page, errors };
    }

    /** The element an area scrolls in, found as the site finds it. */
    const SCROLLER = "css=[data-uiux-part='body']";
    const canvasOf = (page: Page) => page.locator(".canvas").locator(SCROLLER).first();

    /** Opens a page in a context of its own, so that its storage starts empty. */
    async function isolated(
      path: string,
      {
        options = {},
        setup,
        hydrate = true,
      }: {
        options?: Parameters<Browser["newContext"]>[0];
        setup?: (page: Page) => Promise<unknown>;
        hydrate?: boolean;
      } = {},
    ) {
      const own = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
      const page = await own.newPage();
      await page.addInitScript(reportViolations);
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));
      await setup?.(page);
      await page.goto(`${origin}${path}`);
      if (hydrate) {
        await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
      }
      return { page, errors, close: () => own.close() };
    }

    /** What axe finds in the page, or in the one element `within` selects. */
    async function axeViolations(page: Page, within?: string): Promise<string[]> {
      const axe = join(dirname(createRequire(import.meta.url).resolve("axe-core")), "axe.min.js");
      // Evaluated rather than added as a script tag, which the site's policy would refuse.
      await page.evaluate(readFileSync(axe, "utf8"));
      return page.evaluate(async (within) => {
        const axe = (
          window as unknown as {
            axe: {
              run: (
                context: Document | string,
                options: object,
              ) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }>;
            };
          }
        ).axe;
        const results = await axe.run(within ?? document, {
          runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
        });
        return results.violations.flatMap((violation) =>
          violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")}`),
        );
      }, within);
    }

    it("hydrates every page without errors or accessibility violations", async () => {
      // The 404 page loads its assets from SITE_URL, so that it works at any depth.
      for (const { path } of site.pages.filter(({ hidden }) => !hidden)) {
        const { page, errors } = await open(path);
        expect(errors, path).toEqual([]);
        expect(await axeViolations(page), path).toEqual([]);
        await page.close();
      }
    }, 120_000);

    it("meets the same rules, contrast included, in dark", async () => {
      for (const { path } of site.pages.filter(({ hidden }) => !hidden)) {
        const { page } = await open(path);
        // Buttons transition their colors, and axe must not measure them halfway. Firefox and
        // WebKit never settle some transitions, so they're turned off rather than awaited.
        await page.evaluate(() => {
          const sheet = new CSSStyleSheet();
          sheet.replaceSync("*, ::before, ::after { transition: none !important; }");
          document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        });
        await page.evaluate(() => {
          document.documentElement.dataset.uiuxColorMode = "dark";
        });
        expect(await axeViolations(page), path).toEqual([]);
        await page.close();
      }
    }, 120_000);

    it("switches and remembers the color mode and density", async () => {
      const { page } = await open("/");
      const root = page.locator("html");
      const choice = (group: string, name: string) =>
        page.getByRole("radiogroup", { name: group }).getByRole("radio", { name, exact: true });
      const view = page.getByRole("button", { name: "View", exact: true });
      await view.click();
      await choice("Color mode", "Dark").click();
      await choice("Density", "Compact").click();
      await expect.poll(() => root.getAttribute("data-uiux-color-mode")).toBe("dark");
      expect(await root.getAttribute("data-uiux-density")).toBe("compact");

      await page.goto(`${origin}/docs/`);
      await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
      expect(await root.getAttribute("data-uiux-color-mode")).toBe("dark");
      await view.click();
      expect(await choice("Color mode", "Dark").isChecked()).toBe(true);

      await choice("Color mode", "System").click();
      await choice("Density", "Standard").click();
      await expect.poll(() => root.getAttribute("data-uiux-color-mode")).toBeNull();
      expect(await root.getAttribute("data-uiux-density")).toBeNull();
      await page.close();
    });

    it("starts every page's heading as far from the top", async () => {
      const top = async (path: string) => {
        const { page } = await open(path);
        const distance = await page.evaluate(() => {
          const top = (selector: string) =>
            document.querySelector(selector)?.getBoundingClientRect().top ?? 0;
          return Math.round(top("#main h1") - top("#main"));
        });
        await page.close();
        return distance;
      };
      expect(await top("/")).toBe(await top("/pro/"));
    });

    it("copies code", async () => {
      const { page } = await open("/docs/installation/");
      const block = page.locator(".uiux-code-block").first();
      await block.getByRole("button", { name: "Copy code" }).click();
      if (isChromium) {
        await expect.poll(() => block.getByRole("status").textContent()).toBe("Copied");
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
          await block.locator("code").textContent(),
        );
      }
      await page.close();
    });

    it("keeps the last valid spec beside the issues of the text, and runs its actions", async () => {
      const { page } = await open("/");
      const demo = page.locator(".spec");
      const input = demo.getByRole("textbox");
      await demo.getByRole("button", { name: "Create report" }).click();
      await expect
        .poll(() => demo.locator(".spec-log").textContent())
        .toBe("reports.create ran, from human.");

      await input.fill('{ "component": "uiux.empty-state", "props": {} }');
      await expect.poll(() => demo.locator(".issues").count()).toBe(1);
      expect(await demo.getByRole("button", { name: "Create report" }).count()).toBe(1);

      await input.fill("{");
      await expect.poll(() => demo.locator(".issues").textContent()).toMatch(/^spec /);
      await page.close();
    });

    it("hydrates a Select from a spec that opens, chooses and keeps its choice", async () => {
      const { page, errors } = await open("/components/select/");
      await page.locator("#bottom-panel").getByRole("tab", { name: "Agent" }).click();
      const demo = page.locator(".spec");
      const select = demo.getByRole("combobox", { name: "Select" });
      expect(await select.textContent()).toBe("Choose an option");
      await select.click();
      await expect.poll(() => select.getAttribute("aria-expanded")).toBe("true");
      await demo.getByRole("option", { name: "Banana" }).click();
      await expect.poll(() => select.textContent()).toBe("Banana");
      expect(await select.getAttribute("aria-expanded")).toBe("false");

      const input = demo.getByRole("textbox");
      const spec = JSON.parse(await input.inputValue());
      await input.fill(JSON.stringify({ ...spec, props: { ...spec.props, placeholder: "Pick" } }));
      await expect.poll(() => select.textContent()).toBe("Banana");
      expect(errors).toEqual([]);
      await page.close();
    });

    it("runs a whole screen in the Agent tab: shared fields, a Dialog and a submit", async () => {
      const { page, errors } = await open("/components/button/");
      const panel = page.locator("#bottom-panel");
      await panel.getByRole("tab", { name: "Agent" }).click();
      await panel.getByRole("combobox", { name: "Screen" }).click();
      await page.getByRole("option", { name: "Account settings" }).click();
      const output = panel.locator(".spec-output");
      await output.getByRole("textbox", { name: "Email" }).fill("grace@example.com");
      await output.getByRole("button", { name: "Save" }).click();
      await expect
        .poll(() => output.locator(".spec-log").textContent())
        .toBe('settings.save ran, from human, with {"email":"grace@example.com","plan":"team"}.');
      await output.getByRole("button", { name: "Close account" }).click();
      const dialog = page.getByRole("dialog", { name: "Close your account?" });
      await dialog.getByRole("button", { name: "Request closure" }).click();
      await expect.poll(() => dialog.count()).toBe(0);
      await expect
        .poll(() => output.locator(".spec-log").textContent())
        .toBe("account.requestClose ran, from human.");

      await panel.locator("summary", { hasText: "Instructions for an agent" }).click();
      expect(await panel.locator(".playground code").first().textContent()).toContain(
        "/llms.txt first",
      );
      expect(errors).toEqual([]);
      await page.close();
    });

    it("edits a Button in the workbench, with its code, events, issues and own color mode", async () => {
      const { page, errors } = await open("/components/button/");
      const stage = page.locator(".stage");
      const inspector = page.locator(".inspector");
      const code = page.locator("#bottom-panel [role=tabpanel]:not([hidden]) code");
      const label = inspector.getByRole("textbox", { name: "label", exact: true });

      await label.fill("Save");
      await expect.poll(() => stage.getByRole("button").textContent()).toBe("Save");
      await page.locator("#bottom-panel").getByRole("tab", { name: "React" }).click();
      expect(await code.textContent()).toContain('label="Save"');
      await page.locator("#bottom-panel").getByRole("tab", { name: "Spec" }).click();
      expect(JSON.parse((await code.textContent()) ?? "")).toMatchObject({
        component: "uiux.button",
        props: { label: "Save" },
      });

      await stage.getByRole("button", { name: "Save" }).click();
      await page.locator("#bottom-panel").getByRole("tab", { name: "Events" }).click();
      await expect.poll(() => page.locator(".event-log").textContent()).toContain("press");

      await page.getByRole("combobox", { name: "Stage color mode" }).click();
      await page.getByRole("option", { name: "Dark", exact: true }).click();
      await expect.poll(() => stage.getAttribute("data-uiux-color-mode")).toBe("dark");

      await label.fill("");
      await expect
        .poll(() => page.locator(".stage-issues").textContent())
        .toContain("A button needs a label or an accessibleLabel.");

      await page.getByRole("button", { name: "Reset", exact: true }).click();
      await expect.poll(() => stage.getByRole("button").textContent()).toBe("Button");
      expect(await stage.getAttribute("data-uiux-color-mode")).toBeNull();
      expect(await page.locator(".stage-issues").count()).toBe(0);
      // The Button reports the label it was left without in development, as it should.
      expect(errors.filter((error) => !error.includes("needs a label"))).toEqual([]);
      await page.close();
    });

    it("holds a Select's state in the workbench and follows its events", async () => {
      const { page, errors } = await open("/components/select/");
      const stage = page.locator(".stage");
      const inspector = page.locator(".inspector");
      await stage.getByRole("combobox").click();
      await expect
        .poll(() => inspector.getByRole("checkbox", { name: "open" }).isChecked())
        .toBe(true);
      await stage.getByRole("option", { name: "Banana" }).click();
      await expect
        .poll(() => inspector.getByRole("combobox", { name: "value", exact: true }).textContent())
        .toBe("banana");
      await page.locator("#bottom-panel").getByRole("tab", { name: "React" }).click();
      expect(
        await page.locator("#bottom-panel [role=tabpanel]:not([hidden]) code").textContent(),
      ).toContain('defaultValue="banana"');
      await page.locator("#bottom-panel").getByRole("tab", { name: "Events" }).click();
      expect(await page.locator(".event-log").textContent()).toContain(
        'valueChange {"value":"banana"}',
      );
      expect(errors).toEqual([]);
      await page.close();
    });

    it("shows a Dialog in place, opens it as a modal in the stage's color mode, and closes it", async () => {
      const { page, errors } = await open("/components/dialog/");
      const stage = page.locator(".stage");
      const openState = page.locator(".inspector").getByRole("checkbox", { name: "open" });
      expect(await stage.locator("dialog[data-uiux-open]").count()).toBe(1);

      await page.getByRole("combobox", { name: "Stage color mode" }).click();
      await page.getByRole("option", { name: "Dark", exact: true }).click();
      await openState.check();
      const dialog = stage.getByRole("dialog");
      await expect.poll(() => dialog.evaluate((element) => element.matches(":modal"))).toBe(true);
      // The modal is in the top layer, and still takes the stage's color mode from the DOM tree.
      const canvas = (locator: ReturnType<Page["locator"]>) =>
        locator.evaluate((element) =>
          getComputedStyle(element).getPropertyValue("--uiux-color-bg-canvas"),
        );
      expect(await canvas(dialog)).toBe(await canvas(stage));
      expect(await canvas(stage)).not.toBe(await canvas(page.locator("html")));

      await page.keyboard.press("Escape");
      await expect.poll(() => openState.isChecked()).toBe(false);
      expect(errors).toEqual([]);
      await page.close();
    });

    it("edits a token for previews, then for the whole site, and resets it from any page", async () => {
      const { page, errors } = await open("/tokens/");
      const editor = page.locator("#inspector");
      const stage = page.locator(".token-stage");
      const primary = (locator: ReturnType<Page["locator"]>) =>
        locator.evaluate((element) =>
          getComputedStyle(element).getPropertyValue("--uiux-color-action-primary-bg").trim(),
        );
      const engineValue = await primary(page.locator("html"));

      await editor.getByRole("textbox", { name: "New value, light" }).fill("#5b3df5");
      await editor.getByRole("button", { name: "Use" }).first().click();
      await expect.poll(() => primary(stage)).toBe("#5b3df5");
      expect(await primary(page.locator("html"))).toBe(engineValue);
      await expect
        .poll(() =>
          stage
            .getByRole("button", { name: "Save" })
            .evaluate((b) => getComputedStyle(b).backgroundColor),
        )
        .toBe("rgb(91, 61, 245)");
      expect(await page.getByRole("link", { name: "Reset preview tokens" }).count()).toBe(1);

      await editor.getByRole("radio", { name: "Whole site" }).check({ force: true });
      await expect
        .poll(() => page.getByRole("link", { name: "Reset site tokens" }).count())
        .toBe(1);
      await expect.poll(() => primary(page.locator("html"))).toBe("#5b3df5");

      const tokenSheets = () =>
        page.evaluate(
          (mark) => document.adoptedStyleSheets.filter((sheet) => mark in sheet).length,
          TOKEN_SHEET,
        );
      await page.goto(`${origin}/docs/`, { waitUntil: "domcontentloaded" });
      expect(await tokenSheets()).toBe(1);
      expect(await primary(page.locator("html"))).toBe("#5b3df5");
      await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
      expect(await tokenSheets()).toBe(1);

      await page.getByRole("link", { name: "Reset site tokens" }).click();
      await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
      expect(new URL(page.url()).search).toBe("");
      expect(await tokenSheets()).toBe(0);
      expect(await primary(page.locator("html"))).toBe(engineValue);
      expect(await page.evaluate(() => localStorage.getItem("uiuxengine.tokens.v1"))).toBeNull();
      expect(await page.getByRole("link", { name: /^Reset .* tokens$/ }).count()).toBe(0);
      expect(errors).toEqual([]);
      await page.close();
    });

    it("keeps the inspector and the bottom panel around the canvas while it scrolls", async () => {
      const { page, errors } = await open("/components/button/");
      await page.setViewportSize({ width: 1440, height: 900 });
      const canvas = canvasOf(page);
      const box = async (selector: string) => {
        const found = await page.locator(selector).boundingBox();
        if (!found) throw new Error(`${selector} isn't shown.`);
        return found;
      };
      await canvas.evaluate((element) => element.scrollTo(0, 800));
      expect(await canvas.evaluate((element) => element.scrollTop)).toBe(800);
      expect(await page.evaluate(() => document.scrollingElement?.scrollTop)).toBe(0);
      const area = await box(".canvas");
      const tabs = await box(".page-tabs");
      const inspector = await box("#inspector");
      const bottom = await box("#bottom-panel");
      expect(Math.round(inspector.y)).toBe(Math.round(tabs.y));
      expect(Math.round(bottom.y)).toBe(Math.round(area.y + area.height));
      expect(Math.round(inspector.y + inspector.height)).toBe(Math.round(bottom.y + bottom.height));
      expect(Math.round(bottom.x + bottom.width)).toBe(Math.round(inspector.x));
      expect(errors).toEqual([]);
      await page.close();
    });

    it("shows the sidebar's current link, and keeps the sidebar's place between page loads", async () => {
      const page = await context.newPage();
      await page.setViewportSize({ width: 1300, height: 600 });
      await page.goto(`${origin}/components/dialog/`);
      const sidebar = page.locator("#sidebar").locator(SCROLLER);
      const scrollTop = () => sidebar.evaluate((element) => Math.round(element.scrollTop));
      const currentIsShown = () =>
        sidebar.evaluate((element) => {
          const area = element.getBoundingClientRect();
          const link = element.querySelector('[aria-current="page"]')?.getBoundingClientRect();
          return !!link && link.top >= area.top && link.bottom <= area.bottom;
        });
      expect(await scrollTop()).toBeGreaterThan(0);
      expect(await currentIsShown()).toBe(true);

      await page.goto(`${origin}/components/menu/`);
      await sidebar.evaluate((element) => element.scrollTo(0, 120));
      await page.reload();
      expect(await scrollTop()).toBe(120);
      expect(await currentIsShown()).toBe(true);
      await page.close();
    });

    describe("the shell", () => {
      const LAYOUT_KEY = "uiuxengine.layout";
      const scrolls = (page: Page) =>
        page.evaluate(() => {
          const document_ = document.scrollingElement as Element;
          const canvas = document.querySelector(".canvas > [data-uiux-part='body']") as HTMLElement;
          return {
            document: document_.scrollHeight > window.innerHeight,
            sideways: document_.scrollWidth > window.innerWidth,
            canvas: canvas.scrollHeight > canvas.clientHeight,
          };
        });

      it("has one banner, labelled navigation, one main and contentinfo, with the skip link first", async () => {
        const { page, close } = await isolated("/components/button/");
        expect(await page.getByRole("banner").count()).toBe(1);
        expect(await page.getByRole("main").count()).toBe(1);
        expect(await page.getByRole("contentinfo").count()).toBe(1);
        const navigations = page.getByRole("complementary", { name: "Sidebar" });
        for (const name of ["Sections", "Components"]) {
          expect(await navigations.getByRole("navigation", { name, exact: true }).count()).toBe(1);
        }
        expect(await page.getByRole("navigation").count()).toBe(2);
        expect(
          await page.evaluate(() => document.body.firstElementChild?.getAttribute("href")),
        ).toBe("#main");
        const inspector = page.getByRole("complementary", { name: "Inspector", exact: true });
        expect(await inspector.count()).toBe(1);
        expect(await page.getByRole("region", { name: "Output", exact: true }).count()).toBe(1);

        await page.goto(`${origin}/docs/installation/`);
        expect(await page.getByRole("complementary", { name: "On this page" }).count()).toBe(1);
        expect(await page.getByRole("main").getByRole("complementary").count()).toBe(0);
        await close();
      });

      it("collapses a panel from its toggle, keeps focus there, and remembers the choice", async () => {
        const { page, errors, close } = await isolated("/components/button/");
        const toggle = page.getByRole("button", { name: "Inspector", exact: true });
        const inspector = page.locator("#inspector");
        expect(await toggle.getAttribute("aria-controls")).toBe("inspector");
        expect(await toggle.getAttribute("aria-expanded")).toBe("true");

        await toggle.focus();
        await page.keyboard.press("Enter");
        await expect.poll(() => toggle.getAttribute("aria-expanded")).toBe("false");
        expect(await inspector.isVisible()).toBe(false);
        expect(await toggle.evaluate((element) => element === document.activeElement)).toBe(true);

        await page.reload();
        expect(await page.locator("html").getAttribute("data-inspector-closed")).not.toBeNull();
        expect(await inspector.isVisible()).toBe(false);
        // One column has no toggles and shows the panel, and widening restores the choice.
        await page.setViewportSize({ width: 600, height: 900 });
        await expect.poll(() => inspector.isVisible()).toBe(true);
        await page.setViewportSize({ width: 1440, height: 900 });
        await expect.poll(() => inspector.isVisible()).toBe(false);

        await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
        await toggle.click();
        await expect.poll(() => inspector.isVisible()).toBe(true);
        expect(await page.evaluate((key) => localStorage.getItem(key), LAYOUT_KEY)).toBeNull();
        expect(errors).toEqual([]);
        await close();
      });

      it("scrolls each area where they dock, and the document in one column", async () => {
        const { page, close } = await isolated("/docs/installation/");
        for (const width of [1440, 960]) {
          await page.setViewportSize({ width, height: 700 });
          expect(await scrolls(page), `${width}`).toMatchObject({ document: false, canvas: true });
        }
        await page.setViewportSize({ width: 600, height: 700 });
        expect(await scrolls(page)).toMatchObject({ document: true, canvas: false });

        await page.setViewportSize({ width: 1440, height: 700 });
        await page.goto(`${origin}/tokens/`);
        await page.locator("#sidebar").getByRole("link", { name: "Density", exact: true }).click();
        await expect
          .poll(() =>
            page.evaluate(() => {
              const area = document.querySelector(".canvas")?.getBoundingClientRect();
              const target = document.getElementById("collection-density")?.getBoundingClientRect();
              return !!area && !!target && target.top >= area.top - 1 && target.top < area.bottom;
            }),
          )
          .toBe(true);
        expect(await canvasOf(page).evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
        expect(await page.evaluate(() => document.scrollingElement?.scrollTop)).toBe(0);
        await close();
      });

      it.runIf(isChromium)(
        "keeps panel boundaries and the current link in forced colors",
        async () => {
          const { page, close } = await isolated("/components/button/", {
            options: { forcedColors: "active" },
          });
          const borders: [string, string][] = [
            [".title-bar", "border-bottom"],
            [".status-bar", "border-top"],
            [".navigation", "border-right"],
            ["#inspector", "border-left"],
            ["#bottom-panel", "border-top"],
          ];
          for (const [selector, side] of borders) {
            expect(
              await page
                .locator(selector)
                .evaluate(
                  (element, side) => [
                    getComputedStyle(element).getPropertyValue(`${side}-style`),
                    Number.parseFloat(getComputedStyle(element).getPropertyValue(`${side}-width`)) >
                      0,
                  ],
                  side,
                ),
              `${selector} ${side}`,
            ).toEqual(["solid", true]);
          }
          expect(
            await page
              .locator('#sidebar [data-section] [aria-current="page"]')
              .evaluate((element) => getComputedStyle(element).borderInlineStartStyle),
          ).toBe("solid");
          await close();
        },
      );

      it("never scrolls the page sideways at 320 px wide, or at 200% and 400% zoom", async () => {
        const paths = [
          "/",
          "/docs/installation/",
          "/components/button/",
          "/tokens/",
          "/changelog/",
        ];
        // A 1280 by 1024 window at 200% and 400% zoom is 640 by 512 and 320 by 256 CSS pixels.
        const sizes: [number, number][] = [
          [320, 640],
          [640, 512],
          [320, 256],
        ];
        for (const [width, height] of sizes) {
          const { page, close } = await isolated("/", { options: { viewport: { width, height } } });
          for (const path of paths) {
            await page.goto(`${origin}${path}`);
            expect((await scrolls(page)).sideways, `${path} at ${width} by ${height}`).toBe(false);
            expect(await page.getByRole("button", { name: "Menu" }).isVisible()).toBe(true);
          }
          await close();
        }
      }, 60_000);

      it.each([
        ["invalid", "{"],
        [
          "from another version",
          JSON.stringify({
            version: 4,
            panels: { sidebar: true, inspector: false, bottom: true },
          }),
        ],
        ["incomplete", JSON.stringify({ version: 1, panels: { inspector: false } })],
      ])("falls back to the default layout when the stored one is %s", async (_case, stored) => {
        const { page, errors, close } = await isolated("/components/button/", {
          setup: (page) =>
            page.addInitScript(
              ({ key, value }) => {
                if (!sessionStorage.getItem("seeded")) {
                  sessionStorage.setItem("seeded", "true");
                  localStorage.setItem(key, value);
                }
              },
              { key: LAYOUT_KEY, value: stored },
            ),
        });
        for (const panel of ["sidebar", "inspector", "bottom"]) {
          expect(await page.locator("html").getAttribute(`data-${panel}-closed`)).toBeNull();
        }
        expect(await page.locator("#inspector").isVisible()).toBe(true);
        expect(await page.evaluate((key) => localStorage.getItem(key), LAYOUT_KEY)).toBeNull();
        expect(errors).toEqual([]);
        await close();
      });

      it("works for the page when storage is unavailable", async () => {
        const { page, errors, close } = await isolated("/components/button/", {
          setup: (page) =>
            page.addInitScript(() => {
              for (const name of ["localStorage", "sessionStorage"]) {
                Object.defineProperty(window, name, {
                  get() {
                    throw new DOMException("Storage is disabled.", "SecurityError");
                  },
                });
              }
            }),
        });
        const toggle = page.getByRole("button", { name: "Inspector", exact: true });
        await toggle.click();
        await expect.poll(() => page.locator("#inspector").isVisible()).toBe(false);
        await page.getByRole("button", { name: "View", exact: true }).click();
        await page
          .getByRole("radiogroup", { name: "Color mode" })
          .getByRole("radio", { name: "Dark", exact: true })
          .click();
        await expect
          .poll(() => page.locator("html").getAttribute("data-uiux-color-mode"))
          .toBe("dark");
        expect(errors).toEqual([]);
        await close();
      });

      it("reads and navigates without JavaScript, with no panel toggles shown", async () => {
        const { page, close } = await isolated("/components/button/", {
          options: { javaScriptEnabled: false, viewport: { width: 600, height: 800 } },
          hydrate: false,
        });
        expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe("Button");
        expect(await page.locator(".panel-toggle").first().isVisible()).toBe(false);
        // The inspector and the output stay stacked, with no tabs between them.
        expect(await page.locator("#inspector").isVisible()).toBe(true);
        expect(await page.locator("#bottom-panel").isVisible()).toBe(true);
        expect(await page.getByRole("tablist", { name: "Panels" }).count()).toBe(0);
        await page.getByRole("button", { name: "Menu" }).click();
        expect(await page.locator(".sidebar-search").isVisible()).toBe(false);
        const dialogLink = page.locator("#sidebar").getByRole("link", { name: "Dialog" });
        await expect.poll(() => dialogLink.isVisible()).toBe(true);
        await dialogLink.click();
        await page.waitForURL("**/components/dialog/");
        expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe("Dialog");

        // Docked, the areas stand where they do with script, without what only script can do.
        await page.setViewportSize({ width: 1440, height: 900 });
        expect(await page.locator("#inspector").isVisible()).toBe(true);
        expect(await page.locator(".page-tabs").isVisible()).toBe(false);
        expect(await page.locator(".view-settings").isVisible()).toBe(false);
        await page.locator("#sidebar").getByRole("link", { name: "Select", exact: true }).click();
        await page.waitForURL("**/components/select/");
        await page.locator("#sidebar").getByRole("link", { name: "Docs", exact: true }).click();
        await page.waitForURL("**/docs/");
        await close();
      });

      it("shows a panel toggle only once it works", async () => {
        const blocked = await isolated("/components/button/", {
          setup: (page) => page.route("**/*.js", (route) => route.abort()),
          hydrate: false,
        });
        expect(await blocked.page.locator(".panel-toggle").first().isHidden()).toBe(true);
        await blocked.close();

        const { page, close } = await isolated("/components/button/", { hydrate: false });
        const toggle = page.getByRole("button", { name: "Output", exact: true });
        await toggle.waitFor({ state: "visible" });
        await toggle.click();
        await expect.poll(() => toggle.getAttribute("aria-expanded")).toBe("false");
        expect(await page.locator("#bottom-panel").isVisible()).toBe(false);
        await close();
      });

      it("switches between the inspector and the output with tabs in one column, and remembers it", async () => {
        const { page, errors, close } = await isolated("/components/button/");
        const panels = page.getByRole("tablist", { name: "Panels" });
        expect(await panels.count()).toBe(0);
        await page.setViewportSize({ width: 600, height: 800 });
        await expect.poll(() => panels.count()).toBe(1);
        expect(await page.locator("#inspector").isVisible()).toBe(true);
        expect(await page.locator("#bottom-panel").isVisible()).toBe(false);

        await panels.getByRole("tab", { name: "Output" }).click();
        await expect.poll(() => page.locator("#bottom-panel").isVisible()).toBe(true);
        expect(await page.locator("#inspector").isVisible()).toBe(false);
        await page.keyboard.press("ArrowLeft");
        await expect.poll(() => page.locator("#inspector").isVisible()).toBe(true);
        await page.keyboard.press("ArrowRight");
        await expect.poll(() => page.locator("#bottom-panel").isVisible()).toBe(true);

        await page.reload();
        await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
        await expect.poll(() => page.locator("#bottom-panel").isVisible()).toBe(true);
        expect(await page.locator("#inspector").isVisible()).toBe(false);
        const saved = await page.evaluate((key) => localStorage.getItem(key), LAYOUT_KEY);
        expect(JSON.parse(saved ?? "null")).toMatchObject({
          version: 3,
          tabs: { narrow: "output" },
        });

        // Docked, both show, and the bottom panel's own tabs keep working.
        await page.setViewportSize({ width: 1440, height: 900 });
        await expect.poll(() => panels.count()).toBe(0);
        expect(await page.locator("#inspector").isVisible()).toBe(true);
        expect(await page.locator("#bottom-panel").isVisible()).toBe(true);
        const output = page.locator("#bottom-panel").getByRole("tablist", { name: "Output" });
        await output.getByRole("tab", { name: "Spec" }).click();
        expect(await output.getByRole("tab", { name: "Spec" }).getAttribute("aria-selected")).toBe(
          "true",
        );
        expect(errors).toEqual([]);
        await close();
      });

      /** A panel's size along the axis its Splitter resizes, in whole CSS pixels. */
      const sizeOf = (page: Page, id: string) =>
        page.locator(`#${id}`).evaluate((element, id) => {
          const box = element.getBoundingClientRect();
          return Math.round(id === "bottom-panel" ? box.height : box.width);
        }, id);
      const storedSizes = async (page: Page) =>
        JSON.parse((await page.evaluate((key) => localStorage.getItem(key), LAYOUT_KEY)) ?? "null")
          ?.sizes;

      it("resizes each docked panel with its Splitter, by keys, mouse and touch, and remembers the sizes", async () => {
        const { page, errors, close } = await isolated("/components/button/");
        const sidebar = page.getByRole("separator", { name: "Resize sidebar" });
        const inspector = page.getByRole("separator", { name: "Resize inspector" });
        const output = page.getByRole("separator", { name: "Resize output" });
        expect(await sidebar.getAttribute("aria-controls")).toBe("sidebar");
        expect(await inspector.getAttribute("aria-controls")).toBe("inspector");
        expect(await output.getAttribute("aria-controls")).toBe("bottom-panel");
        expect(await sidebar.getAttribute("aria-orientation")).toBe("vertical");
        expect(await output.getAttribute("aria-orientation")).toBe("horizontal");
        const before = {
          sidebar: await sizeOf(page, "sidebar"),
          inspector: await sizeOf(page, "inspector"),
          bottom: await sizeOf(page, "bottom-panel"),
        };
        expect(await sidebar.getAttribute("aria-valuenow")).toBe(String(before.sidebar));
        expect(await sidebar.getAttribute("aria-valuetext")).toBe(`${before.sidebar} pixels`);

        await sidebar.focus();
        await page.keyboard.press("ArrowRight");
        await expect.poll(() => sizeOf(page, "sidebar")).toBeGreaterThan(before.sidebar);
        await inspector.focus();
        await page.keyboard.press("ArrowLeft");
        await expect.poll(() => sizeOf(page, "inspector")).toBeGreaterThan(before.inspector);
        await page.keyboard.press("Home");
        await expect.poll(() => sizeOf(page, "inspector")).toBe(200);

        const box = await output.boundingBox();
        if (!box) throw new Error("The output's Splitter isn't shown.");
        await page.mouse.move(box.x + 100, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + 100, box.y + box.height / 2 - 64, { steps: 4 });
        expect(await page.evaluate(() => getSelection()?.toString())).toBe("");
        await page.mouse.up();
        expect(await page.evaluate(() => getSelection()?.toString())).toBe("");
        await expect.poll(() => sizeOf(page, "bottom-panel")).toBeGreaterThan(before.bottom + 56);
        const dragged = await sizeOf(page, "bottom-panel");
        expect(await output.getAttribute("aria-valuenow")).toBe(String(dragged));

        if (isChromium) {
          // A finger drags it too, without scrolling the page.
          const session = await page.context().newCDPSession(page);
          const at = { x: box.x + 200, y: box.y - 64 + box.height / 2 };
          await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
          for (const dy of [16, 32]) {
            await session.send("Input.dispatchTouchEvent", {
              type: "touchMove",
              touchPoints: [{ x: at.x, y: at.y + dy }],
            });
          }
          await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
          await expect.poll(() => sizeOf(page, "bottom-panel")).toBeLessThan(dragged - 24);
          await session.detach();
        }

        const resized = {
          sidebar: await sizeOf(page, "sidebar"),
          bottom: await sizeOf(page, "bottom-panel"),
        };
        await page.reload();
        await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
        expect(await sizeOf(page, "inspector")).toBe(200);
        expect(await sizeOf(page, "sidebar")).toBe(resized.sidebar);
        expect(await sizeOf(page, "bottom-panel")).toBe(resized.bottom);
        expect(await storedSizes(page)).toEqual({ inspector: 200, ...resized });
        expect(errors).toEqual([]);
        await close();
      });

      it("resizes each panel with single clicks under View, which stays open, within its bounds", async () => {
        const { page, errors, close } = await isolated("/components/button/");
        const view = page.getByRole("button", { name: "View", exact: true });
        const button = (name: string) => page.getByRole("button", { name, exact: true });
        const sidebar = await sizeOf(page, "sidebar");
        const bottom = await sizeOf(page, "bottom-panel");
        await view.click();
        expect(await button("Reset sizes").isDisabled()).toBe(true);

        await button("Wider sidebar").click();
        await expect.poll(() => sizeOf(page, "sidebar")).toBe(sidebar + 48);
        await button("Shorter output").click();
        await expect.poll(() => sizeOf(page, "bottom-panel")).toBe(bottom - 48);
        await button("Taller output").click();
        await expect.poll(() => sizeOf(page, "bottom-panel")).toBe(bottom);
        // Narrower stops at the inspector's minimum, can't be pressed there, and passes the focus on.
        await button("Narrower inspector").focus();
        await page.keyboard.press("Enter");
        await expect.poll(() => sizeOf(page, "inspector")).toBe(200);
        await expect.poll(() => button("Narrower inspector").isDisabled()).toBe(true);
        await expect
          .poll(() => button("Wider inspector").evaluate((el) => el === document.activeElement))
          .toBe(true);
        expect(await view.getAttribute("aria-expanded")).toBe("true");
        // Not with Escape, which closes the focused button's Tooltip first where that shows.
        await view.click();
        await expect.poll(() => button("Wider sidebar").count()).toBe(0);

        // A closed panel can't be resized, and keeps its size for when it opens.
        await button("Output").click();
        await view.click();
        expect(await button("Taller output").isDisabled()).toBe(true);
        await button("Reset sizes").click();
        await expect.poll(() => sizeOf(page, "sidebar")).toBe(sidebar);
        expect(await storedSizes(page)).toEqual({ sidebar: null, inspector: null, bottom: null });
        await expect.poll(() => button("Reset sizes").isDisabled()).toBe(true);
        expect(errors).toEqual([]);
        await close();
      });

      it("has color mode and density under View in one column too, and nothing outside the window", async () => {
        for (const width of [320, 390, 1440]) {
          const { page, errors, close } = await isolated("/components/button/", {
            options: { viewport: { width, height: 800 } },
          });
          const view = page.getByRole("button", { name: "View", exact: true });
          await view.focus();
          await page.keyboard.press("Enter");
          // By selector: Firefox crashes in axe after `getByRole` has named a surface with inputs.
          const settings = page.locator(".view-settings [role='dialog']");
          await expect.poll(() => settings.isVisible()).toBe(true);
          // Opening it focuses the chosen color mode, and the arrows change it.
          const mode = (value: string) => settings.locator(`input[type=radio][value=${value}]`);
          await expect
            .poll(() => mode("system").evaluate((el) => el === document.activeElement))
            .toBe(true);
          await page.keyboard.press("ArrowRight");
          await expect.poll(() => mode("light").isChecked()).toBe(true);
          await page.keyboard.press("ArrowRight");
          await expect
            .poll(() => page.locator("html").getAttribute("data-uiux-color-mode"), {
              message: String(width),
            })
            .toBe("dark");
          const box = await settings.boundingBox();
          expect(box?.x, String(width)).toBeGreaterThanOrEqual(0);
          expect((box?.x ?? 0) + (box?.width ?? 9999)).toBeLessThanOrEqual(width);
          const docked = width >= 960;
          expect(await settings.getByText("Panel sizes").isVisible()).toBe(docked);
          expect(await settings.getByText("Section labels").isVisible()).toBe(docked);
          // Only View: it covers parts of the links behind it, which axe takes for small targets.
          expect(await axeViolations(page, ".view-settings"), String(width)).toEqual([]);
          await page.keyboard.press("Escape");
          await expect.poll(() => settings.isVisible()).toBe(false);
          expect(await view.evaluate((el) => el === document.activeElement)).toBe(true);
          expect(errors).toEqual([]);
          await close();
        }
      });

      it("clamps a stored size to what fits, and gives it back when the window widens or the panel opens", async () => {
        const { page, errors, close } = await isolated("/components/button/", {
          options: { viewport: { width: 1200, height: 900 } },
          setup: (page) =>
            page.addInitScript((key) => {
              if (!sessionStorage.getItem("seeded")) {
                sessionStorage.setItem("seeded", "true");
                localStorage.setItem(
                  key,
                  JSON.stringify({
                    version: 3,
                    panels: { sidebar: true, inspector: true, bottom: true },
                    sizes: { sidebar: 600, inspector: null, bottom: null },
                  }),
                );
              }
            }, LAYOUT_KEY),
        });
        const splitter = page.getByRole("separator", { name: "Resize sidebar" });
        expect(await sizeOf(page, "sidebar")).toBeLessThan(600);
        await expect
          .poll(() => splitter.getAttribute("aria-valuenow"))
          .toBe(await splitter.getAttribute("aria-valuemax"));

        await page.setViewportSize({ width: 1800, height: 900 });
        await expect.poll(() => sizeOf(page, "sidebar")).toBe(600);
        await expect.poll(() => splitter.getAttribute("aria-valuenow")).toBe("600");

        const toggle = page.getByRole("button", { name: "Sidebar", exact: true });
        await toggle.click();
        await expect.poll(() => splitter.isVisible()).toBe(false);
        await toggle.click();
        await expect.poll(() => splitter.isVisible()).toBe(true);
        expect(await sizeOf(page, "sidebar")).toBe(600);
        expect((await storedSizes(page)).sidebar).toBe(600);
        expect(errors).toEqual([]);
        await close();
      });

      it("shows the Splitters only where their panels dock, and once they work", async () => {
        const blocked = await isolated("/components/button/", {
          setup: (page) => page.route("**/*.js", (route) => route.abort()),
          hydrate: false,
        });
        expect(await blocked.page.locator(".panel-splitter").count()).toBe(3);
        for (const splitter of await blocked.page.locator(".panel-splitter").all()) {
          expect(await splitter.isHidden()).toBe(true);
        }
        expect(await blocked.page.locator(".view-settings").isHidden()).toBe(true);
        await blocked.close();

        const { page, close } = await isolated("/components/button/");
        const shown = async () =>
          (
            await page
              .locator(".panel-splitter")
              .evaluateAll((elements) =>
                elements
                  .filter((element) => element.getClientRects().length > 0)
                  .map((element) => element.getAttribute("aria-label")),
              )
          ).sort();
        expect(await shown()).toEqual(["Resize inspector", "Resize output", "Resize sidebar"]);
        await page.getByRole("button", { name: "Output", exact: true }).click();
        await expect.poll(shown).toEqual(["Resize inspector", "Resize sidebar"]);
        await page.setViewportSize({ width: 600, height: 800 });
        expect(await shown()).toEqual([]);
        await close();
      });

      it("docks the areas where a canvas of 480 px fits, and is one column anywhere else", async () => {
        const { page, close } = await isolated("/components/button/", {
          options: { viewport: { width: 960, height: 480 } },
        });
        const shown = (selector: string) => page.locator(selector).isVisible();
        const width = (selector: string) =>
          page.locator(selector).evaluate((element) => element.getBoundingClientRect().width);
        const menu = page.getByRole("button", { name: "Menu", exact: true });
        const sidebarToggle = page.getByRole("button", { name: "Sidebar", exact: true });

        expect(await shown("#sidebar")).toBe(true);
        expect(await shown(".page-tabs")).toBe(true);
        expect(await menu.isVisible()).toBe(false);
        expect(await sidebarToggle.isVisible()).toBe(true);
        expect(await width(".navigation")).toBe(240);
        expect(await width("#inspector")).toBe(240);
        expect(await width(".canvas")).toBe(480);

        for (const size of [
          { width: 959, height: 900 },
          { width: 1280, height: 479 },
        ]) {
          await page.setViewportSize(size);
          expect(await shown("#sidebar")).toBe(false);
          expect(await shown(".page-tabs")).toBe(false);
          expect(await menu.isVisible()).toBe(true);
          expect(await sidebarToggle.isVisible()).toBe(false);
          await menu.focus();
          await page.keyboard.press("Enter");
          await expect.poll(() => shown("#sidebar")).toBe(true);
          await page.keyboard.press("Escape");
          await expect.poll(() => shown("#sidebar")).toBe(false);
          expect(await menu.evaluate((element) => element === document.activeElement)).toBe(true);
        }
        await close();
      });
    });

    describe("page tabs", () => {
      const strip = (page: Page) => page.getByRole("tablist", { name: "Open pages" });
      const tab = (page: Page, name: string) => strip(page).getByRole("tab", { name, exact: true });
      const side = (page: Page, name: string) =>
        page.locator("#sidebar").getByRole("link", { name, exact: true });
      const title = (page: Page) => page.getByRole("heading", { level: 1 }).textContent();
      const path = (page: Page) => new URL(page.url()).pathname;
      /** The open tabs: `*` is the one that is shown, and `~` the preview. */
      const tabs = (page: Page) =>
        strip(page)
          .getByRole("tab")
          .evaluateAll((all) =>
            all.map(
              (one) =>
                (one.getAttribute("aria-selected") === "true" ? "*" : "") +
                one.textContent +
                (one.hasAttribute("data-uiux-preview") ? "~" : ""),
            ),
          );
      const expectTabs = (page: Page, open: string[]) =>
        expect.poll(() => tabs(page)).toEqual(open);
      const repeatedIds = (page: Page) =>
        page.evaluate(() => {
          const ids = [...document.querySelectorAll("[id]")].map(({ id }) => id);
          return ids.filter((id, index) => ids.indexOf(id) !== index);
        });
      /** Says that a page was loaded by the browser, which clears the mark. */
      const mark = (page: Page) => page.evaluate(() => Object.assign(window, { marked: true }));
      const isMarked = (page: Page) => page.evaluate(() => "marked" in window);

      it("previews a page on a click, in the sidebar and in a page, in the place of the last", async () => {
        const { page, errors, close } = await isolated("/components/button/");
        await mark(page);
        await expectTabs(page, ["*Button~"]);
        await side(page, "Menu").click();
        await expectTabs(page, ["*Menu~"]);
        expect(path(page)).toBe("/components/menu/");
        expect(await page.title()).toBe("Menu · UI/UX Engine");
        expect(await title(page)).toBe("Menu");
        expect(await side(page, "Menu").getAttribute("aria-current")).toBe("page");
        expect(await side(page, "Button").getAttribute("aria-current")).toBeNull();
        expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe(
          `${SITE_URL}/components/menu/`,
        );

        await page.getByRole("main").getByRole("link", { name: "Components", exact: true }).click();
        await expectTabs(page, ["*Components~"]);
        expect(path(page)).toBe("/components/");
        await page.getByRole("contentinfo").getByRole("link", { name: "Legal" }).click();
        await expect.poll(() => path(page)).toBe("/legal/");
        expect(await isMarked(page)).toBe(true);
        expect(errors).toEqual([]);
        await close();
      });

      it("keeps a tab on a double click or a change in the workbench, and its state while another shows", async () => {
        const { page, errors, close } = await isolated("/components/button/");
        await tab(page, "Button").dblclick();
        await expectTabs(page, ["*Button"]);
        await side(page, "Select").dblclick();
        await expectTabs(page, ["Button", "*Select"]);
        await side(page, "Checkbox").click();
        await expectTabs(page, ["Button", "Select", "*Checkbox~"]);
        const inspector = page.locator("#inspector");
        const label = inspector.getByRole("textbox", { name: "label", exact: true });
        await label.fill("Kept");
        await expectTabs(page, ["Button", "Select", "*Checkbox"]);
        await canvasOf(page).evaluate((element) => element.scrollTo(0, 300));

        await side(page, "Dialog").click();
        await expectTabs(page, ["Button", "Select", "Checkbox", "*Dialog~"]);
        // One that is open is shown in its own tab, wherever the click was.
        await side(page, "Button").click();
        await expectTabs(page, ["*Button", "Select", "Checkbox", "Dialog~"]);
        await tab(page, "Checkbox").click();
        await expectTabs(page, ["Button", "Select", "*Checkbox", "Dialog~"]);
        expect(await label.inputValue()).toBe("Kept");
        expect(await page.locator(".stage").getByRole("checkbox", { name: "Kept" }).count()).toBe(
          1,
        );
        expect(await canvasOf(page).evaluate((element) => element.scrollTop)).toBe(300);
        expect(await repeatedIds(page)).toEqual([]);
        expect(await axeViolations(page)).toEqual([]);
        expect(errors).toEqual([]);
        await close();
      });

      it("closes a tab by its button, a middle click or Delete, and shows Home after the last", async () => {
        const { page, errors, close } = await isolated("/components/button/");
        await tab(page, "Button").dblclick();
        await side(page, "Select").dblclick();
        await side(page, "Checkbox").dblclick();
        await side(page, "Dialog").click();
        await expectTabs(page, ["Button", "Select", "Checkbox", "*Dialog~"]);
        await tab(page, "Select").click({ button: "middle" });
        await expectTabs(page, ["Button", "Checkbox", "*Dialog~"]);
        expect(await title(page)).toBe("Dialog");

        const buttons = strip(page).locator("[data-uiux-part='close']");
        await buttons.last().click();
        await expectTabs(page, ["Button", "*Checkbox"]);
        await expect.poll(() => title(page)).toBe("Checkbox");
        expect(path(page)).toBe("/components/checkbox/");

        await tab(page, "Checkbox").focus();
        await page.keyboard.press("Delete");
        await expectTabs(page, ["*Button"]);
        await expect
          .poll(() => tab(page, "Button").evaluate((one) => one === document.activeElement))
          .toBe(true);
        await page.keyboard.press("Delete");
        await expectTabs(page, ["*Home~"]);
        expect(path(page)).toBe("/");
        expect(errors).toEqual([]);
        await close();
      });

      it("goes back and forward between pages, and reopens a closed one as a preview", async () => {
        const { page, errors, close } = await isolated("/components/button/");
        await tab(page, "Button").dblclick();
        await side(page, "Select").dblclick();
        await side(page, "Menu").click();
        await expectTabs(page, ["Button", "Select", "*Menu~"]);
        await page.goBack();
        await expectTabs(page, ["Button", "*Select", "Menu~"]);
        await expect.poll(() => title(page)).toBe("Select");
        await page.goBack();
        await expectTabs(page, ["*Button", "Select", "Menu~"]);
        await page.goForward();
        await expectTabs(page, ["Button", "*Select", "Menu~"]);

        await tab(page, "Button").click({ button: "middle" });
        await expectTabs(page, ["*Select", "Menu~"]);
        await page.goBack();
        await expectTabs(page, ["Select", "*Button~"]);
        await expect.poll(() => title(page)).toBe("Button");
        expect(errors).toEqual([]);
        await close();
      });

      it("leaves a click with a modifier, a file and another site's pages to the browser", async () => {
        const { page, close } = await isolated("/components/button/");
        await mark(page);
        // Headless browsers differ in what they open, so this asks who handled the click.
        const handled = (selector: string, init: object) =>
          page.evaluate(
            ({ selector, init }) => {
              const link = document.querySelector(selector);
              if (!link) throw new Error(`No ${selector}`);
              let prevented = false;
              const last = (event: Event) => {
                prevented = event.defaultPrevented;
                event.preventDefault();
              };
              window.addEventListener("click", last, { once: true });
              link.dispatchEvent(
                new MouseEvent("click", { bubbles: true, cancelable: true, ...init }),
              );
              return prevented;
            },
            { selector, init },
          );
        const menu = '#sidebar a[href$="components/menu/"]';
        for (const init of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }]) {
          expect(await handled(menu, init), JSON.stringify(init)).toBe(false);
        }
        expect(await handled('footer a[href$="llms.txt"]', {})).toBe(false);
        expect(await handled('footer a[href^="https://github.com"]', {})).toBe(false);
        await expectTabs(page, ["*Button~"]);
        expect(await handled(menu, {})).toBe(true);
        await expectTabs(page, ["*Menu~"]);
        await close();
      });

      it("remembers the kept tabs, and opens the address it was given beside them", async () => {
        const { page, errors, close } = await isolated("/components/button/");
        await tab(page, "Button").dblclick();
        await side(page, "Select").click();
        await expectTabs(page, ["Button", "*Select~"]);
        await page.goto(`${origin}/docs/`);
        await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
        await expectTabs(page, ["Button", "*Docs~"]);
        await tab(page, "Button").click();
        await expect.poll(() => title(page)).toBe("Button");
        await expectTabs(page, ["*Button", "Docs~"]);
        expect(errors).toEqual([]);
        await close();
      });

      it("goes to a heading in this page and in another", async () => {
        const { page, errors, close } = await isolated("/components/button/");
        const isShown = (id: string) =>
          page.evaluate((id) => {
            const area = document.querySelector(".canvas")?.getBoundingClientRect();
            const top = document.getElementById(id)?.getBoundingClientRect().top;
            return !!area && top !== undefined && top >= area.top - 1 && top < area.bottom;
          }, id);
        await side(page, "Tokens").click();
        await expectTabs(page, ["*Tokens~"]);
        await side(page, "Density").click();
        await expect.poll(() => isShown("collection-density")).toBe(true);
        expect(new URL(page.url()).hash).toBe("#collection-density");
        await side(page, "Theme").click();
        await expect.poll(() => isShown("collection-theme")).toBe(true);
        await page.goBack();
        await expect.poll(() => new URL(page.url()).hash).toBe("#collection-density");
        await page.goBack();
        await page.goBack();
        await expect.poll(() => title(page)).toBe("Button");
        expect(errors).toEqual([]);
        await close();
      });

      it("lists the pages of the section that is shown, and keeps each list's place", async () => {
        const { page, errors, close } = await isolated("/components/button/");
        await page.setViewportSize({ width: 1300, height: 600 });
        const list = page.locator("#sidebar [data-section]");
        const section = () => list.getAttribute("data-section");
        const scroller = list.locator(SCROLLER);
        const current = (name: string) => side(page, name).getAttribute("aria-current");
        expect(await section()).toBe("/components/");
        expect(await current("Components")).toBe("page");
        await side(page, "Menu").dblclick();
        await expectTabs(page, ["*Menu"]);
        await list.locator("summary").first().click();
        await expect.poll(() => side(page, "Link Button").isVisible()).toBe(false);
        await scroller.evaluate((element) => element.scrollTo(0, 60));

        await side(page, "Docs").click();
        await expectTabs(page, ["Menu", "*Docs~"]);
        await expect.poll(section).toBe("/docs/");
        expect(await current("Docs")).toBe("page");
        expect(await current("Introduction")).toBe("page");
        expect(await scroller.evaluate((element) => element.scrollTop)).toBe(0);
        await side(page, "Installation").click();
        await expectTabs(page, ["Menu", "*Installation~"]);
        expect(await section()).toBe("/docs/");

        // The list follows a tab too, and comes back as it was.
        await tab(page, "Menu").click();
        await expect.poll(section).toBe("/components/");
        expect(await scroller.evaluate((element) => element.scrollTop)).toBe(60);
        expect(await side(page, "Link Button").isVisible()).toBe(false);
        expect(errors).toEqual([]);
        await close();
      });

      it("fills the sidebar below a short list, docked and in one column", async () => {
        for (const width of [1280, 390]) {
          const { page, close } = await isolated("/docs/theming/", {
            options: { viewport: { width, height: 1000 } },
          });
          if (width === 390) await page.getByRole("button", { name: "Menu", exact: true }).click();
          const sidebar = await page.locator("#sidebar").boundingBox();
          for (const part of [".sidebar-sections", ".sidebar-list"]) {
            const box = await page.locator(part).boundingBox();
            if (!sidebar || !box) throw new Error("The sidebar isn't shown.");
            expect(Math.abs(box.y + box.height - sidebar.y - sidebar.height)).toBeLessThan(1);
          }
          await close();
        }
      });

      it("names a section beside its icon, as soon as the pointer or the focus is on it", async () => {
        const { page, close } = await isolated("/components/button/");
        const name = page.locator("#sidebar [role='tooltip']", { hasText: "Changelog" });
        expect(await name.isVisible()).toBe(false);
        await side(page, "Changelog").hover();
        expect(await name.isVisible()).toBe(true);
        const [icon, label] = [
          await side(page, "Changelog").boundingBox(),
          await name.boundingBox(),
        ];
        if (!icon || !label) throw new Error("The name isn't shown.");
        expect(label.x).toBeGreaterThanOrEqual(icon.x + icon.width);
        await close();
      });

      it("shows the sections' names when asked, from the first paint, and beside the same list", async () => {
        const { page, errors, close } = await isolated("/components/button/");
        const view = page.getByRole("button", { name: "View", exact: true });
        const labels = page.getByRole("checkbox", { name: "Section labels" });
        const names = page.locator(".sidebar-labels");
        const width = async (selector: string) =>
          Math.round((await page.locator(selector).boundingBox())?.width ?? 0);
        const before = { sidebar: await width("#sidebar"), list: await width(".sidebar-list") };
        expect(before.sidebar).toBe(240);
        expect(await names.isVisible()).toBe(false);

        await view.click();
        await labels.click();
        await expect.poll(() => names.isVisible()).toBe(true);
        expect(await page.locator(".sidebar-icons").isVisible()).toBe(false);
        expect(await width("#sidebar")).toBe(before.sidebar + 96);
        expect(await width(".sidebar-list")).toBe(before.list);
        await page.keyboard.press("Escape");
        const splitter = page.getByRole("separator", { name: "Resize sidebar" });
        await expect.poll(() => splitter.getAttribute("aria-valuenow")).toBe("336");
        await splitter.focus();
        await page.keyboard.press("ArrowRight");
        await expect.poll(() => width("#sidebar")).toBe(344);

        // Without its script the page has them too, so nothing moves as it loads.
        await page.route("**/*.js", (route) => route.abort());
        await page.reload();
        expect(await names.isVisible()).toBe(true);
        expect(await width("#sidebar")).toBe(344);
        await page.unroute("**/*.js");
        await page.reload();
        await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");

        // A narrower window has room for the icons only.
        await page.setViewportSize({ width: 1087, height: 800 });
        expect(await names.isVisible()).toBe(false);
        await view.click();
        expect(await labels.isDisabled()).toBe(true);
        await page.keyboard.press("Escape");
        await page.setViewportSize({ width: 1440, height: 900 });
        await view.click();
        await labels.click();
        await expect.poll(() => names.isVisible()).toBe(false);
        expect(await width("#sidebar")).toBe(248);
        expect(errors.filter((error) => !/Failed to load|ERR_FAILED/.test(error))).toEqual([]);
        await close();
      });

      it("keeps 480 px for the canvas at every docked width, with the panels as wide as they go", async () => {
        const { page, close } = await isolated("/components/button/");
        for (const labels of ["hidden", "shown"]) {
          await page.evaluate((labels) => {
            localStorage.setItem("uiuxengine.section-labels", labels);
            localStorage.setItem(
              "uiuxengine.layout",
              JSON.stringify({
                version: 3,
                panels: { sidebar: true, inspector: true, bottom: true },
                sizes: { sidebar: 2000, inspector: 2000, bottom: null },
              }),
            );
          }, labels);
          await page.reload();
          for (const width of [960, 1000, 1087, 1088, 1280, 1440, 1920]) {
            await page.setViewportSize({ width, height: 800 });
            const canvas = await page.locator(".canvas").boundingBox();
            expect(Math.round(canvas?.width ?? 0), `${width}, ${labels}`).toBeGreaterThanOrEqual(
              480,
            );
            expect(
              await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
            ).toBe(0);
          }
        }
        await close();
      });

      // By selector: Firefox crashes in axe after `getByLabel` has read an input's `labels` and the
      // document has changed.
      const field = (page: Page) => page.locator("#sidebar input[type='search']");
      const results = (page: Page) => page.getByRole("listbox", { name: "Results" });

      it("searches from the keyboard, and steps through the results in the preview tab", async () => {
        const { page, errors, close } = await isolated("/components/button/");
        await tab(page, "Button").dblclick();
        await page.getByRole("button", { name: "Sidebar", exact: true }).click();
        await expect.poll(() => page.locator("#sidebar").isVisible()).toBe(false);
        // The shortcut opens a closed sidebar.
        await page.keyboard.press("Control+k");
        expect(await field(page).getAttribute("aria-label")).toBe("Search the site");
        await expect
          .poll(() => field(page).evaluate((element) => element === document.activeElement))
          .toBe(true);
        await page.keyboard.type("dialog");
        const options = results(page).getByRole("option");
        await expect.poll(() => options.first().textContent()).toContain("Dialog");
        expect(await side(page, "Components").isVisible()).toBe(true);
        expect(await page.locator("#sidebar [data-section]").count()).toBe(0);
        expect(await axeViolations(page)).toEqual([]);

        await page.keyboard.press("Enter");
        await expectTabs(page, ["Button", "*Dialog~"]);
        expect(await field(page).evaluate((element) => element === document.activeElement)).toBe(
          true,
        );
        await field(page).fill("color.bg.canvas");
        await expect.poll(() => options.count()).toBe(1);
        await page.keyboard.press("Enter");
        await expectTabs(page, ["Button", "*Tokens~"]);
        await expect.poll(() => new URL(page.url()).hash).toBe("#color.bg.canvas");
        expect(await field(page).inputValue()).toBe("color.bg.canvas");

        await field(page).fill("nothing has this name");
        await expect
          .poll(() => page.locator("#sidebar").getByText("No results").isVisible())
          .toBe(true);
        await page.keyboard.press("Escape");
        await expect.poll(() => side(page, "Density").isVisible()).toBe(true);
        expect(errors).toEqual([]);
        await close();
      });

      it("searches with the pointer, and says so when it can't", async () => {
        let blocked = true;
        const { page, close } = await isolated("/components/button/", {
          setup: (page) =>
            page.route("**/search.json", (route) => (blocked ? route.abort() : route.continue())),
        });
        await field(page).fill("s");
        await expect
          .poll(() => page.locator("#sidebar").getByText("couldn't load").isVisible())
          .toBe(true);
        blocked = false;
        await field(page).fill("select");
        await results(page).getByRole("option").first().click();
        await expectTabs(page, ["*Select~"]);
        await results(page).getByRole("option").first().dblclick();
        await expectTabs(page, ["*Select"]);
        await page.locator("#sidebar").getByRole("button", { name: "Clear" }).click();
        await expect.poll(() => side(page, "Select").isVisible()).toBe(true);
        await close();
      });

      it("opens a page that isn't open in a kept tab, from the button after the tabs", async () => {
        const { page, errors, close } = await isolated("/components/button/");
        await mark(page);
        const add = page.getByRole("button", { name: "Open a page" });
        const find = page.locator(".page-tabs input[type='search']");
        await add.click();
        const pages = page.getByRole("listbox", { name: "Pages" }).getByRole("option");
        await expect.poll(() => pages.count()).toBeGreaterThan(50);
        const names = () => pages.allTextContents();
        expect((await names()).some((name) => name.startsWith("Button"))).toBe(false);
        expect(await axeViolations(page)).toEqual([]);
        await page.keyboard.type("checkb");
        await expect.poll(() => pages.count()).toBe(1);
        await page.keyboard.press("Enter");
        await expectTabs(page, ["Button~", "*Checkbox"]);
        expect(await title(page)).toBe("Checkbox");
        expect(await page.getByRole("dialog", { name: "Open a page" }).count()).toBe(0);

        // It starts again each time, and goes after the tab that is shown.
        await tab(page, "Button").click();
        await expectTabs(page, ["*Button~", "Checkbox"]);
        await add.click();
        await expect.poll(() => find.inputValue()).toBe("");
        await find.fill("theming");
        await pages.first().click();
        await expectTabs(page, ["Button~", "*Theming and density", "Checkbox"]);
        expect(await isMarked(page)).toBe(true);

        await add.click();
        await page.keyboard.press("Escape");
        await expect.poll(() => page.getByRole("dialog", { name: "Open a page" }).count()).toBe(0);
        expect(await add.evaluate((element) => element === document.activeElement)).toBe(true);
        expect(errors).toEqual([]);
        await close();
      });

      it("leaves a page it can't load to the browser", async () => {
        const { page, close } = await isolated("/components/button/", {
          setup: (page) =>
            page.route("**/components/menu/", (route) =>
              route.request().resourceType() === "document" ? route.continue() : route.abort(),
            ),
        });
        await mark(page);
        await side(page, "Menu").click();
        await page.waitForURL("**/components/menu/");
        await expect.poll(() => title(page)).toBe("Menu");
        await expect.poll(() => isMarked(page)).toBe(false);
        await close();
      });

      it("shows one page at a time in one column, loaded by the browser", async () => {
        const { page, errors, close } = await isolated("/components/button/", {
          options: { viewport: { width: 375, height: 700 } },
        });
        await mark(page);
        expect(await strip(page).count()).toBe(0);
        await page.getByRole("button", { name: "Menu", exact: true }).click();
        // Touch has no hover, so the sections have their names.
        expect(await page.locator(".sidebar-labels").isVisible()).toBe(true);
        await field(page).fill("select");
        await page.getByRole("listbox", { name: "Results" }).getByRole("option").first().click();
        await page.waitForURL("**/components/select/");
        await expect.poll(() => title(page)).toBe("Select");
        expect(await isMarked(page)).toBe(false);
        expect(await page.locator("#sidebar").isVisible()).toBe(false);
        expect(errors).toEqual([]);
        await close();
      });
    });

    it("shows a Pro item's image for the color mode, without errors or accessibility violations", async () => {
      const pro = await serveSite(withPro, { session: { signedIn: false } });
      for (const [mode, other] of [
        ["light", "dark"],
        ["dark", "light"],
      ] as const) {
        const own = await browser.newContext({ colorScheme: mode });
        const page = await own.newPage();
        await page.addInitScript(reportViolations);
        const errors: string[] = [];
        page.on("console", (message) => {
          if (message.type() === "error") errors.push(message.text());
        });
        page.on("pageerror", (error) => errors.push(error.message));
        await page.goto(`${pro.origin}/blocks/`);
        await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
        expect(await page.locator(`.pro-image-${mode}`).isVisible()).toBe(true);
        expect(await page.locator(`.pro-image-${other}`).isVisible()).toBe(false);
        expect(await axeViolations(page), mode).toEqual([]);
        await page.goto(`${pro.origin}/pro/`);
        expect(await axeViolations(page), `/pro/ in ${mode}`).toEqual([]);
        expect(errors).toEqual([]);
        await own.close();
      }
      await pro.close();
    });

    describe("a Pro item's page", () => {
      let pro: Awaited<ReturnType<typeof serveSite>> | undefined;
      beforeAll(async () => {
        pro = await serveSite(withPro, { session: { signedIn: false } });
      });
      afterAll(() => pro?.close());

      async function visit(
        source?: Parameters<Page["route"]>[1],
        options: Parameters<Browser["newContext"]>[0] = {},
      ) {
        const own = await browser.newContext({
          colorScheme: "light",
          viewport: { width: 1440, height: 900 },
          ...options,
        });
        const page = await own.newPage();
        await page.addInitScript(reportViolations);
        const errors: string[] = [];
        page.on("console", (message) => {
          const ofSource = message.location().url.includes("/api/source/");
          if (message.type() === "error" && !ofSource) errors.push(message.text());
        });
        page.on("pageerror", (error) => errors.push(error.message));
        let asked = 0;
        await page.route("**/api/source/**", (route, request) => {
          asked += 1;
          return source ? source(route, request) : route.abort();
        });
        await page.goto(`${pro?.origin}/blocks/test-panel/`);
        const code = page.getByRole("tab", { name: "Source", exact: true });
        const panel = page.getByRole("tabpanel", { name: "Source", exact: true });
        return { page, code, panel, errors, asked: () => asked, close: () => own.close() };
      }

      /** What a page is made of, for comparing a free block's with a Pro one's. */
      async function shape(page: Page) {
        return page.evaluate(() => {
          const shown = (element: Element) => element.getClientRects().length > 0;
          const main = document.querySelector("[data-page]");
          const place = (selector: string) => {
            const element = main?.querySelector(selector);
            if (!element || !shown(element)) return null;
            const { left, width } = element.getBoundingClientRect();
            return { left: Math.round(left), width: Math.round(width) };
          };
          return {
            regions: Object.fromEntries(
              [".intro", ".stage-bar", ".stage-box", ".narrow-tabs", ".inspector", ".bottom-panel"]
                .concat(".reference")
                .map((selector) => [selector, place(selector)]),
            ),
            toolbar: [...(main?.querySelectorAll(".stage-bar button:not([role=option])") ?? [])]
              .map((element) => element.getAttribute("aria-label") ?? element.textContent)
              // A block has it only when it has curated starting points.
              .filter((label) => label !== "Start from"),
            tabs: [...(main?.querySelectorAll('[role="tab"]') ?? [])]
              .filter(shown)
              .map((element) => element.textContent),
            groups: [...(main?.querySelectorAll(".inspector legend") ?? [])].map(
              (element) => element.textContent,
            ),
          };
        });
      }

      /** The part of the page each Tab lands in, once each, from the page's title on. */
      async function tabOrder(page: Page) {
        await page.locator("main h1").click();
        const order: string[] = [];
        for (let presses = 0; presses < 80; presses++) {
          await page.keyboard.press("Tab");
          const part = await page.evaluate(() => {
            const parts = [
              ".page-actions",
              ".stage-bar",
              ".stage-frame",
              ".stage-resize-width",
              ".stage-resize-height",
              ".narrow-tabs",
              ".bottom-panel",
              ".inspector",
              ".reference",
            ];
            return parts.find((selector) => document.activeElement?.closest(selector)) ?? "";
          });
          if (part && order.at(-1) !== part) order.push(part);
          if (part === ".reference") break;
        }
        return order;
      }

      it.each([
        ["docked", 1440, 900],
        ["small", 600, 900],
      ] as const)(
        "has the same parts as a free block's page when %s",
        async (_t, width, height) => {
          const { page, errors, close } = await visit(undefined, { viewport: { width, height } });
          const hydrated = () =>
            page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
          await hydrated();
          await page.locator(".stage-resize-height").waitFor();
          const pro = await shape(page);
          // WebKit on macOS moves Tab to buttons only with a system setting, so it isn't compared.
          const proOrder = name === "webkit" ? [] : await tabOrder(page);
          await page.goto(`${origin}/blocks/empty-state/`);
          await hydrated();
          await page.locator(".stage-resize-height").waitFor();
          const free = await shape(page);
          const freeOrder = name === "webkit" ? [] : await tabOrder(page);

          expect(pro.regions).toEqual(free.regions);
          expect(pro.toolbar).toEqual(free.toolbar);
          expect(pro.toolbar).toContain("Width");
          // A block without events has no tab for them.
          const withoutEvents = (tabs: (string | null)[]) => tabs.filter((tab) => tab !== "Events");
          expect(withoutEvents(pro.tabs)).toEqual(withoutEvents(free.tabs));
          expect(pro.groups).toEqual(free.groups);
          expect(proOrder).toEqual(freeOrder);
          expect(errors).toEqual([]);
          await close();
        },
      );

      const choose = async (page: Page, label: string, option: string) => {
        await page.getByRole("combobox", { name: label, exact: true }).click();
        await page.getByRole("option", { name: option, exact: true }).click();
      };

      it("previews the block, resized by keyboard and by device, without losing its state", async () => {
        const { page, errors, asked, close } = await visit();
        const inside = page.frameLocator(".preview-frame");
        const modes = inside.locator("output");
        const size = async () => {
          const box = await page.locator(".stage-frame").boundingBox();
          return { width: Math.round(box?.width ?? 0), height: Math.round(box?.height ?? 0) };
        };
        const width = async () => (await size()).width;
        await expect.poll(() => modes.textContent()).toBe("#mode=light&density=standard");
        await inside.getByLabel("Search").fill("kept");
        const full = await width();

        await choose(page, "Stage color mode", "Dark");
        await expect.poll(() => modes.textContent()).toBe("#mode=dark&density=standard");
        await choose(page, "Stage density", "Compact");
        await expect.poll(() => modes.textContent()).toBe("#mode=dark&density=compact");
        await choose(page, "Width", "Phone");
        await expect.poll(width).toBe(375);
        const handle = page.getByRole("separator", { name: "Resize the preview's width" });
        await handle.focus();
        await page.keyboard.press("ArrowRight");
        await expect.poll(width).toBe(384);
        const chosen = page.getByRole("combobox", { name: "Width", exact: true });
        expect(await chosen.textContent()).toContain("384 pixels");
        await choose(page, "Width", "Full width");
        await expect.poll(width).toBe(full);
        const { height } = await size();
        await page.getByRole("separator", { name: "Resize the preview's height" }).focus();
        await page.keyboard.press("ArrowDown");
        await expect.poll(async () => (await size()).height).toBeGreaterThan(height);
        expect(await inside.getByLabel("Search").inputValue()).toBe("kept");

        // Nobody asks for the code before opening its tab.
        expect(asked()).toBe(0);
        // Before axe, which writes to every frame, and Firefox reports what this one doesn't take.
        expect(errors).toEqual([]);
        expect(await axeViolations(page)).toEqual([]);
        await close();
      });

      it("sets the block's props from the inspector, and gives them back to its example", async () => {
        const { page, errors, close } = await visit();
        const inside = page.frameLocator(".preview-frame");
        const address = async () => {
          const query = new URLSearchParams(
            (await inside.locator("output").textContent())?.slice(1),
          );
          return JSON.parse(query.get("props") ?? "null");
        };
        const code = page.getByRole("tabpanel", { name: "React", exact: true });
        await inside.getByLabel("Search").fill("kept");
        expect(await address()).toBe(null);

        await choose(page, "layout", "row");
        await expect.poll(address).toEqual({ layout: "row" });
        await choose(page, "open", "Off");
        await page.getByRole("textbox", { name: "title", exact: true }).fill("Mine & yours");
        await expect.poll(address).toEqual({ layout: "row", open: false, title: "Mine & yours" });
        expect(await code.textContent()).toContain('title="Mine & yours"');
        expect(await inside.getByLabel("Search").inputValue()).toBe("kept");

        await choose(page, "layout", "(as the example)");
        await page.getByRole("textbox", { name: "title", exact: true }).fill("");
        await expect.poll(address).toEqual({ open: false });
        expect(await code.textContent()).toContain('title="A test"');
        await page.getByRole("button", { name: "Reset", exact: true }).click();
        await expect.poll(address).toBe(null);
        await expect.poll(() => inside.getByLabel("Search").inputValue()).toBe("");

        await page.getByRole("tab", { name: "Events" }).click();
        const events = page.getByRole("tabpanel", { name: "Events" });
        expect(await events.textContent()).toContain("The panel was cleared.");
        expect(await events.textContent()).toContain("sends this page nothing");
        expect(errors).toEqual([]);
        await close();
      });

      it("resizes by dragging over the frame", async () => {
        const { page, close } = await visit();
        const box = async () => page.locator(".stage-frame").boundingBox();
        await page.locator(".preview-frame").waitFor();
        await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
        // The handle has its bounds once the stage is measured.
        const handle = page.locator(".stage-resize-width");
        await expect.poll(() => handle.getAttribute("aria-valuemax")).not.toBe("0");
        const before = await box();
        if (!before) throw new Error("The preview has no box.");
        const x = before.x + before.width;
        const y = before.y + 100;
        await page.mouse.move(x - 2, y);
        await page.mouse.down();
        await page.mouse.move(x - 102, y, { steps: 5 });
        await page.mouse.up();
        await expect
          .poll(async () => Math.abs(before.width - 100 - ((await box())?.width ?? 0)))
          .toBeLessThanOrEqual(8);
        await close();
      });

      it("shows a free block's files, from its registry item", async () => {
        const { page, errors, close } = await isolated("/blocks/empty-state/");
        await page.getByRole("tab", { name: "Source", exact: true }).click();
        const panel = page.getByRole("tabpanel", { name: "Source", exact: true });
        const item = JSON.parse(html("/r/empty-state.json"));
        const shown = panel.locator("code");
        await expect.poll(() => shown.textContent()).toBe(item.files[0].content);
        await panel.getByRole("combobox", { name: "File" }).click();
        await page.getByRole("option", { name: "empty-state.tsx" }).click();
        const file = item.files.find(({ path }: { path: string }) => path === "empty-state.tsx");
        await expect.poll(() => shown.textContent()).toBe(file.content);
        expect(await axeViolations(page)).toEqual([]);
        expect(errors).toEqual([]);
        await close();
      });

      it("shows a member each file and version, as text", async () => {
        const files = (version: string) => [
          { path: "test-panel.tsx", content: `export const v = "${version}";\n// <img src=x>` },
          { path: "LICENSE.md", content: "The license of <b>this</b> block." },
        ];
        const { page, code, panel, errors, close } = await visit((route, request) => {
          const version = request.url().includes("/0.1.0.json") ? "0.1.0" : "0.2.0";
          return route.fulfill({
            json: {
              name: "test-panel",
              version,
              versions: ["0.2.0", "0.1.0"],
              files: files(version),
            },
          });
        });
        await code.click();
        const shown = panel.locator("code");
        await expect.poll(() => shown.textContent()).toBe(files("0.2.0")[0]?.content);
        await expect.poll(() => shown.locator(".hljs-keyword").count()).toBeGreaterThan(0);

        await panel.getByRole("combobox", { name: "Version" }).click();
        await page.getByRole("option", { name: "0.1.0" }).click();
        await expect.poll(() => shown.textContent()).toBe(files("0.1.0")[0]?.content);
        await panel.getByRole("combobox", { name: "File" }).click();
        await page.getByRole("option", { name: "LICENSE.md" }).click();
        await expect.poll(() => shown.textContent()).toBe(files("0.1.0")[1]?.content);
        expect(await shown.locator("b, img").count()).toBe(0);
        // Before axe, which writes to the preview's frame.
        expect(errors).toEqual([]);
        expect(await axeViolations(page)).toEqual([]);
        await close();
      });

      const refusal = (reason: string, downloadable: string | null) => ({
        status: 403,
        json: { error: `Said by the service: ${reason}.`, reason, downloadable },
      });
      it.each<[string, Parameters<Page["route"]>[1], string, string[]]>([
        [
          "someone signed out",
          (route) =>
            route.fulfill({ status: 401, json: { error: "Sign in.", reason: "signed-out" } }),
          "Members read and copy this block's code here.",
          ["Get Pro", "Sign in"],
        ],
        [
          "someone without a membership",
          (route) => route.fulfill(refusal("no-membership", null)),
          "Your account has no Pro membership.",
          ["Get Pro"],
        ],
        [
          "a former member with another version",
          (route) => route.fulfill(refusal("not-acquired", "0.1.0")),
          "Said by the service: not-acquired.",
          ["Show version 0.1.0"],
        ],
        [
          "anyone when the service is down",
          (route) => route.fulfill({ status: 503, body: "Unavailable" }),
          "The code couldn't be loaded.",
          ["Try again"],
        ],
      ])("tells %s what to do", async (_case, answer, message, actions) => {
        const { page, code, panel, errors, close } = await visit(answer);
        await code.click();
        await expect.poll(() => panel.getByRole("status").textContent()).toContain(message);
        // One at a time: reading the list at once here crashes Playwright's Firefox 1.65.
        const shown = panel.locator("a, button");
        expect(await shown.count()).toBe(actions.length);
        for (const [index, action] of actions.entries()) {
          expect(await shown.nth(index).textContent()).toBe(action);
        }
        const signIn = panel.getByRole("link", { name: "Sign in" });
        if (actions.includes("Sign in")) {
          expect(await signIn.getAttribute("href")).toBe("/account/?next=/blocks/test-panel/");
        }
        expect(await panel.locator("code").count()).toBe(0);
        // Before axe, which writes to the preview's frame.
        expect(errors).toEqual([]);
        expect(await axeViolations(page)).toEqual([]);
        await close();
      });

      it("shows the image without JavaScript, and fits a screen 320 px wide", async () => {
        const plain = await visit(undefined, { javaScriptEnabled: false });
        expect(await plain.page.locator(".pro-image-light").isVisible()).toBe(true);
        expect(await plain.page.locator(".stage-bar").isVisible()).toBe(false);
        expect(await plain.page.locator("#props ~ .table-scroll table").isVisible()).toBe(true);
        await plain.close();
        const { page, close } = await visit(undefined, { viewport: { width: 320, height: 640 } });
        await page.locator(".preview-frame").waitFor();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
        await close();
      });
    });

    describe("with accounts on", () => {
      const signedIn = { signedIn: true, member: false, size: null, paidThrough: null };
      let accounts: Awaited<ReturnType<typeof serveSite>> | undefined;

      beforeAll(async () => {
        accounts = await serveSite(withAccounts, { session: signedIn });
      });
      afterAll(() => accounts?.close());

      /** Opens a page. A browser logs a failed request for the session itself, which isn't an error of the page. */
      async function visit(
        answer?: Parameters<Page["route"]>[1],
        options: Parameters<Browser["newContext"]>[0] = {},
      ) {
        const own = await browser.newContext(options);
        const page = await own.newPage();
        await page.addInitScript(reportViolations);
        const errors: string[] = [];
        page.on("console", (message) => {
          const ofSession = message.location().url.endsWith("/api/session");
          if (message.type() === "error" && !ofSession) errors.push(message.text());
        });
        page.on("pageerror", (error) => errors.push(error.message));
        if (answer) await page.route("**/api/session", answer);
        const asked = page.waitForRequest("**/api/session").catch(() => undefined);
        await page.goto(`${accounts?.origin}/docs/`);
        const link = page.getByRole("banner").locator('a[href="/account/"]');
        return { page, link, asked, errors, close: () => own.close() };
      }

      it("says Account to someone signed in, with the padding of a button either way", async () => {
        let answer = () => {};
        const held = new Promise<void>((resolve) => {
          answer = resolve;
        });
        const { page, link, errors, close } = await visit(async (route) => {
          await held;
          await route.continue();
        });
        /** What is free between the link's edges and its icon and label. */
        const sides = () =>
          link.evaluate((element) => {
            const box = element.getBoundingClientRect();
            const parts = [...element.children].map((part) => part.getBoundingClientRect());
            return [(parts[0]?.left ?? 0) - box.left, box.right - (parts.at(-1)?.right ?? 0)];
          });
        // A side with an icon has 5 px and one with a label 6 (ADR 0041).
        const near = async () => {
          const [start = 0, end = 0] = await sides();
          expect(start).toBeCloseTo(5, 0);
          expect(end).toBeCloseTo(6, 0);
        };
        expect(await link.textContent()).toBe("Sign in");
        await near();
        answer();
        await expect.poll(() => link.textContent()).toBe("Account");
        await near();
        expect(await axeViolations(page)).toEqual([]);
        expect(errors).toEqual([]);
        await close();
      });

      it.each<[string, Parameters<Page["route"]>[1]]>([
        ["the visitor is signed out", (route) => route.fulfill({ json: { signedIn: false } })],
        ["the service is down", (route) => route.fulfill({ status: 503, body: "Unavailable" })],
        ["nothing answers", (route) => route.abort()],
        [
          "a page answers instead",
          (route) => route.fulfill({ contentType: "text/html", body: "<p>Not found</p>" }),
        ],
      ])("says Sign in when %s", async (_case, answer) => {
        const { page, link, asked, errors, close } = await visit(answer);
        await asked;
        await page.waitForFunction(() => document.documentElement.dataset.hydrated === "true");
        await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)));
        expect(await link.textContent()).toBe("Sign in");
        expect(errors).toEqual([]);
        await close();
      });

      it("works without JavaScript, and fits a screen 320 px wide", async () => {
        const { page, link, close } = await visit(undefined, {
          javaScriptEnabled: false,
          viewport: { width: 320, height: 640 },
        });
        expect(await link.textContent()).toBe("Sign in");
        expect(await link.isVisible()).toBe(true);
        const box = await link.boundingBox();
        expect((box?.x ?? 0) + (box?.width ?? 999)).toBeLessThanOrEqual(320);
        await link.click();
        expect(new URL(page.url()).pathname).toBe("/account/");
        await close();
      });
    });

    it("answers unknown addresses with the 404 page, which links to the site from any depth", async () => {
      // Its base is the production origin, which the policy allows only when served from there.
      const own = await browser.newContext({ bypassCSP: true });
      const page = await own.newPage();
      await page.route(`${SITE_URL}/**`, (route) => route.abort());
      const response = await page.goto(`${origin}/no/such/page/`, {
        waitUntil: "domcontentloaded",
      });
      expect(response?.status()).toBe(404);
      expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe("Page not found");
      expect(await page.locator("base").getAttribute("href")).toBe(`${SITE_URL}/`);
      expect(
        await page
          .getByRole("link", { name: "Docs", exact: true })
          .first()
          .evaluate((link) => (link as HTMLAnchorElement).href),
      ).toBe(`${SITE_URL}/docs/`);
      await own.close();
    }, 30_000);
  },
);
