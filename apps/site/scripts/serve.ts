import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join } from "node:path";
import { headersFor } from "./headers.ts";

const types: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
};

/**
 * Serves a built site on a free local port for tests, as Cloudflare does: a folder's
 * `index.html`, the 404 page, and the headers of its `_headers` file, which isn't served itself.
 */
export async function serveSite(
  folder: string,
  { headers = true }: { headers?: boolean } = {},
): Promise<{ origin: string; close(): Promise<void> }> {
  const rules =
    headers && existsSync(join(folder, "_headers"))
      ? readFileSync(join(folder, "_headers"), "utf8")
      : "";
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
    const file = join(folder, path.endsWith("/") ? `${path}index.html` : path);
    const found = file.startsWith(folder) && path !== "/_headers" && existsSync(file);
    response.writeHead(found ? 200 : 404, {
      ...headersFor(path, rules),
      "content-type": types[found ? extname(file) : ".html"] ?? "text/plain",
    });
    response.end(readFileSync(found ? file : join(folder, "404.html")));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    origin: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
