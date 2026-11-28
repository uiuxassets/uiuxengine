/**
 * Proves the published packages work outside the workspace: packs them, installs the tarballs in
 * a new project, checks that exports and source maps resolve, typechecks an app against the
 * shipped types, bundles it, and renders it with the built code. Run `pnpm build` first.
 *
 *   node scripts/pack-check.ts           keeps nothing
 *   node scripts/pack-check.ts --keep    keeps the project and prints its path
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { repoRoot } from "./artifacts.ts";

const published = ["tokens", "core", "components", "react"];

function readJson(path: string): Record<string, Record<string, string>> {
  return JSON.parse(readFileSync(join(repoRoot, path), "utf8"));
}

function run(command: string, args: string[], cwd: string): string {
  return execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

function assertIncludes(label: string, text: string, expected: string[]): void {
  const missing = expected.filter((part) => !text.includes(part));
  if (missing.length > 0) throw new Error(`${label} is missing: ${missing.join(", ")}`);
}

const playground = readJson("apps/playground/package.json");
const react = readJson("packages/react/package.json");
const plugin = readJson("apps/figma-plugin/package.json");
const version = (deps: Record<string, string> | undefined, name: string): string => {
  const found = deps?.[name];
  if (!found) throw new Error(`No version for ${name}`);
  return found;
};

const project = mkdtempSync(join(tmpdir(), "uiuxengine-consumer-"));
try {
  const tarballs = join(project, "tarballs");
  mkdirSync(tarballs);
  const files: Record<string, string> = {};
  for (const name of published) {
    run("pnpm", ["pack", "--pack-destination", tarballs], join(repoRoot, "packages", name));
    const tarball = readdirSync(tarballs).find((file) => file.startsWith(`uiuxengine-${name}-`));
    if (!tarball) throw new Error(`pnpm pack produced no tarball for ${name}`);
    files[`@uiuxengine/${name}`] = `file:./tarballs/${tarball}`;
  }

  writeFileSync(
    join(project, "package.json"),
    JSON.stringify(
      {
        name: "consumer",
        private: true,
        type: "module",
        dependencies: {
          ...files,
          "@uiuxicons/react": version(react.dependencies, "@uiuxicons/react"),
          react: version(playground.dependencies, "react"),
          "react-dom": version(playground.dependencies, "react-dom"),
        },
        devDependencies: {
          "@types/react": version(playground.devDependencies, "@types/react"),
          "@types/react-dom": version(playground.devDependencies, "@types/react-dom"),
          esbuild: version(plugin.devDependencies, "esbuild"),
        },
        // The packs depend on each other by version, which no registry has yet.
        overrides: files,
      },
      null,
      2,
    ),
  );

  const compilerOptions = {
    target: "ES2022",
    lib: ["ES2023", "DOM"],
    jsx: "react-jsx",
    strict: true,
    exactOptionalPropertyTypes: true,
    noUncheckedIndexedAccess: true,
    resolveJsonModule: true,
    noEmit: true,
    skipLibCheck: false,
    types: [],
  };
  writeFileSync(
    join(project, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: { ...compilerOptions, module: "ESNext", moduleResolution: "bundler" },
      include: ["src"],
    }),
  );
  writeFileSync(
    join(project, "tsconfig.node.json"),
    JSON.stringify({
      compilerOptions: { ...compilerOptions, module: "NodeNext", moduleResolution: "NodeNext" },
      include: ["src"],
    }),
  );

  mkdirSync(join(project, "src"));
  writeFileSync(
    join(project, "src/app.tsx"),
    `import "@uiuxengine/react/styles.css";
import { buttonContract } from "@uiuxengine/components";
import manifest from "@uiuxengine/components/engine.manifest.json" with { type: "json" };
import { type Issue, validateProps } from "@uiuxengine/core";
import { Button, IconCatalogProvider } from "@uiuxengine/react";
import { createActionRegistry, SpecRenderer } from "@uiuxengine/react/runtime";
import { IconPlay } from "@uiuxicons/react/icons/play";

export const actions = createActionRegistry({
  "analysis.run": { description: "Runs the analysis.", allowAgent: true, handler: () => {} },
});

export const spec = {
  component: "button",
  props: { variant: "primary", label: "Run analysis" },
  slots: { leadingIcon: { type: "icon", id: "play" } },
  events: { press: { action: "analysis.run" } },
};

export const issues: Issue[] = validateProps(buttonContract, { label: "Run" }).issues;
export const engineVersion: string = manifest.engineVersion;

export function App() {
  return (
    <IconCatalogProvider icons={{ play: IconPlay }}>
      <Button variant="primary" label="Save" leadingIcon={IconPlay} onPress={() => {}} />
      <SpecRenderer spec={spec} actions={actions} />
    </IconCatalogProvider>
  );
}
`,
  );
  writeFileSync(
    join(project, "src/browser.tsx"),
    `import { createRoot } from "react-dom/client";
import { App } from "./app.tsx";

const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
`,
  );
  writeFileSync(
    join(project, "src/server.tsx"),
    `import { renderToString } from "react-dom/server";
import { App } from "./app.tsx";

process.stdout.write(renderToString(<App />));
`,
  );
  writeFileSync(
    join(project, "src/globals.d.ts"),
    `declare module "*.css";
declare const process: { stdout: { write(text: string): void } };
`,
  );

  console.log("Installing the packed packages…");
  run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error"], project);

  console.log("Checking that exports and source maps point at shipped files…");
  const unresolved: string[] = [];
  for (const name of published) {
    const root = join(project, "node_modules/@uiuxengine", name);
    const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    for (const target of Object.values<Record<string, string> | string>(manifest.exports)) {
      for (const path of typeof target === "string" ? [target] : Object.values(target)) {
        if (!path.includes("*") && !existsSync(join(root, path))) {
          unresolved.push(`@uiuxengine/${name} export ${path}`);
        }
      }
    }
    for (const file of readdirSync(root, { recursive: true, encoding: "utf8" })) {
      if (!file.endsWith(".map") || file.startsWith("node_modules")) continue;
      const map = JSON.parse(readFileSync(join(root, file), "utf8"));
      for (const source of map.sources as string[]) {
        const resolved = join(root, dirname(file), map.sourceRoot ?? "", source);
        if (!existsSync(resolved)) unresolved.push(`@uiuxengine/${name}/${file} → ${source}`);
      }
    }
  }
  if (unresolved.length > 0) {
    throw new Error(`These point at files that aren't shipped:\n${unresolved.join("\n")}`);
  }

  const tsc = join(repoRoot, "node_modules/.bin/tsc");
  console.log("Typechecking with bundler and NodeNext resolution…");
  run(tsc, ["-p", "tsconfig.json", "--allowImportingTsExtensions"], project);
  run(tsc, ["-p", "tsconfig.node.json", "--allowImportingTsExtensions"], project);

  console.log("Bundling…");
  const esbuild = join(project, "node_modules/.bin/esbuild");
  run(
    esbuild,
    ["src/browser.tsx", "--bundle", "--outdir=out/browser", "--log-level=error"],
    project,
  );
  assertIncludes(
    "The bundled CSS",
    readFileSync(join(project, "out/browser/browser.css"), "utf8"),
    [
      "--ue-color-action-primary-bg:",
      ".ue-button:where([data-variant=primary])",
      "user-select: none",
    ],
  );
  run(
    esbuild,
    [
      "src/server.tsx",
      "--bundle",
      "--platform=node",
      "--format=cjs",
      "--loader:.css=empty",
      "--outfile=out/server.cjs",
      "--log-level=error",
    ],
    project,
  );
  const html = run(process.execPath, ["out/server.cjs"], project);
  assertIncludes("The rendered HTML", html, [
    'class="ue-button"',
    'data-variant="primary"',
    ">Save<",
    ">Run analysis<",
    "<svg",
  ]);
  console.log("The packed packages install, typecheck, bundle and render.");
} finally {
  if (process.argv.includes("--keep")) console.log(`Kept ${project}`);
  else rmSync(project, { recursive: true, force: true });
}
