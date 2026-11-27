import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defaultClientConditions, defineConfig, type Plugin } from "vite";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const definitionFile = /[/\\]packages[/\\](tokens|core|components)[/\\]src[/\\].+(?<!\.test)\.ts$/;

/** Regenerates tokens.css, component CSS and the manifest when a definition changes. */
function regenerate(): Plugin {
  let running: Promise<void> | undefined;
  let queued = false;
  const run = (log: (message: string) => void): Promise<void> => {
    if (running) {
      queued = true;
      return running;
    }
    running = new Promise<void>((resolve) => {
      execFile(
        process.execPath,
        ["--conditions=@uiuxengine/source", "scripts/generate.ts"],
        { cwd: repoRoot },
        (error, stdout, stderr) => {
          if (error) log(stderr || error.message);
          else if (stdout.trim()) log(stdout.trim());
          resolve();
        },
      );
    }).finally(() => {
      running = undefined;
      if (queued) {
        queued = false;
        void run(log);
      }
    });
    return running;
  };

  return {
    name: "uiuxengine:regenerate",
    apply: "serve",
    configureServer(server) {
      const log = (message: string) => server.config.logger.info(message, { timestamp: true });
      server.watcher.add(`${repoRoot}packages/*/src`);
      server.watcher.on("change", (file) => {
        if (definitionFile.test(file)) void run(log);
      });
      void run(log);
    },
  };
}

export default defineConfig({
  plugins: [react(), regenerate()],
  resolve: { conditions: ["@uiuxengine/source", ...defaultClientConditions] },
  server: { port: 5173 },
});
