import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { EngineManifest } from "@uiuxengine/core";

/** Format of Figma bundles. Goes up when a reader of the previous format would misread one. */
export const FIGMA_BUNDLE_VERSION = 1;

/** Library keys of UI/UX Icons components in a Figma file, as the plugin captures them. */
export interface IconKeys {
  source: string;
  capturedAt: string;
  icons: Record<string, { set: string; variants: Record<string, string> }>;
}

/**
 * Everything the Figma plugin needs to sync a project, in one file it imports without network
 * access: the manifest, the SVG of every icon it references for fallback components, and
 * optionally the icon library's keys.
 */
export interface FigmaBundle {
  figmaBundleVersion: typeof FIGMA_BUNDLE_VERSION;
  manifest: EngineManifest;
  /** By `<id>/<style>/<weight>`. */
  svgs: Record<string, string>;
  iconKeys?: IconKeys;
}

const ICON_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ICON_STYLE = /^(line|duotone|solid)$/;
const ICON_WEIGHT = /^(light|regular|bold)$/;

/** The SVG of a UI/UX Icons icon, or undefined when the library has no such icon. */
export async function iconSvg(id: string, style: string, weight: string) {
  if (!ICON_ID.test(id) || !ICON_STYLE.test(style) || !ICON_WEIGHT.test(weight)) return undefined;
  const file = fileURLToPath(
    import.meta.resolve(`@uiuxicons/core/svg/${style}-${weight}/${id}.svg`),
  );
  return readFile(file, "utf8").catch(() => undefined);
}

/** Builds the bundle of a manifest. Throws when an icon it references doesn't exist. */
export async function figmaBundle(manifest: EngineManifest, iconKeys?: IconKeys) {
  const { style, weight } = manifest.icons.defaults;
  const svgs: Record<string, string> = {};
  const missing: string[] = [];
  for (const id of manifest.icons.referenced) {
    const svg = await iconSvg(id, style, weight);
    if (svg) svgs[`${id}/${style}/${weight}`] = svg;
    else missing.push(id);
  }
  if (missing.length > 0) {
    throw new Error(`UI/UX Icons has no ${style} ${weight} icon for: ${missing.join(", ")}.`);
  }
  const bundle: FigmaBundle = {
    figmaBundleVersion: FIGMA_BUNDLE_VERSION,
    manifest,
    svgs,
    ...(iconKeys ? { iconKeys } : {}),
  };
  return bundle;
}

/** Figma plugin UIs run in an iframe with a null origin. */
const PLUGIN_ORIGIN = "null";
/** The full UI/UX Icons library is about 0.5 MB of keys. */
const MAX_ICON_KEYS_BYTES = 2_000_000;
const ICON_PATH =
  /^\/icons\/(line|duotone|solid)-(light|regular|bold)\/([a-z0-9]+(?:-[a-z0-9]+)*)\.svg$/;

export interface Reply {
  status: number;
  type: string;
  body: string;
}

/**
 * Where a project keeps the secret path of its Figma server: under `node_modules`, which no
 * project commits, so the URL pasted into the plugin keeps working across restarts.
 */
export const SERVER_SECRET_FILE = "node_modules/.cache/uiuxengine/figma-server-secret";
const SECRET_PATTERN = /^[0-9a-f]{32}$/;

