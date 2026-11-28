import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildManifest } from "@uiuxengine/components";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FIGMA_BUNDLE_VERSION, figmaBundle, iconSvg, serveFigma } from "./figma.ts";

const manifest = buildManifest();

describe("figmaBundle", () => {
  it("has the manifest and an SVG per referenced icon", async () => {
    const bundle = await figmaBundle(manifest);
    expect(bundle.figmaBundleVersion).toBe(FIGMA_BUNDLE_VERSION);
    expect(bundle.manifest).toBe(manifest);
    expect(Object.keys(bundle.svgs).sort()).toEqual(
      manifest.icons.referenced.map((id) => `${id}/line/regular`).sort(),
    );
    expect(bundle).not.toHaveProperty("iconKeys");
  });

  it("refuses icons UI/UX Icons doesn't have", async () => {
    const unknown = {
      ...manifest,
      icons: { ...manifest.icons, referenced: ["no-such-icon"] },
    };
    await expect(figmaBundle(unknown)).rejects.toThrow("no line regular icon for: no-such-icon");
  });

  it("reads only well-formed icon names", async () => {
    expect(await iconSvg("../../package", "line", "regular")).toBeUndefined();
    expect(await iconSvg("play", "line", "regular")).toMatch(/^<svg/);
  });
});

describe("serveFigma", () => {
  let server: Server;
  let port: number;
  let address: string;
  let dir: string;

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "engine-figma-"));
    server = await serveFigma({
      port: 0,
      manifest: async () => manifest,
      iconKeys: join(dir, "icon-keys.json"),
    });
    ({ port, address } = server.address() as AddressInfo);
  });

  afterAll(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });

  /** Sends a request with explicit headers, the way the plugin's iframe or a web page would. */
  function call(
    path: string,
    headers: Record<string, string> = {},
    method = "GET",
    body?: string,
  ): Promise<{ status: number; body: string }> {
    return new Promise((done, fail) => {
      const sent = request(
        {
          host: address,
          port,
          path,
          method,
          headers: { host: `localhost:${port}`, ...headers },
        },
        (response) => {
          let text = "";
          response.on("data", (chunk) => {
            text += chunk;
          });
          response.on("end", () => done({ status: response.statusCode ?? 0, body: text }));
        },
      );
      sent.on("error", fail);
      sent.end(body);
    });
  }

  it("serves the manifest and icon SVGs to the plugin", async () => {
    const served = await call("/manifest.json", { origin: "null" });
    expect(served.status).toBe(200);
    expect(JSON.parse(served.body).components[0].id).toBe("engine.button");
    expect((await call("/icons/line-regular/play.svg")).body).toMatch(/^<svg/);
    expect((await call("/icons/line-regular/no-such-icon.svg")).status).toBe(404);
  });

  it("refuses web pages and other host names", async () => {
    expect((await call("/manifest.json", { origin: "https://example.com" })).status).toBe(403);
    expect((await call("/manifest.json", { host: "attacker.example" })).status).toBe(403);
  });

  it("saves captured icon keys and serves them back", async () => {
    expect(JSON.parse((await call("/icon-keys.json")).body).icons).toEqual({});
    const keys = { source: "file", capturedAt: "now", icons: {} };
    const saved = await call(
      "/icon-keys.json",
      { "content-type": "application/json" },
      "POST",
      JSON.stringify(keys),
    );
    expect(saved.status).toBe(204);
    expect(JSON.parse(readFileSync(join(dir, "icon-keys.json"), "utf8"))).toEqual(keys);
    expect((await call("/icon-keys.json", {}, "POST", "{}")).status).toBe(400);
  });
});
