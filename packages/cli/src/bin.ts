#!/usr/bin/env node
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { loadConfig } from "./config.ts";
import { figmaBundle, type IconKeys, serveFigma, serverSecret } from "./figma.ts";
import { generate, projectArtifacts } from "./generate.ts";
import { add, type InstallReport, upgrade } from "./install.ts";
import { projectPath } from "./paths.ts";

const usage = `Usage: engine <command> [options]

Commands:
  add <item>        Copy a block into the project and record it in engine.lock.json
  upgrade <item>    Update an installed block, keeping your edits and reporting conflicts
  generate          Write the project's CSS and engine.manifest.json from its definitions
  figma             Write a bundle the Figma plugin imports, or serve the project to it

Options:
  --registry <dir|url>   Registry to read items from (default: registry in engine.config.ts,
                         or else uiuxengine.com/r/v/<the project's Engine version>)
  --overwrite <file>     With upgrade: resolve this file's conflict with the new version
  --check                With generate: write nothing, fail if files are out of date
  --out <file>           With figma: where to write the bundle (default: engine.figma.json)
  --serve                With figma: serve the plugin on localhost instead of writing a file
  --port <number>        With figma --serve: the port (default: 5174, the plugin's default)
  --icon-keys <file>     With figma: UI/UX Icons library keys to include, or to save captures to,
                         inside the project
  --cwd <dir>            Project root (default: the current directory)`;

function print(report: InstallReport, verb: string): void {
  const from = report.from && report.from !== report.version ? ` (from ${report.from})` : "";
  console.log(`${verb} ${report.id} ${report.version}${from}`);
  for (const { path, status } of report.files) console.log(`  ${status.padEnd(11)} ${path}`);
  if (report.missingDependencies.length > 0) {
    console.log(`Install the packages it imports: ${report.missingDependencies.join(" ")}`);
  }
}

async function main(): Promise<number> {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      registry: { type: "string" },
      overwrite: { type: "string", multiple: true },
      check: { type: "boolean" },
      out: { type: "string" },
      serve: { type: "boolean" },
      port: { type: "string" },
      "icon-keys": { type: "string" },
      cwd: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
  const [command, ref] = positionals;
  if (values.help || !command) {
    console.log(usage);
    return command || values.help ? 0 : 1;
  }
  const root = resolve(values.cwd ?? process.cwd());
  const config = await loadConfig(root);
  const options = {
    ...(values.registry ? { registry: values.registry } : {}),
    ...(values.overwrite ? { overwrite: values.overwrite } : {}),
  };

  switch (command) {
    case "add":
    case "upgrade": {
      if (!ref) throw new Error(`engine ${command} needs an item.`);
      const report =
        command === "add"
          ? await add(root, config, ref, options)
          : await upgrade(root, config, ref, options);
      print(report, command === "add" ? "Added" : "Upgraded");
      const conflicts = report.files.filter(({ status }) => status === "conflict");
      if (conflicts.length > 0) {
        console.log(
          "Files you edited that the new version also changed were left alone. Merge them by hand, or pass --overwrite <file> to take the new version.",
        );
        return 1;
      }
      console.log("Run engine generate to update the project's CSS and manifest.");
      return 0;
    }
    case "generate": {
      const { written, stale, warnings } = await generate(root, config, {
        check: values.check ?? false,
      });
      for (const warning of warnings) console.warn(`Warning: ${warning}`);
      if (stale.length > 0) {
        console.error(
          `Generated files are out of date. Run engine generate.\n  ${stale.join("\n  ")}`,
        );
        return 1;
      }
      console.log(
        written.length > 0
          ? `Updated:\n  ${written.join("\n  ")}`
          : "Generated files are up to date.",
      );
      return 0;
    }
    case "figma": {
      const iconKeys = values["icon-keys"] && projectPath(root, values["icon-keys"], "--icon-keys");
      if (values.serve) {
        const port = Number(values.port ?? 5174);
        const secret = serverSecret(root);
        await serveFigma({
          port,
          secret,
          manifest: async () => (await projectArtifacts(root, config)).manifest,
          ...(iconKeys ? { iconKeys } : {}),
        });
        console.log(
          `Serving ${root} to the Figma plugin. Paste this URL into the plugin once:\n  http://localhost:${port}/${secret}/`,
        );
        return new Promise<number>(() => {});
      }
      const { manifest } = await projectArtifacts(root, config);
      const keys = iconKeys
        ? (JSON.parse(await readFile(iconKeys, "utf8")) as IconKeys)
        : undefined;
      const out = resolve(root, values.out ?? "engine.figma.json");
      await writeFile(out, `${JSON.stringify(await figmaBundle(manifest, keys))}\n`);
      console.log(
        `Wrote ${out}: ${manifest.components.length} components and ${manifest.icons.referenced.length} icons. In the plugin, pick it under "Import a bundle", below the server URL.`,
      );
      return 0;
    }
    default:
      console.error(`Unknown command "${command}".\n\n${usage}`);
      return 1;
  }
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  },
);
