/// <reference lib="dom" />
/**
 * Proves the seven published packages work outside the workspace: packs them, installs the tarballs
 * in a new project, checks that exports and source maps resolve, that each ships its license and
 * README and no tests or secrets, that they depend on each other by the one version, and that
 * everything they install has an allowed license. Then it runs both executables, typechecks an app
 * against the shipped types, bundles it, renders it with the built code, and checks nested color modes and
 * the duotone icon accent in Chromium. It also plans a Figma sync of the shipped fixtures. Run
 * `pnpm build` first.
 *
 *   node scripts/pack-check.ts           keeps nothing
 *   node scripts/pack-check.ts --keep    keeps the project and prints its path
 */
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
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { repoRoot } from "./artifacts.ts";
import { assertIncludes, packPackages, readJson, run, version } from "./pack.ts";

const published = ["tokens", "core", "figma", "components", "react", "cli", "mcp"];

/** Licenses the packages may depend on: permissive ones that ask for no more than a notice. */
const ALLOWED_LICENSES = new Set([
  "MIT",
  "ISC",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "Apache-2.0",
  "0BSD",
  "BlueOak-1.0.0",
  "CC0-1.0",
]);

/** Whether an SPDX expression of the kind npm packages use is allowed. */
function allowedLicense(expression: string): boolean {
  const bare = expression.replace(/[()]/g, "").trim();
  return bare
    .split(/\s+OR\s+/)
    .some((choice) => choice.split(/\s+AND\s+/).every((part) => ALLOWED_LICENSES.has(part)));
}

/** Files a package must not ship: tests, build state and secrets. */
const UNSHIPPABLE = /(^|\/)(__snapshots__|\.env[^/]*)$|\.test\.|\.tsbuildinfo$/;

const playground = readJson("apps/playground/package.json");
const react = readJson("packages/react/package.json");
const root = readJson("package.json");

