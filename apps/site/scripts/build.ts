/**
 * Builds uiuxengine.com into `apps/site/dist` (ADR 0021): every page as static HTML with its
 * islands prerendered, the client bundle that hydrates them, the registry snapshots at `/r/`, what
 * the search finds in `search.json`, and `llms.txt`, the sitemap, `robots.txt`, `404.html`, and `_headers` for Cloudflare (ADR 0054).
 *
 *   pnpm site:build              from the latest release's registry snapshot
 *   pnpm site:build --preview    from registry/generated, before a release; never deployed
 *
 * With `SITE_ACCOUNTS=on`, the top bar links to accounts (ADR 0056). With `SITE_CATALOGUE=<folder>`,
 * the site lists the Pro items of that catalogue, with their live previews and the prices (ADR 0059).
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  AGENT_INDEX_VERSION,
  type AgentIndex,
  addCommand,
  contractDefinition,
  readItem,
  readRegistryAgents,
  readRegistryIndex,
} from "@uiuxengine/cli";
import { ENGINE_VERSION } from "@uiuxengine/components";
import type { PropDef } from "@uiuxengine/core";
import { build } from "vite";
import { PRO_REGISTRY_URL, SITE_ACCOUNTS, SITE_CATALOGUE, SITE_URL } from "../src/config.ts";
import type { Assets, RenderedPage } from "../src/render.tsx";
import type { ProItem, SiteData } from "../src/site.ts";
import { imageFile, readCatalogue } from "./catalogue.ts";
import { siteHeaders } from "./headers.ts";

export const siteRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(siteRoot, "../..");
export const defaultDist = join(siteRoot, "dist");
export const releasesFolder = join(repoRoot, "registry/releases");
/** The published JSON Schemas, one folder per item format, served at `/schema/`. */
export const schemaFolder = join(repoRoot, "registry/schema");

/** What a registry snapshot holds, and what `/r/` serves in a preview. */
export const SNAPSHOT_FILE = /^(registry|agents|hashes|[a-z0-9-]+)\.json$|^llms\.txt$/;