/** The project's Figma server secret, created on first use. */
export function serverSecret(root: string): string {
  const file = join(root, SERVER_SECRET_FILE);
  const saved = existsSync(file) ? readFileSync(file, "utf8").trim() : "";
  if (SECRET_PATTERN.test(saved)) return saved;
  const secret = randomBytes(16).toString("hex");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${secret}\n`, { mode: 0o600 });
  return secret;
}

export interface FigmaServerOptions {
  /** 0 picks a free port. */
  port: number;
  /**
   * The first path segment of every URL the server answers. Web pages can send the same Origin
   * as the plugin, from a sandboxed iframe, but can't guess this.
   */
  secret: string;
  /** The manifest to serve, read again for every request so edits show up on the next check. */
  manifest: () => Promise<EngineManifest | string>;
  /** Where icon keys are read from and the plugin's captured keys saved. */
  iconKeys?: string;
  /** Answers paths the server doesn't know, such as the repo's self-test fixtures. */
  extra?: (path: string, request: IncomingMessage) => Promise<Reply | undefined>;
  isIconKeys?: (value: unknown) => boolean;
}

function send(response: ServerResponse, { status, type, body }: Reply) {
  response.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": PLUGIN_ORIGIN,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  });
  response.end(body);
}

const text = (status: number, body: string): Reply => ({ status, type: "text/plain", body });

async function readBody(request: IncomingMessage, limit: number): Promise<string | undefined> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > limit) return undefined;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const looksLikeIconKeys = (value: unknown): boolean =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as IconKeys).source === "string" &&
  typeof (value as IconKeys).icons === "object";

/**
 * Serves a project's manifest, icon keys and fallback icon SVGs to the Figma plugin on
 * localhost. Requests must name this server as their host, come from the plugin or a local tool,
 * and start with the secret: browsers send an Origin header with requests from web pages, a page
 * that reaches the server through its own domain name sends its own Host, and a sandboxed iframe
 * that sends the plugin's null Origin doesn't know the secret.
 */
export function serveFigma(options: FigmaServerOptions): Promise<Server> {
  if (!SECRET_PATTERN.test(options.secret)) throw new Error("The secret must be 32 hex digits.");
  let hosts = new Set<string>();
  const isIconKeys = options.isIconKeys ?? looksLikeIconKeys;
  const handle = async (request: IncomingMessage): Promise<Reply> => {
    const { host, origin } = request.headers;
    if (!host || !hosts.has(host) || (origin !== undefined && origin !== PLUGIN_ORIGIN)) {
      return text(403, "Only the Figma plugin may use this server");
    }
    const url = new URL(request.url ?? "/", `http://${host}`).pathname;
    const prefix = `/${options.secret}/`;
    if (!url.startsWith(prefix)) return text(404, "Not found");
    if (request.method === "OPTIONS") return text(204, "");
    const path = url.slice(prefix.length - 1);
    if (request.method === "GET" && path === "/manifest.json") {
      const manifest = await options.manifest();
      const body = typeof manifest === "string" ? manifest : JSON.stringify(manifest);
      return { status: 200, type: "application/json", body };
    }
    if (path === "/icon-keys.json") {
      const file = options.iconKeys;
      if (request.method === "POST") {
        if (!file) return text(404, "Start the server with --icon-keys <file> to save keys");
        const body = await readBody(request, MAX_ICON_KEYS_BYTES);
        if (body === undefined) return text(413, "Icon keys too large");
        let keys: unknown;
        try {
          keys = JSON.parse(body);
        } catch {
          keys = undefined;
        }
        if (!isIconKeys(keys)) return text(400, "Expected icon keys");
        await writeFile(file, `${JSON.stringify(keys, null, 2)}\n`);
        return text(204, "");
      }
      const keys = file ? await readFile(file, "utf8").catch(() => undefined) : undefined;
      return {
        status: 200,
        type: "application/json",
        body: keys ?? '{"source":"","capturedAt":"","icons":{}}',
      };
    }
    const icon = request.method === "GET" ? ICON_PATH.exec(path) : null;
    if (icon) {
      const [, style = "", weight = "", id = ""] = icon;
      const svg = await iconSvg(id, style, weight);
      return svg ? { status: 200, type: "image/svg+xml", body: svg } : text(404, "Unknown icon");
    }
    return (await options.extra?.(path, request)) ?? text(404, "Not found");
  };
  const server = createServer((request, response) => {
    handle(request).then(
      (reply) => send(response, reply),
      (error: unknown) => send(response, text(500, String(error))),
    );
  });
  return new Promise((done, fail) => {
    server.once("error", fail);
    server.listen(options.port, "localhost", () => {
      const { port } = server.address() as AddressInfo;
      hosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`]);
      done(server);
    });
  });
}
