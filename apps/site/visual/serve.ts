import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestProject } from "vitest/node";
import { buildSite } from "../scripts/build.ts";
import { serveSite } from "../scripts/serve.ts";

declare module "vitest" {
  export interface ProvidedContext {
    platform: string;
    site: string;
  }
}

/** Builds the site once and serves it, on the platform the references are made on. */
export default async function setup(project: TestProject): Promise<(() => Promise<void>) | void> {
  if (process.platform !== "linux") {
    project.provide("site", "");
    return;
  }
  const out = mkdtempSync(join(tmpdir(), "uiuxengine-visual-"));
  await buildSite({ preview: true, outDir: out });
  // The references frame the site, which its own headers forbid.
  const server = await serveSite(out, { headers: false });
  project.provide("site", server.origin);
  return async () => {
    await server.close();
    rmSync(out, { recursive: true, force: true });
  };
}
