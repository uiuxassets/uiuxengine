import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ENGINE_VERSION } from "@uiuxengine/components";
import { type DefinitionSet, defineContract, defineDesign, prop } from "@uiuxengine/core";
import { parseHex, token } from "@uiuxengine/tokens";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadConfig, type ResolvedConfig } from "./config.ts";
import { generate, projectArtifacts } from "./generate.ts";
import { add } from "./install.ts";
import { projectPath } from "./paths.ts";

const here = dirname(fileURLToPath(import.meta.url));
const registry = join(here, "../../../registry/generated");

const noticeContract = defineContract({
  id: "acme.notice",
  name: "notice",
  version: "1.0.0",
  props: { message: prop.text({ required: true }) },
  semantics: { role: "status" },
});

const acme: DefinitionSet = {
  namespace: "acme",
  components: [
    {
      contract: noticeContract,
      design: defineDesign({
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
      }),
    },
  ],
};

/**
 * A project inside this package's `node_modules`, so the installed block's imports resolve to the
 * workspace's Engine, as they would to an installed one.
 */
let root: string;
let config: ResolvedConfig;

beforeAll(async () => {
  const cache = join(here, "../node_modules/.cache");
  mkdirSync(cache, { recursive: true });
  root = mkdtempSync(join(cache, "project-"));
  writeFileSync(join(root, "package.json"), JSON.stringify({ type: "module" }));
  config = { ...(await loadConfig(root)), sets: [acme] };
  await add(root, config, "empty-state", { registry });
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("generate", () => {
  it("builds the manifest from the Engine, the installed copies of blocks and the project's sets", async () => {
    const { manifest } = await projectArtifacts(root, config);
    expect(manifest.components.map(({ id }) => id)).toEqual([
      "uiux.button",
      "uiux.input",
      "uiux.textarea",
      "uiux.menu-item",
      "uiux.menu",
      "uiux.option",
      "uiux.select",
      "uiux.checkbox",
      "uiux.segment",
      "uiux.segmented-control",
      "uiux.tab",
      "uiux.tab-list",
      "uiux.field",
      "uiux.link-button",
      "uiux.tooltip",
      "uiux.toolbar",
      "uiux.code-block",
      "uiux.link",
      "uiux.badge",
      "uiux.heading",
      "uiux.text",
      "uiux.stack",
      "uiux.disclosure",
      "uiux.tab-panel",
      "uiux.dialog",
      "uiux.splitter",
      "uiux.nav-item",
      "uiux.nav-group",
      "uiux.nav",
      "uiux.bar",
      "uiux.panel",
      "uiux.popover",
      "uiux.search-field",
      "uiux.search-item",
      "uiux.search-list",
      "uiux.document-tab",
      "uiux.document-tab-list",
      "uiux.empty-state",
      "acme.notice",
    ]);
  });

  it("emits CSS for blocks and the project's components, not the Engine's", async () => {
    const { files } = await projectArtifacts(root, config);
    const css = files.get("src/uiuxengine/uiuxengine.css") ?? "";
    expect(css).toContain(".uiux-empty-state");
    expect(css).toContain(".acme-notice");
    expect(css).not.toContain(".uiux-button");
  });

  it("follows edits to the installed definition", async () => {
    const contract = join(root, "src/blocks/empty-state/empty-state.contract.ts");
    const original = readFileSync(contract, "utf8");
    writeFileSync(contract, original.replace("maxLength: 60", "maxLength: 80"));
    try {
      const { manifest } = await projectArtifacts(root, config);
      const block = manifest.components.find(({ id }) => id === "uiux.empty-state");
      expect(block?.contract.props.title).toMatchObject({ maxLength: 80 });
    } finally {
      writeFileSync(contract, original);
    }
  });

  it("writes deterministic files once, and --check finds them current", async () => {
    const first = await generate(root, config);
    expect(first.written).toEqual([
      "src/uiuxengine/uiuxengine.manifest.json",
      "src/uiuxengine/uiuxengine.css",
    ]);
    const bytes = readFileSync(join(root, "src/uiuxengine/uiuxengine.manifest.json"), "utf8");
    expect((await generate(root, config)).written).toEqual([]);
    expect(readFileSync(join(root, "src/uiuxengine/uiuxengine.manifest.json"), "utf8")).toBe(bytes);
    expect((await generate(root, config, { check: true })).stale).toEqual([]);
    writeFileSync(join(root, "src/uiuxengine/uiuxengine.css"), "stale");
    expect((await generate(root, config, { check: true })).stale).toEqual([
      "src/uiuxengine/uiuxengine.css",
    ]);
  });

  describe("with token overrides", () => {
    const overrides = {
      tokenOverridesVersion: 3,
      engineVersion: ENGINE_VERSION,
      namespace: "acme",
      primitives: {
        acme: { brand: { "600": { $type: "color", $value: parseHex("#5b3df5") } } },
      },
      overrides: {
        "color-mode": {
          light: {
            color: { action: { primary: { bg: { $type: "color", $value: "{acme.brand.600}" } } } },
          },
        },
      },
    };
    const write = (value: unknown) =>
      writeFileSync(join(root, "uiuxengine.tokens.json"), JSON.stringify(value));
    const withTokens = () => ({ ...config, tokens: "uiuxengine.tokens.json" });

    it("merges them into the manifest, recording the defaults", async () => {
      write(overrides);
      const { manifest, warnings } = await projectArtifacts(root, withTokens());
      expect(warnings).toEqual([]);
      const colors = manifest.tokens.collections.find(({ id }) => id === "color-mode");
      const bg = colors?.tokens.find(({ path }) => path === "color.action.primary.bg");
      expect(bg?.values.light).toEqual({ alias: "acme.brand.600" });
      expect(bg?.values.dark).toEqual({ alias: "palette.blue.600" });
      expect(bg?.defaults).toEqual({ light: { alias: "palette.blue.600" } });
      const fg = colors?.tokens.find(({ path }) => path === "color.action.primary.fg");
      expect(fg).not.toHaveProperty("defaults");
      const ids = manifest.tokens.collections.map(({ id }) => id);
      expect(ids.at(-1)).toBe("acme.primitives");
      const { manifest: plain } = await projectArtifacts(root, config);
      expect(manifest.tokens.hash).not.toBe(plain.tokens.hash);
    });

    it("puts their CSS first, and leaves a project without them as it was", async () => {
      write(overrides);
      const css = (await projectArtifacts(root, withTokens())).files.get(
        "src/uiuxengine/uiuxengine.css",
      );
      const plain = (await projectArtifacts(root, config)).files.get(
        "src/uiuxengine/uiuxengine.css",
      );
      const block =
        ':where(:root), [data-uiux-color-mode="light"] {\n  --uiux-color-action-primary-bg: var(--acme-brand-600);\n}';
      expect(css).toContain(":root {\n  --acme-brand-600: #5b3df5;\n}");
      expect(css?.indexOf(block)).toBeLessThan(css?.indexOf(".uiux-empty-state") ?? 0);
      expect(plain).not.toContain("--acme-brand-600");
      expect(css?.endsWith(plain?.slice(plain.indexOf("\n\n")) ?? "")).toBe(true);
    });

    it("fails closed on an invalid file, listing every issue", async () => {
      write({ ...overrides, namespace: "palette", overrides: { styles: {} } });
      await expect(projectArtifacts(root, withTokens())).rejects.toThrow(
        [
          "Invalid token overrides:",
          "  uiuxengine.tokens.json namespace: \"palette\" is a system token root, so it can't be a namespace. Rename the namespace in uiuxengine.tokens.json and in the ids of the project's components.",
          '  uiuxengine.tokens.json primitives.acme: Project primitives go in one group named after the namespace, "palette".',
          "  uiuxengine.tokens.json overrides.styles: Only color-mode, theme and density can be overridden.",
        ].join("\n"),
      );
      writeFileSync(join(root, "uiuxengine.tokens.json"), "{");
      await expect(projectArtifacts(root, withTokens())).rejects.toThrow(
        "uiuxengine.tokens.json can't be read",
      );
    });

    it("returns warnings, such as contrast below AA", async () => {
      const pale = structuredClone(overrides);
      pale.primitives.acme.brand["600"].$value = parseHex("#c9c2ff");
      write(pale);
      const { warnings } = await generate(root, withTokens(), { check: true });
      expect(warnings[0]).toMatch(
        /^uiuxengine\.tokens\.json overrides\.color-mode\.light: color\.action\.primary\.fg on color\.action\.primary\.bg is 1\.\d\d:1/,
      );
    });
  });

  it("rejects a project set that redefines an installed block's id", async () => {
    const clash: DefinitionSet = {
      namespace: "uiux",
      components: acme.components.map(({ design }) => ({
        contract: { ...noticeContract, id: "uiux.empty-state" },
        design: { ...design, component: "uiux.empty-state" },
      })),
    };
    await expect(projectArtifacts(root, { ...config, sets: [clash] })).rejects.toThrow(
      "uiux.empty-state",
    );
  });
});

describe("loadConfig", () => {
  it("reads uiuxengine.config.ts, with defaults for what it leaves out", async () => {
    const project = mkdtempSync(join(here, "../node_modules/.cache/config-"));
    try {
      writeFileSync(
        join(project, "uiuxengine.config.ts"),
        'export default { blocks: "app/blocks" };\n',
      );
      expect(await loadConfig(project)).toEqual({
        blocks: "app/blocks",
        output: "src/uiuxengine",
        registry: undefined,
        sets: [],
        tokens: undefined,
      });
    } finally {
      rmSync(project, { recursive: true, force: true });
    }
  });

  it.each([
    ["blocks", '"../shared"', 'blocks "../shared" is outside the project.'],
    ["output", '"/tmp/engine"', 'output "/tmp/engine" is outside the project.'],
    ["output", '"."', 'output "." is outside the project.'],
    [
      "tokens",
      '"../uiuxengine.tokens.json"',
      'tokens "../uiuxengine.tokens.json" is outside the project.',
    ],
  ])("refuses a %s path of %s", async (key, value, message) => {
    const project = mkdtempSync(join(here, "../node_modules/.cache/config-"));
    try {
      writeFileSync(
        join(project, "uiuxengine.config.ts"),
        `export default { ${key}: ${value} };\n`,
      );
      await expect(loadConfig(project)).rejects.toThrow(message);
    } finally {
      rmSync(project, { recursive: true, force: true });
    }
  });
});

describe("projectPath", () => {
  it("resolves a path inside the project, and refuses one that leaves it", () => {
    expect(projectPath("/work/app", "theme/tokens.json", "tokens")).toBe(
      "/work/app/theme/tokens.json",
    );
    expect(() => projectPath("/work/app", "../tokens.json", "tokens")).toThrow(
      'tokens "../tokens.json" is outside the project.',
    );
  });
});
