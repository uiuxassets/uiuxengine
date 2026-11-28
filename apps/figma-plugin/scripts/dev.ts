import { execFile } from "node:child_process";
import { watch } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { serveFigma, serverSecret } from "@uiuxengine/cli";
import { isIconKeyMap } from "../src/plan/icons.ts";
import { pluginRoot, watchPlugin } from "./build.ts";

const run = promisify(execFile);
const PORT = 5174;
const repoRoot = fileURLToPath(new URL("../../..", import.meta.url));
const manifestPath = `${repoRoot}packages/components/generated/engine.manifest.json`;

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

for (const source of [
  "packages/tokens/src",
  "packages/core/src",
  "packages/components/src",
  "registry/blocks",
]) {
  watch(`${repoRoot}${source}`, { recursive: true }, (_event, file) => {
    if (file?.endsWith(".ts") && !file.endsWith(".test.ts")) regenerate();
  });
}
regenerate();

await watchPlugin(() => console.log("Plugin rebuilt"));
const secret = serverSecret(repoRoot);
await serveFigma({
  port: PORT,
  secret,
  manifest: () => readFile(manifestPath, "utf8"),
  iconKeys: `${pluginRoot}icon-keys.json`,
  isIconKeys: isIconKeyMap,
  extra: async (path, request) => {
    if (request.method !== "GET" || path !== "/fixtures.manifest.json") return undefined;
    const { stdout } = await run(
      process.execPath,
      ["--conditions=@uiuxengine/source", `${pluginRoot}scripts/fixture-manifest.ts`],
      { cwd: repoRoot },
    );
    return { status: 200, type: "application/json", body: stdout };
  },
});
console.log(
  `Engine dev server (manifest, icon keys, icon SVGs). Paste this URL into the plugin once:\n  http://localhost:${PORT}/${secret}/`,
);
console.log(
  "In Figma desktop: Plugins > Development > Import plugin from manifest > apps/figma-plugin/manifest.json",
);
