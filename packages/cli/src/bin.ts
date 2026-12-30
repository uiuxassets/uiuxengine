#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { loadConfig } from "./config.ts";
import { figmaBundle, serveFigma, serverSecret } from "./figma.ts";
import { generate, projectArtifacts } from "./generate.ts";
import { add, type InstallReport, upgrade } from "./install.ts";
import { login, logout, openBrowser, opensBrowser } from "./login.ts";

const usage = `Usage: uiuxengine <command> [options]

Commands:
  add <item>        Copy a block into the project and record it in uiuxengine.lock.json
  upgrade <item>    Update an installed block, keeping your edits and reporting conflicts
  generate          Write the project's CSS and uiuxengine.manifest.json from its definitions
  figma             Write a bundle the Figma plugin imports, or serve the project to it
  login [registry]  Sign in to a registry (default: uiuxengine.com/api/r), for add and upgrade
  logout [registry] Revoke and delete the sign-in

Options:
  --registry <dir|url>   Registry to read items from (default: registry in uiuxengine.config.ts,
                         or else uiuxengine.com/r/v/<the project's Engine version>)
  --overwrite <file>     With upgrade: resolve this file's conflict with the new version
  --allow-older          With upgrade: go back when the registry offers an older version
  --check                With generate: write nothing, fail if files are out of date
  --out <file>           With figma: where to write the bundle (default: uiuxengine.figma.json)
  --serve                With figma: serve the plugin on localhost instead of writing a file
  --port <number>        With figma --serve: the port (default: 5174, the plugin's default)
  --no-browser           With login: print the page to approve on without opening it
  --cwd <dir>            Project root (default: the current directory)`;

function print(report: InstallReport, verb: string): void {
  const from = report.from && report.from !== report.version ? ` (from ${report.from})` : "";
  console.log(`${verb} ${report.id} ${report.version}${from}`);
  if (report.withdrawn !== undefined) {
    console.warn(
      `Warning: the registry has withdrawn ${report.name} ${report.version} (${report.withdrawn}). Upgrade when it offers a newer version.`,
    );
  }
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
      "allow-older": { type: "boolean" },
      check: { type: "boolean" },
      out: { type: "string" },
      serve: { type: "boolean" },
      port: { type: "string" },
      "no-browser": { type: "boolean" },
      cwd: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
  const [command, ref] = positionals;
  if (values.help || !command) {
    console.log(usage);
    return command || values.help ? 0 : 1;
  }
  // These need nothing from the project, so a config that fails to load doesn't stop them.
  if (command === "login" || command === "logout") {
    const registry = ref ?? values.registry;
    if (command === "logout") await logout(registry);
    else {
      const opens = opensBrowser(values["no-browser"], process.stdout.isTTY);
      await login(registry, opens ? { open: openBrowser } : {});
    }
    return 0;
  }
  const root = resolve(values.cwd ?? process.cwd());
  const config = await loadConfig(root);
  const options = {
    ...(values.registry ? { registry: values.registry } : {}),
    ...(values.overwrite ? { overwrite: values.overwrite } : {}),
    ...(values["allow-older"] ? { allowOlder: true } : {}),
  };

  switch (command) {
    case "add":
    case "upgrade": {
      if (!ref) throw new Error(`uiuxengine ${command} needs an item.`);
      const report =
        command === "add"
          ? await add(root, config, ref, options)
          : await upgrade(root, config, ref, options);
      if (report.offered) {
        console.log(
          `Kept ${report.id} ${report.version}, and changed nothing: the registry offers ${report.offered}, which is older. It may have withdrawn ${report.version}. To go back to ${report.offered}, pass --allow-older.`,
        );
        return 0;
      }
      const verb = command === "add" ? "Added" : values["allow-older"] ? "Installed" : "Upgraded";
      print(report, verb);
      const conflicts = report.files.filter(({ status }) => status === "conflict");
      if (conflicts.length > 0) {
        console.log(
          "Files you edited that the new version also changed were left alone. Merge them by hand, or pass --overwrite <file> to take the new version.",
        );
        return 1;
      }
      console.log("Run uiuxengine generate to update the project's CSS and manifest.");
      return 0;
    }
    case "generate": {
      const { written, stale, warnings } = await generate(root, config, {
        check: values.check ?? false,
      });
      for (const warning of warnings) console.warn(`Warning: ${warning}`);
      if (stale.length > 0) {
        console.error(
          `Generated files are out of date. Run uiuxengine generate.\n  ${stale.join("\n  ")}`,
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
      if (values.serve) {
        const port = Number(values.port ?? 5174);
        const secret = serverSecret(root);
        await serveFigma({
          port,
          secret,
          manifest: async () => (await projectArtifacts(root, config)).manifest,
        });
        console.log(
          `Serving ${root} to the Figma plugin. Paste this URL into the plugin once:\n  http://localhost:${port}/${secret}/`,
        );
        return new Promise<number>(() => {});
      }
      const { manifest } = await projectArtifacts(root, config);
      const out = resolve(root, values.out ?? "uiuxengine.figma.json");
      await writeFile(out, `${JSON.stringify(await figmaBundle(manifest))}\n`);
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
