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
      "engine.button",
      "engine.input",
      "engine.menu-item",
      "engine.menu",
      "engine.option",
      "engine.select",
      "engine.checkbox",
      "engine.segment",
      "engine.segmented-control",
      "engine.tab",
      "engine.tab-list",
      "engine.field",
      "engine.toolbar",
      "engine.tab-panel",
      "engine.dialog",
      "engine.splitter",
      "engine.link",
      "engine.link-button",
      "engine.empty-state",
      "acme.notice",
    ]);
  });

  it("emits CSS for blocks and the project's components, not the Engine's", async () => {
    const { files } = await projectArtifacts(root, config);
    const css = files.get("src/engine/engine.css") ?? "";
    expect(css).toContain(".ue-empty-state");
    expect(css).toContain(".ue-acme_notice");
    expect(css).not.toContain(".ue-button");
  });

  it("follows edits to the installed definition", async () => {
    const contract = join(root, "src/blocks/empty-state/empty-state.contract.ts");
    const original = readFileSync(contract, "utf8");
    writeFileSync(contract, original.replace("maxLength: 60", "maxLength: 80"));
    try {
      const { manifest } = await projectArtifacts(root, config);
      const block = manifest.components.find(({ id }) => id === "engine.empty-state");
      expect(block?.contract.props.title).toMatchObject({ maxLength: 80 });
    } finally {
      writeFileSync(contract, original);
    }
  });

  it("writes deterministic files once, and --check finds them current", async () => {
    const first = await generate(root, config);
    expect(first.written).toEqual(["src/engine/engine.manifest.json", "src/engine/engine.css"]);
    const bytes = readFileSync(join(root, "src/engine/engine.manifest.json"), "utf8");
    expect((await generate(root, config)).written).toEqual([]);
    expect(readFileSync(join(root, "src/engine/engine.manifest.json"), "utf8")).toBe(bytes);
    expect((await generate(root, config, { check: true })).stale).toEqual([]);
    writeFileSync(join(root, "src/engine/engine.css"), "stale");
    expect((await generate(root, config, { check: true })).stale).toEqual([
      "src/engine/engine.css",
    ]);
  });

  describe("with token overrides", () => {
    const overrides = {
      format: 1,
      engine: ENGINE_VERSION,
      namespace: "acme",
      primitives: {
        acme: { brand: { "600": { $type: "color", $value: parseHex("#5b3df5") } } },
      },
      overrides: {
        theme: {
          light: {
            color: { action: { primary: { bg: { $type: "color", $value: "{acme.brand.600}" } } } },
          },
        },
      },
    };
    const write = (value: unknown) =>
      writeFileSync(join(root, "engine.tokens.json"), JSON.stringify(value));
    const withTokens = () => ({ ...config, tokens: "engine.tokens.json" });

    it("merges them into the manifest, recording the defaults", async () => {
      write(overrides);
      const { manifest, warnings } = await projectArtifacts(root, withTokens());
      expect(warnings).toEqual([]);
      const theme = manifest.tokens.collections.find(({ id }) => id === "theme");
      const bg = theme?.tokens.find(({ path }) => path === "color.action.primary.bg");
      expect(bg?.values.light).toEqual({ alias: "acme.brand.600" });
      expect(bg?.values.dark).toEqual({ alias: "palette.blue.600" });
      expect(bg?.defaults).toEqual({ light: { alias: "palette.blue.600" } });
      const fg = theme?.tokens.find(({ path }) => path === "color.action.primary.fg");
      expect(fg).not.toHaveProperty("defaults");
      const ids = manifest.tokens.collections.map(({ id }) => id);
      expect(ids.at(-1)).toBe("acme.primitives");
      const { manifest: plain } = await projectArtifacts(root, config);
      expect(manifest.tokens.hash).not.toBe(plain.tokens.hash);
    });

    it("puts their CSS first, and leaves a project without them as it was", async () => {
      write(overrides);
      const css = (await projectArtifacts(root, withTokens())).files.get("src/engine/engine.css");
      const plain = (await projectArtifacts(root, config)).files.get("src/engine/engine.css");
      const block =
        ':where(:root), [data-theme="light"] {\n  --ue-color-action-primary-bg: var(--ue-acme-brand-600);\n}';
      expect(css).toContain(":root {\n  --ue-acme-brand-600: #5b3df5;\n}");
      expect(css?.indexOf(block)).toBeLessThan(css?.indexOf(".ue-empty-state") ?? 0);
      expect(plain).not.toContain("--ue-acme-brand-600");
      expect(css?.endsWith(plain?.slice(plain.indexOf("\n\n")) ?? "")).toBe(true);
    });

    it("fails closed on an invalid file, listing every issue", async () => {
      write({ ...overrides, namespace: "palette", overrides: { styles: {} } });
      await expect(projectArtifacts(root, withTokens())).rejects.toThrow(
        [
          "Invalid token overrides:",
          '  engine.tokens.json namespace: "palette" is an Engine token root. Use the project\'s own namespace.',
          '  engine.tokens.json primitives.acme: Project primitives go in one group named after the namespace, "palette".',
          "  engine.tokens.json overrides.styles: Only theme and density can be overridden.",
        ].join("\n"),
      );
      writeFileSync(join(root, "engine.tokens.json"), "{");
      await expect(projectArtifacts(root, withTokens())).rejects.toThrow(
        "engine.tokens.json can't be read",
      );
    });

    it("returns warnings, such as contrast below AA", async () => {
      const pale = structuredClone(overrides);
      pale.primitives.acme.brand["600"].$value = parseHex("#c9c2ff");
      write(pale);
      const { warnings } = await generate(root, withTokens(), { check: true });
      expect(warnings[0]).toMatch(
        /^engine\.tokens\.json overrides\.theme\.light: color\.action\.primary\.fg on color\.action\.primary\.bg is 1\.\d\d:1/,
      );
    });
  });

  it("rejects a project set that redefines an installed block's id", async () => {
    const clash: DefinitionSet = {
      namespace: "engine",
      components: acme.components.map(({ design }) => ({
        contract: { ...noticeContract, id: "engine.empty-state" },
        design: { ...design, component: "engine.empty-state" },
      })),
    };
    await expect(projectArtifacts(root, { ...config, sets: [clash] })).rejects.toThrow(
      "engine.empty-state",
    );
  });
});