const compare = (a: string, b: string) => {
  const [x, y] = [a, b].map((version) => version.split(".").map(Number));
  for (let index = 0; index < 3; index++) {
    const difference = (x?.[index] ?? 0) - (y?.[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
};

/** Released versions with a snapshot, oldest first. */
export function releasedVersions(): string[] {
  if (!existsSync(releasesFolder)) return [];
  return readdirSync(releasesFolder)
    .filter((name) => /^\d+\.\d+\.\d+$/.test(name))
    .sort(compare);
}

const readJson = <T>(path: string) => JSON.parse(readFileSync(path, "utf8")) as T;

/** The registry, checked as the CLI checks it, so a format it doesn't read fails the build. */
async function readRegistry(folder: string): Promise<SiteData["registry"]> {
  const index = await readRegistryIndex(repoRoot, folder);
  const items = await Promise.all(
    index.items.map(({ name }) => readItem(join(folder, `${name}.json`))),
  );
  const agents = await readRegistryAgents(repoRoot, folder);
  if (!agents) throw new Error(`${folder} has no agents.json this CLI reads.`);
  return { index, items, agents };
}

/** The schema folders, such as `v3` and `tokens-v3`, each with its JSON Schemas. */
export function schemaFiles(folder = schemaFolder): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((name) => /^(tokens-)?v\d+$/.test(name))
    .flatMap((version) =>
      readdirSync(join(folder, version))
        .filter((file) => file.endsWith(".json"))
        .map((file) => `${version}/${file}`),
    )
    .sort();
}

function readContent(): Record<string, string> {
  const content: Record<string, string> = {
    changelog: readFileSync(join(repoRoot, "CHANGELOG.md"), "utf8"),
    pro: readFileSync(join(siteRoot, "content/pro.md"), "utf8"),
  };
  for (const folder of ["docs", "legal"]) {
    for (const file of readdirSync(join(siteRoot, "content", folder))) {
      if (file.endsWith(".md")) {
        content[`${folder}/${file.slice(0, -3)}`] = readFileSync(
          join(siteRoot, "content", folder, file),
          "utf8",
        );
      }
    }
  }
  return content;
}

const code = (text: string) => `\`${text}\``;

/** A prop as agents read it: its name, its values or type, and whether it's required. */
function propText([name, prop]: [string, PropDef]): string {
  const type = prop.kind === "enum" ? prop.values.map(code).join(" or ") : prop.kind;
  return `${code(name)} (${type}${prop.required ? ", required" : ""})`;
}

/**
 * The Pro items, for agents: what each is, how to use it, and the commands a member installs it
 * with. Its contract is public, and its design and source aren't.
 */
function proLlms(items: readonly ProItem[]): string {
  if (items.length === 0) return "";
  const entries = items.map(
    ({ name, title, description, engineRange, contract }) => `### ${title} (\`${name}\`)

${description}

${[
  ...(contract.guidelines ?? []),
  `Props: ${Object.entries(contract.props).map(propText).join(", ")}`,
  ...(contract.slots ? [`Slots: ${Object.keys(contract.slots).map(code).join(", ")}`] : []),
]
  .map((line) => `- ${line}`)
  .join("\n")}

- Page: ${SITE_URL}/blocks/${name}/
- Engine: \`${engineRange}\`
- Install: \`npx @uiuxengine/cli add ${name} --registry ${PRO_REGISTRY_URL}\``,
  );
  return `
## Pro blocks

Installing one needs a Pro membership (${SITE_URL}/pro/). A person signs in once, with \`npx @uiuxengine/cli login ${PRO_REGISTRY_URL}\`. Once installed, a block's schema is in the project's manifest, as any block's.

${entries.join("\n\n")}
`;
}

/** The Pro items as agents read definitions, beside the registry they aren't in (ADR 0059). */
function proIndex(pro: readonly ProItem[]): AgentIndex {
  return {
    agentIndexVersion: AGENT_INDEX_VERSION,
    engineVersion: ENGINE_VERSION,
    definitions: pro.map(({ name, contract, example }) =>
      contractDefinition(contract, {
        source: "registry",
        example,
        install: addCommand(name, PRO_REGISTRY_URL),
        access: "pro",
      }),
    ),
  };
}

/** The registry's `llms.txt`, followed by the site's guides, so agents find both in one file. */
function llmsTxt(
  registryLlms: string,
  pages: readonly RenderedPage[],
  titles: Map<string, string>,
  pro: readonly ProItem[],
): string {
  const guides = pages
    .filter(({ path }) => path.startsWith("/docs/"))
    .map(({ path }) => `- [${titles.get(path)}](${SITE_URL}${path})`);
  return `${registryLlms.trimEnd()}
${proLlms(pro)}
## Docs

${guides.join("\n")}

## Registry

- [Index](${SITE_URL}/r/registry.json): every block, without file contents
- [Agent index](${SITE_URL}/r/agents.json): every definition's JSON Schema and example spec
- Snapshots of each release: ${SITE_URL}/r/v/<version>/
- [Registry format](${SITE_URL}/docs/registry/), with the JSON Schemas at ${SITE_URL}/schema/v<itemFormat>/
- Token override files: ${SITE_URL}/schema/tokens-v<tokenOverridesVersion>/token-overrides.json
`;
}

function sitemap(pages: readonly RenderedPage[]): string {
  const urls = pages
    .filter(({ hidden }) => !hidden)
    .map(({ path }) => `  <url><loc>${SITE_URL}${path}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
}

/** Where to report a vulnerability (RFC 9116). It has to expire within a year of this build. */
function securityTxt(now: Date): string {
  const expires = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 11, 1));
  return `Contact: https://github.com/uiuxassets/uiuxengine/security/advisories/new
Contact: mailto:hello@uiuxengine.com
Expires: ${expires.toISOString().replace(".000", "")}
Preferred-Languages: en
Canonical: ${SITE_URL}/.well-known/security.txt
Policy: https://github.com/uiuxassets/uiuxengine/blob/main/SECURITY.md
`;
}

export interface BuiltSite {
  pages: RenderedPage[];
  /** The folder `/r/` was copied from: the latest snapshot, or `registry/generated`. */
  registry: string;
}

export async function buildSite(options: {
  preview: boolean;
  outDir?: string;
  /** Links to accounts from the top bar. `SITE_ACCOUNTS=on` by default. */
  accounts?: boolean;
  /** A catalogue of Pro items to list. `SITE_CATALOGUE` by default. */
  catalogue?: string | undefined;
}): Promise<BuiltSite> {
  const dist = options.outDir ?? defaultDist;
  const released = releasedVersions();
  const latest = released.at(-1);
  if (!options.preview) {
    if (!latest) throw new Error("Nothing is released yet. Build a preview with --preview.");
    if (latest !== ENGINE_VERSION) {
      throw new Error(`The packages are ${ENGINE_VERSION}, but the latest release is ${latest}.`);
    }
  }
  const registryFolder =
    options.preview || !latest
      ? join(repoRoot, "registry/generated")
      : join(releasesFolder, latest);
  const registry = await readRegistry(registryFolder);
  const named = "catalogue" in options ? options.catalogue : SITE_CATALOGUE;
  // pnpm runs this in `apps/site`, and names the folder it was called from.
  const catalogue = named && resolve(process.env.INIT_CWD ?? process.cwd(), named);
  const blocks = registry.items.map(({ name }) => name);
  const pro = catalogue ? readCatalogue(catalogue, blocks) : undefined;
  const data: SiteData = {
    version: ENGINE_VERSION,
    released,
    registry,
    content: readContent(),
    preview: options.preview,
    accounts: options.accounts ?? SITE_ACCOUNTS,
    pro: pro?.items ?? [],
    offer: pro?.offer,
  };

  const configFile = join(siteRoot, "vite.config.ts");
  rmSync(dist, { recursive: true, force: true });
  await build({
    configFile,
    root: siteRoot,
    logLevel: "warn",
    build: {
      outDir: dist,
      manifest: true,
      rollupOptions: { input: join(siteRoot, "src/client.tsx") },
    },
  });
  const manifest = readJson<Record<string, { file: string; css?: string[] }>>(
    join(dist, ".vite/manifest.json"),
  );
  const entry = manifest["src/client.tsx"];
  if (!entry) throw new Error("The client build has no entry for src/client.tsx.");
  const assets: Assets = {
    scripts: [`/${entry.file}`],
    styles: (entry.css ?? []).map((file) => `/${file}`),
  };
  rmSync(join(dist, ".vite"), { recursive: true });

  const server = join(siteRoot, "node_modules/.site-server");
  await build({
    configFile,
    root: siteRoot,
    logLevel: "warn",
    build: { ssr: join(siteRoot, "src/render.tsx"), outDir: server, emptyOutDir: true },
  });
  const { renderSite, sitePages, siteSearch, fileOf } = (await import(
    pathToFileURL(join(server, "render.js")).href
  )) as typeof import("../src/render.tsx");

  const pages = renderSite(data, assets);
  const invalid = pages.filter((page) => page.html.includes('class="issues"'));
  if (invalid.length > 0) {
    throw new Error(
      `A page's example spec doesn't validate, so it shows its issues instead: ${invalid.map((page) => page.path).join(", ")}.`,
    );
  }
  for (const page of pages) {
    const file = join(dist, fileOf(page.path));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, page.html);
  }
  writeFileSync(join(dist, "search.json"), JSON.stringify(siteSearch(data)));
  const titles = new Map(sitePages(data).map((page) => [page.path, page.title]));

  const r = join(dist, "r");
  mkdirSync(r, { recursive: true });
  for (const file of readdirSync(registryFolder)) {
    if (SNAPSHOT_FILE.test(file)) cpSync(join(registryFolder, file), join(r, file));
  }
  for (const version of released) {
    cpSync(join(releasesFolder, version), join(r, "v", version), { recursive: true });
  }
  for (const file of schemaFiles()) {
    mkdirSync(dirname(join(dist, "schema", file)), { recursive: true });
    cpSync(join(schemaFolder, file), join(dist, "schema", file));
  }

  for (const { name } of data.pro) {
    for (const mode of ["light", "dark"] as const) {
      const file = imageFile(name, mode);
      cpSync(join(catalogue ?? "", file), join(dist, "images/pro", file));
    }
  }

  if (data.pro.length > 0) {
    writeFileSync(join(r, "catalogue.json"), `${JSON.stringify(proIndex(data.pro), null, 2)}\n`);
  }

  const registryLlms = readFileSync(join(registryFolder, "llms.txt"), "utf8");
  writeFileSync(join(dist, "llms.txt"), llmsTxt(registryLlms, pages, titles, data.pro));
  writeFileSync(join(dist, "sitemap.xml"), sitemap(pages));
  writeFileSync(
    join(dist, "robots.txt"),
    `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`,
  );
  mkdirSync(join(dist, ".well-known"));
  writeFileSync(join(dist, ".well-known/security.txt"), securityTxt(new Date()));
  const hashedFiles = readdirSync(join(dist, "assets")).map((file) => `/assets/${file}`);
  writeFileSync(
    join(dist, "_headers"),
    siteHeaders(pages, hashedFiles.sort(), pro?.offer.previews),
  );
  return { pages, registry: registryFolder };
}

if (import.meta.main) {
  const preview = process.argv.includes("--preview");
  const { pages, registry } = await buildSite({ preview });
  console.log(
    `Built ${pages.length} pages into apps/site/dist${preview ? " as a preview" : ""}, with the registry of ${relative(repoRoot, registry)}.`,
  );
}
