import { execFile } from "node:child_process";
import { watch } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { pluginRoot, watchPlugin } from "./build.ts";

const PORT = 5174;
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const manifestPath = `${repoRoot}packages/components/generated/engine.manifest.json`;
const iconKeysPath = `${pluginRoot}icon-keys.json`;
const ICON_PATH =
  /^\/icons\/(line|duotone|solid)-(light|regular|bold)\/([a-z0-9]+(?:-[a-z0-9]+)*)\.svg$/;

function send(response: ServerResponse, status: number, type: string, body: string) {
  response.writeHead(status, {
    "Content-Type": type,
    "Cache-Control": "no-store",
    // Figma plugin UIs run in an iframe with a null origin.
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  response.end(body);
}

async function readBody(request: AsyncIterable<Buffer>): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 5_000_000) throw new Error("Body too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const server = createServer(async (request, response) => {
  const path = new URL(request.url ?? "/", `http://localhost:${PORT}`).pathname;
  try {
    if (request.method === "OPTIONS") return send(response, 204, "text/plain", "");
    if (request.method === "GET" && path === "/manifest.json") {
      return send(response, 200, "application/json", await readFile(manifestPath, "utf8"));
    }
    if (path === "/icon-keys.json") {
      if (request.method === "POST") {
        const keys = JSON.parse(await readBody(request));
        if (typeof keys?.icons !== "object")
          return send(response, 400, "text/plain", "Expected icon keys");
        await writeFile(iconKeysPath, `${JSON.stringify(keys, null, 2)}\n`);
        console.log(`Saved keys for ${Object.keys(keys.icons).length} icons to icon-keys.json`);
        return send(response, 204, "text/plain", "");
      }
      const keys = await readFile(iconKeysPath, "utf8").catch(
        () => '{"source":"","capturedAt":"","icons":{}}',
      );
      return send(response, 200, "application/json", keys);
    }
    const icon = request.method === "GET" ? ICON_PATH.exec(path) : null;
    if (icon) {
      const [, style, weight, name] = icon;
      const file = fileURLToPath(
        import.meta.resolve(`@uiuxicons/core/svg/${style}-${weight}/${name}.svg`),
      );
      const svg = await readFile(file, "utf8").catch(() => undefined);
      return svg
        ? send(response, 200, "image/svg+xml", svg)
        : send(response, 404, "text/plain", "Unknown icon");
    }
    send(response, 404, "text/plain", "Not found");
  } catch (error) {
    send(response, 500, "text/plain", String(error));
  }
});

let generating = false;
let pending = false;
function regenerate() {
  if (generating) {
    pending = true;
    return;
  }
  generating = true;
  execFile(
    process.execPath,
    ["--conditions=@uiuxengine/source", "scripts/generate.ts"],
    { cwd: repoRoot },
    (error, stdout, stderr) => {
      generating = false;
      if (error) console.error(stderr || error.message);
      else if (stdout.trim()) console.log(stdout.trim());
      if (pending) {
        pending = false;
        regenerate();
      }
    },
  );
}

for (const pkg of ["tokens", "core", "components"]) {
  watch(`${repoRoot}packages/${pkg}/src`, { recursive: true }, (_event, file) => {
    if (file?.endsWith(".ts") && !file.endsWith(".test.ts")) regenerate();
  });
}
regenerate();

await watchPlugin(() => console.log("Plugin rebuilt"));
server.listen(PORT, "localhost", () => {
  console.log(`Engine dev server on http://localhost:${PORT} (manifest, icon keys, icon SVGs)`);
  console.log(
    "In Figma desktop: Plugins > Development > Import plugin from manifest > apps/figma-plugin/manifest.json",
  );
});
