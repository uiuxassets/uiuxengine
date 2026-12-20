/**
 * Proves one block works through every channel in a project outside the workspace, built from the
 * packed packages: the Engine CLI installs the Empty State, the project adds its own definitions,
 * generation is deterministic and rejects collisions, the block typechecks, bundles and renders
 * directly and from a spec, the MCP server and the Figma bundle see the project, and an upgrade
 * keeps the project's edits. Run `pnpm build` first.
 *
 * With `--published <version>`, it installs that version from npm instead, and the Empty State
 * from the registry snapshot on uiuxengine.com that the CLI reads by default (ADR 0020).
 *
 *   node scripts/block-check.ts                       keeps nothing
 *   node scripts/block-check.ts --keep                keeps the project, with its Figma bundle,
 *                                                     and prints its path
 *   node scripts/block-check.ts --published 0.1.0     checks a release from outside
 */
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  fileHash,
  itemHash,
  type Lockfile,
  type RegistryItem,
  readItem,
  releaseRegistry,
} from "@uiuxengine/cli";
import { ENGINE_VERSION } from "@uiuxengine/components";
import type { EngineManifest } from "@uiuxengine/core";
import { type Change, diffSync, parseManifest, planSync } from "@uiuxengine/figma";
import { appliedSnapshot } from "@uiuxengine/figma/testing";
import { parseHex, TOKEN_OVERRIDES_FORMAT, TOKEN_OVERRIDES_SCHEMA_URL } from "@uiuxengine/tokens";
import { checkFile, exportFile, previewResolver } from "../apps/site/src/workbench/overrides.ts";
import { repoRoot } from "./artifacts.ts";
import { assertIncludes, packPackages, readJson, run, version } from "./pack.ts";

const published = ["tokens", "core", "components", "react", "cli", "mcp"];
const block = "src/blocks/empty-state";

const flag = process.argv.indexOf("--published");
const release = flag === -1 ? undefined : process.argv[flag + 1];
if (flag !== -1 && !release) throw new Error("--published needs a version, such as 0.1.0.");
/** The hosted snapshot a release check installs from; a local check uses the generated registry. */
const hosted = release ? releaseRegistry(release) : undefined;
/** Token override files arrived in 0.5.0 (ADR 0039). */
const [releaseMajor = 0, releaseMinor = 0] = (release ?? "").split(".").map(Number);
const tokensSupported = !release || releaseMajor > 0 || releaseMinor >= 5;

const playground = readJson("apps/playground/package.json");
const react = readJson("packages/react/package.json");
const mcp = readJson("packages/mcp/package.json");
const root = readJson("package.json");

