import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { EngineManifest } from "@uiuxengine/core";

/** Format of Figma bundles. Goes up when a reader of the previous format would misread one. */
export const FIGMA_BUNDLE_VERSION = 1;

/**
 * Everything the Figma plugin needs to sync a project, in one file it imports without network
 * access: the manifest, and the SVG of every icon it references for fallback components.
 */
export interface FigmaBundle {
  figmaBundleVersion: typeof FIGMA_BUNDLE_VERSION;
  manifest: EngineManifest;
  /** By `<id>/<variant>/<weight>`. */
  svgs: Record<string, string>;
}

const ICON_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ICON_VARIANT = /^(line|duotone|solid)$/;
const ICON_WEIGHT = /^(light|regular|bold)$/;

/** The SVG of a UI/UX Icons icon, or undefined when the library has no such icon. */
export async function iconSvg(id: string, variant: string, weight: string) {
  if (!ICON_ID.test(id) || !ICON_VARIANT.test(variant) || !ICON_WEIGHT.test(weight))
    return undefined;
  const file = fileURLToPath(
    import.meta.resolve(`@uiuxicons/core/svg/${variant}-${weight}/${id}.svg`),
  );
  return readFile(file, "utf8").catch(() => undefined);
}

/** Builds the bundle of a manifest. Throws when an icon it references doesn't exist. */
export async function figmaBundle(manifest: EngineManifest) {
  const { variant, weight } = manifest.icons.defaults;
  const svgs: Record<string, string> = {};
  const missing: string[] = [];
  for (const id of manifest.icons.referenced) {
    const svg = await iconSvg(id, variant, weight);
    if (svg) svgs[`${id}/${variant}/${weight}`] = svg;
    else missing.push(id);
  }
  if (missing.length > 0) {
    throw new Error(`UI/UX Icons has no ${variant} ${weight} icon for: ${missing.join(", ")}.`);
  }
  const bundle: FigmaBundle = { figmaBundleVersion: FIGMA_BUNDLE_VERSION, manifest, svgs };
  return bundle;
}

/** Figma plugin UIs run in an iframe with a null origin. */
const PLUGIN_ORIGIN = "null";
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
  /** Answers paths the server doesn't know, such as the repo's self-test fixtures. */
  extra?: (path: string, request: IncomingMessage) => Promise<Reply | undefined>;
}

function send(response: ServerResponse, { status, type, body }: Reply) {
  response.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": PLUGIN_ORIGIN,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    Vary: "Origin",
  });
  response.end(body);
}

const text = (status: number, body: string): Reply => ({ status, type: "text/plain", body });

/**
 * Serves a project's manifest and fallback icon SVGs to the Figma plugin on
 * localhost. Requests must name this server as their host, come from the plugin or a local tool,
 * and start with the secret: browsers send an Origin header with requests from web pages, a page
 * that reaches the server through its own domain name sends its own Host, and a sandboxed iframe
 * that sends the plugin's null Origin doesn't know the secret.
 */
export function serveFigma(options: FigmaServerOptions): Promise<Server> {
  if (!SECRET_PATTERN.test(options.secret)) throw new Error("The secret must be 32 hex digits.");
  let hosts = new Set<string>();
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
    const icon = request.method === "GET" ? ICON_PATH.exec(path) : null;
    if (icon) {
      const [, variant = "", weight = "", id = ""] = icon;
      const svg = await iconSvg(id, variant, weight);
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