describe("loadConfig", () => {
  it("reads engine.config.ts, with defaults for what it leaves out", async () => {
    const project = mkdtempSync(join(here, "../node_modules/.cache/config-"));
    try {
      writeFileSync(
        join(project, "engine.config.ts"),
        'export default { blocks: "app/blocks" };\n',
      );
      expect(await loadConfig(project)).toEqual({
        blocks: "app/blocks",
        output: "src/engine",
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
    ["tokens", '"../engine.tokens.json"', 'tokens "../engine.tokens.json" is outside the project.'],
  ])("refuses a %s path of %s", async (key, value, message) => {
    const project = mkdtempSync(join(here, "../node_modules/.cache/config-"));
    try {
      writeFileSync(join(project, "engine.config.ts"), `export default { ${key}: ${value} };\n`);
      await expect(loadConfig(project)).rejects.toThrow(message);
    } finally {
      rmSync(project, { recursive: true, force: true });
    }
  });
});

describe("projectPath", () => {
  it("resolves a path inside the project, and refuses one that leaves it", () => {
    expect(projectPath("/work/app", "keys/icons.json", "--icon-keys")).toBe(
      "/work/app/keys/icons.json",
    );
    expect(() => projectPath("/work/app", "../icons.json", "--icon-keys")).toThrow(
      '--icon-keys "../icons.json" is outside the project.',
    );
  });
});