/** Runs a command that may fail, with its exit code and everything it printed. */
function attempt(command: string, args: string[], cwd: string) {
  const result = spawnSync(command, args, { cwd, encoding: "utf8" });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

function check(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function write(root: string, path: string, content: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
}

function edit(root: string, path: string, from: string, to: string): void {
  const text = readFileSync(join(root, path), "utf8");
  check(text.includes(from), `${path} has no "${from}" to change.`);
  writeFileSync(join(root, path), text.replace(from, to));
}

/** The registry item with changes applied, rehashed as `pnpm generate` would hash it. */
function revise(
  item: RegistryItem,
  fields: Partial<RegistryItem>,
  files: Record<string, (content: string) => string> = {},
): RegistryItem {
  const revised: RegistryItem = {
    ...item,
    ...fields,
    files: item.files.map((file) => {
      const change = files[file.path];
      if (!change) return file;
      const content = change(file.content);
      check(content !== file.content, `The revision changes nothing in ${file.path}.`);
      return { ...file, content };
    }),
  };
  return { ...revised, hash: itemHash(revised) };
}

const noticeContract = `import { defineContract, prop } from "@uiuxengine/core";

export const noticeContract = defineContract({
  id: "acme.notice",
  name: "notice",
  version: "1.0.0",
  description: "A one-line status message.",
  props: { message: prop.text({ required: true }) },
  semantics: { role: "status" },
});
`;

const noticeDesign = `import { defineDesign } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

export const noticeDesign = defineDesign({
  component: "acme.notice",
  axes: [],
  states: {},
  root: {
    id: "root",
    kind: "frame",
    layout: { direction: "horizontal", padding: { x: token("control.padding-x.md") } },
    style: { fill: token("color.bg.surface"), foreground: token("color.fg.default") },
    children: [
      {
        id: "message",
        kind: "text",
        content: { prop: "message" },
        placeholder: "Saved",
        style: { typography: token("text.body.md") },
      },
    ],
  },
  rules: [],
});
`;

/**
 * The project's config, with the project's own set and, for the collision cases, another, and
 * optionally its token overrides.
 */
function config(extra = "", tokens = false): string {
  return `import type { DefinitionSet } from "@uiuxengine/core";
import { noticeContract } from "./src/acme/notice.contract.ts";
import { noticeDesign } from "./src/acme/notice.design.ts";

const acme: DefinitionSet = {
  namespace: "acme",
  components: [{ contract: noticeContract, design: noticeDesign }],
};
${extra}
export default { ${hosted ? "" : 'registry: "registry", '}sets: [acme${extra ? ", extra" : ""}]${tokens ? ', tokens: "uiuxengine.tokens.json"' : ""} };
`;
}

/** What the project's override file says, before the editor's check puts it in canonical form. */
const tokenFile = (engineVersion: string) => ({
  $schema: TOKEN_OVERRIDES_SCHEMA_URL,
  format: TOKEN_OVERRIDES_FORMAT,
  engine: engineVersion,
  namespace: "acme",
  primitives: { acme: { brand: { "600": { $type: "color", $value: parseHex("#5b3df5") } } } },
  overrides: {
    theme: {
      light: {
        color: { action: { primary: { bg: { $type: "color", $value: "{acme.brand.600}" } } } },
      },
      dark: {
        color: { action: { primary: { bg: { $type: "color", $value: "{palette.blue.700}" } } } },
      },
    },
    density: {
      compact: { control: { height: { md: { $type: "dimension", $value: "{size.32}" } } } },
    },
  },
});
const overriddenPaths = ["color.action.primary.bg", "control.height.md"];

/** A token's literal value in the manifest for the given modes, following its aliases. */
function manifestValue(
  manifest: EngineManifest,
  path: string,
  modes: Record<string, string>,
): unknown {
  let current = path;
  for (let hop = 0; hop < 16; hop++) {
    const collection = manifest.tokens.collections.find(({ tokens }) =>
      tokens.some((token) => token.path === current),
    );
    const token = collection?.tokens.find((candidate) => candidate.path === current);
    check(collection !== undefined && token !== undefined, `The manifest has no ${current}.`);
    const value = token.values[modes[collection.id] ?? collection.defaultMode];
    if (typeof value !== "object" || value === null || !("alias" in value)) return value;
    current = (value as { alias: string }).alias;
  }
  throw new Error(`${path} doesn't resolve in the manifest.`);
}

/**
 * Applies a token override file with a project primitive and checks the loop: deterministic
 * output, the site editor's values in the manifest, every mode in the CSS, a Figma plan that
 * changes only what the file overrides, and an import and export that keep the file.
 */
function checkTokenLoop(project: string, engine: string, outputs: string[]): void {
  console.log("Overriding the Engine's tokens with the project's own primitive…");
  const [manifestPath, cssPath] = outputs as [string, string];
  const engineSynced = planSync(
    parseManifest(JSON.parse(readFileSync(join(project, manifestPath), "utf8"))),
  );
  const installedVersion = release ?? ENGINE_VERSION;
  const editorFile = checkFile(tokenFile(installedVersion), installedVersion);
  check(
    editorFile.overrides !== undefined,
    `The editor refuses the override file:\n${JSON.stringify(editorFile.issues)}`,
  );
  write(project, "uiuxengine.tokens.json", exportFile(editorFile.overrides));
  write(project, "uiuxengine.config.ts", config("", true));
  const overridden = () => {
    rmSync(join(project, "src/uiuxengine"), { recursive: true, force: true });
    const output = run(engine, ["generate"], project);
    check(!output.includes("Warning"), `generate warned about the overrides:\n${output}`);
    return outputs.map((path) => readFileSync(join(project, path), "utf8"));
  };
  const [tokenManifest = "", tokenCss = ""] = overridden();
  check(
    overridden().join() === [tokenManifest, tokenCss].join(),
    "Two runs with overrides differ.",
  );
  check(attempt(engine, ["generate", "--check"], project).status === 0, "generate --check failed.");

  const manifestWithTokens = parseManifest(JSON.parse(tokenManifest));
  const preview = previewResolver(editorFile.overrides);
  for (const theme of ["light", "dark"]) {
    for (const density of ["compact", "standard", "comfortable"]) {
      for (const path of [...overriddenPaths, "acme.brand.600"]) {
        const modes = { theme, density };
        const site = JSON.stringify(preview.resolve(path, modes).value);
        const generated = JSON.stringify(manifestValue(manifestWithTokens, path, modes));
        check(
          site === generated,
          `${path} in ${theme}, ${density}: the site shows ${site}, the manifest has ${generated}.`,
        );
      }
    }
  }
  assertIncludes("The overridden CSS", tokenCss, [
    ":root {\n  --acme-brand-600: #5b3df5;\n}",
    '[data-uiux-theme="light"] {\n  --uiux-color-action-primary-bg: var(--acme-brand-600);\n}',
    '[data-uiux-theme="dark"] {\n  --uiux-color-action-primary-bg: var(--uiux-palette-blue-700);\n}',
    "@media (prefers-color-scheme: dark) {\n  :root:not([data-uiux-theme]) {\n    --uiux-color-action-primary-bg: var(--uiux-palette-blue-700);",
    '[data-uiux-density="compact"] {\n  --uiux-control-height-md: var(--uiux-size-32);\n}',
  ]);
  check(
    tokenCss.indexOf("--acme-brand-600: #5b3df5") < tokenCss.indexOf(".uiux-empty-state"),
    `The overrides don't come before the components' CSS in ${cssPath}.`,
  );

  console.log("Planning the overrides against a Figma file synced with the Engine…");
  const withTokens = planSync(manifestWithTokens);
  const pending = (changes: Change[]) => changes.filter(({ status }) => status !== "unchanged");
  const changes = pending(diffSync(withTokens, appliedSnapshot(engineSynced)));
  check(
    JSON.stringify(changes.map(({ status, kind, id }) => `${status} ${kind} ${id}`)) ===
      JSON.stringify([
        ...overriddenPaths.map((path) => `update variable ${path}`),
        "create collection acme.primitives",
        "create variable acme.brand.600",
      ]),
    `The Figma plan does more than the overrides:\n${changes.map(({ status, id }) => `${status} ${id}`).join("\n")}`,
  );
  const variables = withTokens.collections.flatMap(({ variables }) =>
    variables.map(({ path }) => path),
  );
  check(new Set(variables).size === variables.length, "The Figma plan has duplicate variables.");
  check(
    pending(diffSync(withTokens, appliedSnapshot(withTokens))).length === 0,
    "The Figma plan has changes left after an apply.",
  );

  console.log("Importing the file into the editor and exporting it again…");
  const written = readFileSync(join(project, "uiuxengine.tokens.json"), "utf8");
  const imported = checkFile(JSON.parse(written), installedVersion).overrides;
  check(
    imported !== undefined && exportFile(imported) === written,
    "The editor's export differs from the file it imported.",
  );
  console.log("The project's token overrides reach its CSS, manifest and Figma plan.");
}

const duplicateId = `
const extra: DefinitionSet = {
  namespace: "engine",
  components: [
    {
      contract: { ...noticeContract, id: "engine.empty-state" },
      design: { ...noticeDesign, component: "engine.empty-state" },
    },
  ],
};
`;

/** A set that puts its component in another set's namespace, the one way to share a class. */
const claimedNamespace = `
const extra: DefinitionSet = {
  namespace: "studio",
  components: [
    {
      contract: { ...noticeContract, id: "engine.notice" },
      design: { ...noticeDesign, component: "engine.notice" },
    },
  ],
};
`;

/** A set in UI/UX's prefix, whose classes would read as UI/UX's own. */
const prefixNamespace = `
const extra: DefinitionSet = {
  namespace: "uiux",
  components: [
    {
      contract: { ...noticeContract, id: "uiux.notice" },
      design: { ...noticeDesign, component: "uiux.notice" },
    },
  ],
};
`;

/** A namespace of two words, whose classes wouldn't split back into one id. */
const twoWordNamespace = `
const extra: DefinitionSet = {
  namespace: "my-app",
  components: [
    {
      contract: { ...noticeContract, id: "my-app.notice" },
      design: { ...noticeDesign, component: "my-app.notice" },
    },
  ],
};
`;

/** A set with a component named like the Engine's block, in its own namespace. */
const sameName = `
const extra: DefinitionSet = {
  namespace: "studio",
  components: [
    {
      contract: { ...noticeContract, id: "studio.empty-state", name: "emptyState" },
      design: { ...noticeDesign, component: "studio.empty-state" },
    },
  ],
};
`;

const app = `import "@uiuxengine/react/styles.css";
import "./uiuxengine/uiuxengine.css";
import type { Issue } from "@uiuxengine/core";
import { Button, defineReactComponent, IconCatalogProvider } from "@uiuxengine/react";
import { createActionRegistry, SpecRenderer } from "@uiuxengine/react/runtime";
import { IconInbox } from "@uiuxicons/react/icons/inbox";
import { IconPlus } from "@uiuxicons/react/icons/plus";
import { noticeContract } from "./acme/notice.contract.ts";
import { emptyStateContract } from "./blocks/empty-state/empty-state.contract.ts";
import { EmptyState } from "./blocks/empty-state/empty-state.tsx";

export const components = [
  defineReactComponent({ contract: emptyStateContract, component: EmptyState }),
  defineReactComponent({
    contract: noticeContract,
    component: ({ message }) => <p className="acme-notice" role="status">{message}</p>,
  }),
];

export const actions = createActionRegistry({
  "reports.create": { description: "Creates a report.", allowAgent: true, handler: () => {} },
});

export const spec = [
  {
    component: "engine.empty-state",
    props: { title: "No specs yet", description: "Specs agents write appear here." },
    slots: {
      icon: { type: "icon", id: "inbox" },
      action: {
        component: "engine.button",
        props: { variant: "primary", label: "Write a spec" },
        events: { press: { action: "reports.create" } },
      },
    },
  },
  { component: "acme.notice", props: { message: "Synced from a spec" } },
];

export const unknown = [{ component: "acme.chart", props: {} }];

const rejected = (issues: Issue[]) => (
  <p data-rejected="">{issues.map(({ code }) => code).join(" ")}</p>
);

export function App() {
  return (
    <IconCatalogProvider icons={{ inbox: IconInbox, plus: IconPlus }}>
      <EmptyState
        title="No reports yet"
        description="Reports you create appear here."
        icon={IconInbox}
        action={<Button variant="primary" label="Create report" leadingIcon={IconPlus} />}
      />
      <SpecRenderer spec={spec} actions={actions} components={components} fallback={rejected} />
      <SpecRenderer spec={unknown} actions={actions} components={components} fallback={rejected} />
    </IconCatalogProvider>
  );
}
`;

const mcpClient = (
  args: string[],
) => `import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const transport = new StdioClientTransport({
  command: process.execPath,
  args: ["node_modules/@uiuxengine/mcp/dist/bin.js", "--cwd", process.cwd(), ...${JSON.stringify(args)}],
});
const client = new Client({ name: "block-check", version: "0.0.0" });
await client.connect(transport);
const call = async (name, args = {}) => (await client.callTool({ name, arguments: args })).structuredContent;
const out = {
  tools: (await client.listTools()).tools.map(({ name, annotations }) => ({ name, readOnly: annotations?.readOnlyHint })),
  definitions: (await call("list_definitions")).definitions.map(({ id, source, status }) => ({ id, source, status })),
  items: (await call("list_registry_items")).items,
  valid: await call("validate_spec", { spec: { component: "acme.notice", props: { message: "Hi" } } }),
  unknown: await call("validate_spec", { spec: { component: "acme.chart" } }),
};
await client.close();
process.stdout.write(JSON.stringify(out));
`;

const project = mkdtempSync(join(tmpdir(), "uiuxengine-block-"));
try {
  const files = release
    ? Object.fromEntries(published.map((name) => [`@uiuxengine/${name}`, release]))
    : packPackages(published, project);
  write(
    project,
    "package.json",
    JSON.stringify(
      {
        name: "block-consumer",
        private: true,
        type: "module",
        dependencies: {
          ...files,
          "@uiuxicons/react": version(react.dependencies, "@uiuxicons/react"),
          react: version(playground.dependencies, "react"),
          "react-dom": version(playground.dependencies, "react-dom"),
        },
        devDependencies: {
          "@modelcontextprotocol/sdk": version(mcp.dependencies, "@modelcontextprotocol/sdk"),
          "@types/react": version(playground.devDependencies, "@types/react"),
          "@types/react-dom": version(playground.devDependencies, "@types/react-dom"),
          esbuild: version(root.devDependencies, "esbuild"),
        },
        ...(release ? {} : { overrides: files }),
      },
      null,
      2,
    ),
  );
  write(
    project,
    "tsconfig.json",
    JSON.stringify({
      compilerOptions: {
        target: "ES2022",
        lib: ["ES2023", "DOM"],
        jsx: "react-jsx",
        module: "ESNext",
        moduleResolution: "bundler",
        allowImportingTsExtensions: true,
        strict: true,
        exactOptionalPropertyTypes: true,
        noUncheckedIndexedAccess: true,
        noEmit: true,
        skipLibCheck: false,
        types: [],
      },
      include: ["src", "uiuxengine.config.ts"],
    }),
  );
  write(project, "src/acme/notice.contract.ts", noticeContract);
  write(project, "src/acme/notice.design.ts", noticeDesign);
  write(project, "uiuxengine.config.ts", config());
  write(project, "src/app.tsx", app);
  write(
    project,
    "src/browser.tsx",
    `import { createRoot } from "react-dom/client";
import { App } from "./app.tsx";

const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
`,
  );
  write(
    project,
    "src/server.tsx",
    `import { renderToString } from "react-dom/server";
import { App } from "./app.tsx";

process.stdout.write(renderToString(<App />));
`,
  );
  write(
    project,
    "src/globals.d.ts",
    `declare module "*.css";
declare const process: { stdout: { write(text: string): void } };
`,
  );
  write(project, "mcp-client.js", mcpClient(hosted ? ["--registry", hosted] : []));

  const registry = join(repoRoot, "registry/generated");
  const item = await readItem(
    hosted ? `${hosted}/empty-state.json` : join(registry, "empty-state.json"),
  );
  if (!hosted) cpSync(registry, join(project, "registry"), { recursive: true });
  write(
    project,
    "registry-future/empty-state.json",
    JSON.stringify(revise(item, { engine: "^99.0.0" })),
  );
  const contractPath = "empty-state.contract.ts";
  const designPath = "empty-state.design.ts";
  const revision = revise(
    item,
    { version: "0.2.0" },
    {
      [contractPath]: (content) =>
        content.replace(`version: "${item.version}"`, 'version: "0.2.0"'),
      [designPath]: (content) => content.replace('"No items yet"', '"Nothing here yet"'),
    },
  );
  write(project, "registry-next/empty-state.json", JSON.stringify(revision));

  console.log(release ? `Installing ${release} from npm…` : "Installing the packed packages…");
  run("npm", ["install", "--no-audit", "--no-fund", "--loglevel=error"], project);
  const engine = join(project, "node_modules/.bin/uiuxengine");

  console.log("Refusing an item for another Engine version…");
  const future = attempt(engine, ["add", "empty-state", "--registry", "registry-future"], project);
  check(
    future.status === 1,
    `uiuxengine add accepted an item for Engine ^99.0.0:\n${future.output}`,
  );
  assertIncludes("The refusal", future.output, ["needs Engine ^99.0.0"]);
  check(
    !existsSync(join(project, block)) && !existsSync(join(project, "uiuxengine.lock.json")),
    "The refused add wrote files.",
  );

  console.log("Adding the Empty State…");
  assertIncludes("uiuxengine add", run(engine, ["add", "empty-state"], project), [
    `Added engine.empty-state ${item.version}`,
    `added       ${block}/empty-state.tsx`,
  ]);
  const lock = (): Lockfile =>
    JSON.parse(readFileSync(join(project, "uiuxengine.lock.json"), "utf8"));
  const installed = lock().items["engine.empty-state"];
  check(installed?.hash === item.hash, "The lockfile doesn't record the item's hash.");

  console.log("Rejecting namespace collisions…");
  for (const [label, extra, expected] of [
    ["A duplicate id", duplicateId, "engine.empty-state"],
    ["A component outside its set's namespace", claimedNamespace, "not its namespace"],
    ["The uiux namespace", prefixNamespace, "UI/UX's CSS prefix"],
    ["A namespace of two words", twoWordNamespace, "isn't a namespace"],
  ] as const) {
    write(project, "uiuxengine.config.ts", config(extra));
    const result = attempt(engine, ["generate"], project);
    check(result.status === 1, `${label} was accepted:\n${result.output}`);
    assertIncludes(label, result.output, [expected]);
  }
  write(project, "uiuxengine.config.ts", config(sameName));
  run(engine, ["generate"], project);
  const classes = (
    JSON.parse(readFileSync(join(project, "src/uiuxengine/uiuxengine.manifest.json"), "utf8")) as {
      components: { id: string; className: string }[];
    }
  ).components.map(({ id, className }) => `${id} ${className}`);
  assertIncludes("Same-named components", classes.join("\n"), [
    "engine.empty-state uiux-empty-state",
    "studio.empty-state studio-empty-state",
  ]);
  write(project, "uiuxengine.config.ts", config());
  rmSync(join(project, "src/uiuxengine"), { recursive: true });

  console.log("Generating deterministically, with the project's own definitions…");
  const outputs = ["src/uiuxengine/uiuxengine.manifest.json", "src/uiuxengine/uiuxengine.css"];
  run(engine, ["generate"], project);
  const first = outputs.map((path) => readFileSync(join(project, path), "utf8"));
  rmSync(join(project, "src/uiuxengine"), { recursive: true });
  run(engine, ["generate"], project);
  const second = outputs.map((path) => readFileSync(join(project, path), "utf8"));
  check(first.join() === second.join(), "Two runs of uiuxengine generate wrote different bytes.");
  assertIncludes("A third run", run(engine, ["generate"], project), ["up to date"]);
  check(attempt(engine, ["generate", "--check"], project).status === 0, "generate --check failed.");
  const [manifest = "", css = ""] = first;
  assertIncludes("The manifest", manifest, ['"acme.notice"', '"acme-notice"']);
  assertIncludes("The project's CSS", css, [".uiux-empty-state", ".acme-notice"]);
  check(!css.includes(".uiux-button"), "The project's CSS repeats the Engine's.");

  const tsc = join(repoRoot, "node_modules/.bin/tsc");
  console.log("Typechecking the installed block, the project's definitions and the app…");
  run(tsc, ["-p", "tsconfig.json"], project);

  console.log("Bundling and rendering, directly and from specs…");
  const esbuild = join(project, "node_modules/.bin/esbuild");
  run(
    esbuild,
    ["src/browser.tsx", "--bundle", "--outdir=out/browser", "--log-level=error"],
    project,
  );
  assertIncludes(
    "The bundled CSS",
    readFileSync(join(project, "out/browser/browser.css"), "utf8"),
    [".uiux-button:where([data-uiux-variant=primary])", ".uiux-empty-state", ".acme-notice"],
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
    'class="uiux-empty-state"',
    ">No reports yet<",
    ">Create report<",
    ">No specs yet<",
    ">Write a spec<",
    ">Synced from a spec<",
    '<p data-rejected="">unknown_component</p>',
  ]);
  check(!html.includes("acme.chart"), "The unknown spec rendered.");

  console.log("Asking the MCP server…");
  const answers = JSON.parse(run(process.execPath, ["mcp-client.js"], project)) as {
    tools: { name: string; readOnly: boolean }[];
    definitions: { id: string; source: string; status: string }[];
    items: { name: string; status: string; upgradeAvailable: boolean }[];
    valid: { ok: boolean };
    unknown: { ok: boolean };
  };
  check(answers.tools.length === 5 && answers.tools.every(({ readOnly }) => readOnly), "MCP tools");
  assertIncludes("MCP definitions", JSON.stringify(answers.definitions), [
    '{"id":"engine.button","source":"npm","status":"installed"}',
    '{"id":"engine.empty-state","source":"registry","status":"installed"}',
    '{"id":"acme.notice","source":"project","status":"installed"}',
  ]);
  assertIncludes("MCP registry items", JSON.stringify(answers.items), [
    '"status":"installed"',
    '"upgradeAvailable":false',
  ]);
  check(answers.valid.ok && !answers.unknown.ok, "MCP validate_spec");

  console.log("Writing the Figma bundle…");
  run(engine, ["figma"], project);
  const bundle = JSON.parse(readFileSync(join(project, "uiuxengine.figma.json"), "utf8")) as {
    figmaBundleVersion: number;
    manifest: { components: { id: string }[] };
    svgs: Record<string, string>;
  };
  check(bundle.figmaBundleVersion === 1, "The Figma bundle's version");
  assertIncludes(
    "The Figma bundle",
    `${bundle.manifest.components.map(({ id }) => id)} ${Object.keys(bundle.svgs)}`,
    ["engine.button", "engine.empty-state", "acme.notice", "inbox/"],
  );

  console.log("Upgrading over the project's edits…");
  const tsx = `${block}/empty-state.tsx`;
  const design = `${block}/empty-state.design.ts`;
  const contract = `${block}/empty-state.contract.ts`;
  edit(project, tsx, "export function EmptyState(", "// Our copy.\nexport function EmptyState(");
  edit(project, design, '"No items yet"', '"Nothing to show"');
  const edited = readFileSync(join(project, design), "utf8");
  const upgrade = attempt(
    engine,
    ["upgrade", "empty-state", "--registry", "registry-next"],
    project,
  );
  check(upgrade.status === 1, `The conflicting upgrade succeeded:\n${upgrade.output}`);
  assertIncludes("The upgrade report", upgrade.output, [
    `Upgraded engine.empty-state 0.2.0 (from ${item.version})`,
    `updated     ${contract}`,
    `conflict    ${design}`,
    `kept        ${tsx}`,
  ]);
  check(readFileSync(join(project, design), "utf8") === edited, "The upgrade overwrote an edit.");
  assertIncludes("The edited React", readFileSync(join(project, tsx), "utf8"), ["// Our copy."]);
  assertIncludes("The upgraded contract", readFileSync(join(project, contract), "utf8"), [
    'version: "0.2.0"',
  ]);
  const upgraded = lock().items["engine.empty-state"];
  const fileOf = (path: string) => revision.files.find((file) => `${block}/${file.path}` === path);
  check(
    upgraded?.version === "0.2.0" && upgraded.hash === revision.hash,
    "The lockfile doesn't record the new revision.",
  );
  check(
    upgraded.files[contract] === fileHash(fileOf(contract)?.content ?? ""),
    "The lockfile doesn't record the contract it wrote.",
  );
  check(
    upgraded.files[design] === installed?.files[design] &&
      upgraded.files[tsx] === installed?.files[tsx],
    "The lockfile records files the upgrade didn't write.",
  );
  check(
    attempt(engine, ["generate", "--check"], project).status === 1,
    "--check missed the upgrade.",
  );
  run(engine, ["generate"], project);
  assertIncludes(
    "The regenerated manifest",
    readFileSync(join(project, "src/uiuxengine/uiuxengine.manifest.json"), "utf8"),
    ['"Nothing to show"'],
  );

  if (tokensSupported) checkTokenLoop(project, engine, outputs);
  else console.log(`Skipping token overrides, which ${release} doesn't have…`);

  console.log(
    "The Empty State installs, generates, renders, syncs and upgrades outside the workspace.",
  );
} finally {
  if (process.argv.includes("--keep")) console.log(`Kept ${project}`);
  else rmSync(project, { recursive: true, force: true });
}