const project = mkdtempSync(join(tmpdir(), "uiuxengine-consumer-"));
try {
  const files = packPackages(published, project);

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
          esbuild: version(root.devDependencies, "esbuild"),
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
import manifest from "@uiuxengine/components/uiuxengine.manifest.json" with { type: "json" };
import { type Issue, prop, validateProps } from "@uiuxengine/core";
import { Button, IconCatalogProvider, Option, Select } from "@uiuxengine/react";
import { createActionRegistry, SpecRenderer } from "@uiuxengine/react/runtime";
import { IconPlay } from "@uiuxicons/react/icons/play";

export const actions = createActionRegistry({
  "analysis.run": { description: "Runs the analysis.", allowAgent: true, handler: () => {} },
  "report.setPeriod": {
    description: "Sets the period the report covers.",
    payload: { value: prop.text({ nullable: true }) },
    allowAgent: true,
    handler: ({ payload }) => {
      const period: string | null = payload.value;
      void period;
    },
  },
});

export const spec = {
  component: "button",
  props: { variant: "primary", label: "Run analysis" },
  slots: { icon: { type: "icon", id: "play" } },
  events: { press: { action: "analysis.run" } },
};

export const periodSpec = {
  component: "select",
  key: "period",
  props: { accessibleLabel: "Period" },
  state: { value: "month" },
  slots: {
    options: [
      { component: "option", props: { value: "week", label: "This week" } },
      { component: "option", props: { value: "month", label: "This month" } },
    ],
  },
  events: { valueChange: { action: "report.setPeriod" } },
};

export const issues: Issue[] = validateProps(buttonContract, { label: "Run" }).issues;
export const engineVersion: string = manifest.engineVersion;

export function App() {
  return (
    <IconCatalogProvider icons={{ play: IconPlay }}>
      <Button variant="primary" label="Save" icon={IconPlay} onPress={() => {}} />
      <SpecRenderer spec={spec} actions={actions} />
      <SpecRenderer spec={periodSpec} actions={actions} />
      <Select name="fruit" accessibleLabel="Fruit" defaultValue="pear" onValueChange={() => {}}>
        <Option value="apple" label="Apple" />
        <Option value="pear" label="Pear" />
      </Select>
      <span id="accent">
        <IconPlay variant="duotone" />
      </span>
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
    join(project, "src/figma.ts"),
    `import { buildManifest } from "@uiuxengine/components";
import { diffSync, planSync } from "@uiuxengine/figma";
import { appliedSnapshot, fixtureRevisions } from "@uiuxengine/figma/testing";

const [first] = fixtureRevisions;
if (!first) throw new Error("No fixture revisions.");
const plan = planSync(buildManifest({ sets: [first] }));
const changed = diffSync(plan, appliedSnapshot(plan)).filter(({ status }) => status !== "unchanged");
process.stdout.write(\`\${plan.componentSets.length} sets, \${changed.length} changes\`);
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

  console.log("Checking what each package ships and how it depends on the others…");
  const shipped: string[] = [];
  const { version: engineVersion } = JSON.parse(
    readFileSync(join(repoRoot, "packages/core/package.json"), "utf8"),
  ) as { version: string };
  for (const name of published) {
    const root = join(project, "node_modules/@uiuxengine", name);
    const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter(
      (file) => !file.startsWith("node_modules"),
    );
    for (const required of ["LICENSE", "README.md"]) {
      if (!files.includes(required)) shipped.push(`@uiuxengine/${name} has no ${required}`);
    }
    for (const file of files) {
      if (UNSHIPPABLE.test(file)) shipped.push(`@uiuxengine/${name} ships ${file}`);
    }
    if (manifest.version !== engineVersion) {
      shipped.push(`@uiuxengine/${name} is ${manifest.version}, not ${engineVersion}`);
    }
    for (const [dependency, range] of Object.entries<string>({
      ...manifest.dependencies,
      ...manifest.peerDependencies,
    })) {
      if (range.startsWith("workspace:"))
        shipped.push(`@uiuxengine/${name} needs ${dependency} ${range}`);
      if (dependency.startsWith("@uiuxengine/") && range !== engineVersion) {
        shipped.push(`@uiuxengine/${name} needs ${dependency} ${range}, not ${engineVersion}`);
      }
    }
  }
  if (shipped.length > 0)
    throw new Error(`The packages aren't fit to publish:\n${shipped.join("\n")}`);

  const installed = JSON.parse(run("npm", ["query", ":root .prod"], project)) as {
    name: string;
    version: string;
    license?: string;
  }[];
  const disallowed = installed
    .filter(({ license }) => !license || !allowedLicense(license))
    .map(({ name, version, license }) => `${name}@${version} (${license ?? "no license"})`);
  if (disallowed.length > 0) {
    throw new Error(
      `These dependencies have licenses outside the allowlist:\n${disallowed.join("\n")}`,
    );
  }
  console.log(`Checked the licenses of the ${installed.length} packages they install.`);

  console.log("Running the CLI and the MCP server…");
  const bin = (name: string) => join(project, "node_modules/.bin", name);
  assertIncludes("uiuxengine --help", run(bin("uiuxengine"), ["--help"], project), [
    "Usage: uiuxengine",
  ]);
  assertIncludes("uiuxengine-mcp --help", run(bin("uiuxengine-mcp"), ["--help"], project), [
    "read-only MCP server",
  ]);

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
      "--uiux-color-action-primary-bg:",
      ".uiux-button:where([data-uiux-variant=primary])",
      "user-select: none",
      ".uiux-select",
    ],
  );

  console.log("Checking nested color modes and the icon accent in a browser…");
  writeFileSync(
    join(project, "out/browser/index.html"),
    `<!doctype html>
<link rel="stylesheet" href="browser.css" />
<style>:root { --uiux-color-icon-accent: rgb(255, 0, 0); }</style>
<section id="light" data-uiux-color-mode="light"><section id="dark-in-light" data-uiux-color-mode="dark"></section></section>
<section id="dark" data-uiux-color-mode="dark"><section id="light-in-dark" data-uiux-color-mode="light"></section></section>
<div id="root"></div>
<script src="browser.js"></script>
`,
  );
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(join(project, "out/browser/index.html")).href);
    const accentPath = '#accent path[fill^="var(--uiux-color-icon-accent"]';
    await page.waitForSelector(accentPath, { state: "attached" });
    const seen = await page.evaluate((accentPath) => {
      const fg = (id: string) =>
        getComputedStyle(document.getElementById(id) as Element)
          .getPropertyValue("--uiux-color-fg-default")
          .trim();
      const path = document.querySelector(accentPath) as Element;
      return {
        light: fg("light"),
        dark: fg("dark"),
        darkInLight: fg("dark-in-light"),
        lightInDark: fg("light-in-dark"),
        accent: getComputedStyle(path).fill,
      };
    }, accentPath);
    const problems = [
      seen.light === seen.dark && "light and dark resolve --uiux-color-fg-default alike",
      seen.darkInLight !== seen.dark && "a dark region inside a light one isn't dark",
      seen.lightInDark !== seen.light && "a light region inside a dark one isn't light",
      seen.accent !== "rgb(255, 0, 0)" &&
        `the duotone accent is ${seen.accent}, not --uiux-color-icon-accent`,
    ].filter((problem) => problem !== false);
    if (problems.length > 0) throw new Error(`In the browser, ${problems.join("; ")}.`);
  } finally {
    await browser.close();
  }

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
    'class="uiux-button"',
    'data-uiux-variant="primary"',
    ">Save<",
    ">Run analysis<",
    "<svg",
    'role="combobox"',
    ">This month<",
    ">Pear<",
    'role="option"',
  ]);
  const figma = run(process.execPath, ["src/figma.ts"], project);
  if (!/^[1-9]\d* sets, 0 changes$/.test(figma)) {
    throw new Error(`Planning the shipped fixtures for Figma gave "${figma}".`);
  }
  console.log("The packed packages install, typecheck, bundle, render and plan.");
} finally {
  if (process.argv.includes("--keep")) console.log(`Kept ${project}`);
  else rmSync(project, { recursive: true, force: true });
}
