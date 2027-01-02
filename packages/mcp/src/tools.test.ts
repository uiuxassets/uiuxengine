import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer as createHttpServer, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { add, itemHash, loadConfig, type RegistryItem, registryIndex } from "@uiuxengine/cli";
import { screenGuide } from "@uiuxengine/components";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { readProject } from "./project.ts";
import { createServer } from "./server.ts";
import { tools } from "./tools.ts";

const here = dirname(fileURLToPath(import.meta.url));
const registry = join(here, "../../../registry/generated");

/**
 * Projects inside this package's `node_modules`, so installed blocks resolve the workspace's
 * Engine. `fresh` has only the registry configured; `installed` also added the Empty State.
 */
let fresh: string;
let installed: string;

function project(): string {
  const cache = join(here, "../node_modules/.cache");
  mkdirSync(cache, { recursive: true });
  const root = mkdtempSync(join(cache, "project-"));
  writeFileSync(join(root, "package.json"), JSON.stringify({ type: "module" }));
  writeFileSync(
    join(root, "uiuxengine.config.ts"),
    `export default { registry: ${JSON.stringify(registry)} };\n`,
  );
  return root;
}

function run(root: string, name: string, args: Record<string, unknown> = {}) {
  const tool = tools.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(name);
  return readProject(root).then((state) => tool.run(state, args) as Record<string, unknown>);
}

/** Every file under a folder with its content hash. */
function snapshot(root: string): Record<string, string> {
  const files: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else
        files[relative(root, path)] = createHash("sha256").update(readFileSync(path)).digest("hex");
    }
  };
  walk(root);
  return files;
}

beforeAll(async () => {
  fresh = project();
  installed = project();
  await add(installed, await loadConfig(installed), "empty-state");
});

afterAll(() => {
  rmSync(fresh, { recursive: true, force: true });
  rmSync(installed, { recursive: true, force: true });
});

describe("list_definitions", () => {
  it("separates what the project has from what only its registry has", async () => {
    const before = (await run(fresh, "list_definitions")).definitions;
    expect(before).toEqual([
      expect.objectContaining({ id: "uiux.button", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.input", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.textarea", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.menu-item", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.menu", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.option", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.select", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.checkbox", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.segment", source: "npm", status: "installed" }),
      expect.objectContaining({
        id: "uiux.segmented-control",
        source: "npm",
        status: "installed",
      }),
      expect.objectContaining({ id: "uiux.field", source: "npm", status: "installed" }),
      expect.objectContaining({
        id: "uiux.link-button",
        source: "npm",
        status: "installed",
      }),
      expect.objectContaining({ id: "uiux.toolbar", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.code-block", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.link", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.badge", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.heading", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.text", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.stack", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.disclosure", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.dialog", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.nav-item", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.nav-group", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.nav", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.bar", source: "npm", status: "installed" }),
      expect.objectContaining({ id: "uiux.panel", source: "npm", status: "installed" }),
      expect.objectContaining({
        id: "uiux.empty-state",
        source: "registry",
        status: "available",
        access: "free",
        install: `npx @uiuxengine/cli add empty-state --registry ${registry}`,
      }),
    ]);
    const after = (await run(installed, "list_definitions")).definitions;
    expect(after).toEqual([
      expect.objectContaining({ id: "uiux.button", status: "installed" }),
      expect.objectContaining({ id: "uiux.input", status: "installed" }),
      expect.objectContaining({ id: "uiux.textarea", status: "installed" }),
      expect.objectContaining({ id: "uiux.menu-item", status: "installed" }),
      expect.objectContaining({ id: "uiux.menu", status: "installed" }),
      expect.objectContaining({ id: "uiux.option", status: "installed" }),
      expect.objectContaining({ id: "uiux.select", status: "installed" }),
      expect.objectContaining({ id: "uiux.checkbox", status: "installed" }),
      expect.objectContaining({ id: "uiux.segment", status: "installed" }),
      expect.objectContaining({ id: "uiux.segmented-control", status: "installed" }),
      expect.objectContaining({ id: "uiux.field", status: "installed" }),
      expect.objectContaining({ id: "uiux.link-button", status: "installed" }),
      expect.objectContaining({ id: "uiux.toolbar", status: "installed" }),
      expect.objectContaining({ id: "uiux.code-block", status: "installed" }),
      expect.objectContaining({ id: "uiux.link", status: "installed" }),
      expect.objectContaining({ id: "uiux.badge", status: "installed" }),
      expect.objectContaining({ id: "uiux.heading", status: "installed" }),
      expect.objectContaining({ id: "uiux.text", status: "installed" }),
      expect.objectContaining({ id: "uiux.stack", status: "installed" }),
      expect.objectContaining({ id: "uiux.disclosure", status: "installed" }),
      expect.objectContaining({ id: "uiux.dialog", status: "installed" }),
      expect.objectContaining({ id: "uiux.nav-item", status: "installed" }),
      expect.objectContaining({ id: "uiux.nav-group", status: "installed" }),
      expect.objectContaining({ id: "uiux.nav", status: "installed" }),
      expect.objectContaining({ id: "uiux.bar", status: "installed" }),
      expect.objectContaining({ id: "uiux.panel", status: "installed" }),
      expect.objectContaining({
        id: "uiux.empty-state",
        source: "registry",
        status: "installed",
      }),
    ]);
  });
});

describe("a registry's catalogue", () => {
  const install = "npx @uiuxengine/cli add test-panel --registry https://example.com/pro";
  let root: string;

  beforeAll(async () => {
    root = project();
    const folder = join(root, "registry");
    cpSync(registry, folder, { recursive: true });
    const { definitions, ...index } = JSON.parse(readFileSync(join(folder, "agents.json"), "utf8"));
    const [button] = definitions;
    const panel = {
      ...button,
      id: "uiux.test-panel",
      alias: undefined,
      source: "registry",
      access: "pro",
      install,
    };
    // An item the registry has itself is never replaced by what the catalogue says of it.
    const shadow = { ...panel, id: "uiux.empty-state" };
    writeFileSync(
      join(folder, "catalogue.json"),
      JSON.stringify({ ...index, definitions: [panel, shadow] }),
    );
    writeFileSync(join(root, "uiuxengine.config.ts"), 'export default { registry: "registry" };\n');
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("adds what another registry serves, marked Pro, with its own install command", async () => {
    const { definitions } = (await run(root, "list_definitions")) as {
      definitions: { id: string }[];
    };
    expect(definitions.filter(({ id }) => id === "uiux.test-panel")).toEqual([
      expect.objectContaining({ access: "pro", status: "available", install }),
    ]);
    expect(definitions.filter(({ id }) => id === "uiux.empty-state")).toEqual([
      expect.objectContaining({ access: "free" }),
    ]);
  });

  it("gives the definition, and says that installing it needs a membership", async () => {
    const definition = await run(root, "get_definition", { id: "uiux.test-panel" });
    expect(definition).toMatchObject({ status: "available", access: "pro", install });
    expect(definition.schema).toBeDefined();
    expect(definition.note).toContain("membership");
  });

  it("hints at it when a spec uses it", async () => {
    const spec = { component: "uiux.test-panel" };
    expect(await run(root, "validate_spec", { spec })).toMatchObject({
      ok: false,
      issues: [{ code: "unknown_component", hint: `A Pro block: ${install}` }],
    });
  });
});

describe("get_definition", () => {
  it("returns the installed definition by alias, with its edits", async () => {
    const definition = await run(installed, "get_definition", { id: "empty-state" });
    expect(definition).toMatchObject({
      id: "uiux.empty-state",
      status: "installed",
      className: "uiux-empty-state",
      installedVersion: "0.2.0",
      editedFiles: [],
    });
    const file = join(installed, "src/blocks/empty-state/empty-state.tsx");
    const original = readFileSync(file, "utf8");
    writeFileSync(file, `${original}// edited\n`);
    try {
      expect(await run(installed, "get_definition", { id: "uiux.empty-state" })).toMatchObject({
        editedFiles: ["src/blocks/empty-state/empty-state.tsx"],
      });
    } finally {
      writeFileSync(file, original);
    }
  });

  it("describes an available definition from the registry's agent index, and says to install it", async () => {
    const definition = await run(fresh, "get_definition", { id: "uiux.empty-state" });
    expect(definition).toMatchObject({
      id: "uiux.empty-state",
      status: "available",
      example: { component: "uiux.empty-state" },
      install: `npx @uiuxengine/cli add empty-state --registry ${registry}`,
    });
    expect(definition.note).toContain("Install it");
  });

  it("gives a component's events with their payloads and the state a spec may set", async () => {
    const definition = await run(fresh, "get_definition", { id: "select" });
    expect(definition).toMatchObject({
      id: "uiux.select",
      events: [{ name: "valueChange" }, { name: "openChange" }],
      state: { properties: { value: {}, open: {} } },
    });
    const list = (await run(fresh, "list_definitions")).definitions as Record<string, unknown>[];
    expect(list.find((entry) => entry.id === "uiux.select")).not.toHaveProperty("events");
  });

  it("rejects an id neither has", async () => {
    await expect(run(fresh, "get_definition", { id: "acme.chart" })).rejects.toThrow("acme.chart");
  });
});

describe("registry items", () => {
  it("lists items with their installed state", async () => {
    expect((await run(fresh, "list_registry_items")).items).toEqual([
      expect.objectContaining({ name: "empty-state", status: "available" }),
    ]);
    expect((await run(installed, "list_registry_items")).items).toEqual([
      expect.objectContaining({
        name: "empty-state",
        status: "installed",
        installedVersion: "0.2.0",
        upgradeAvailable: false,
      }),
    ]);
  });

  it("are read without a credential, even when the person is signed in to the registry", async () => {
    const seen: IncomingHttpHeaders[] = [];
    const server = createHttpServer((request, response) => {
      seen.push(request.headers);
      const file = join(registry, (request.url ?? "").replace("/r/", ""));
      // A registry needn't have a catalogue, and this one doesn't.
      if (existsSync(file)) response.end(readFileSync(file));
      else response.writeHead(404).end();
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const location = `http://127.0.0.1:${(server.address() as AddressInfo).port}/r`;
    const home = join(fresh, "home");
    const file = join(home, "uiuxengine", "credentials.json");
    vi.stubEnv("XDG_CONFIG_HOME", home);
    vi.stubEnv("APPDATA", home);
    vi.stubEnv("UIUXENGINE_TOKEN", "ci-key");
    mkdirSync(dirname(file), { recursive: true });
    try {
      // The second file is one the CLI refuses to read, so reading it at all would fail.
      for (const content of [
        JSON.stringify({ credentialsVersion: 1, registries: { [`${location}/`]: { token: "t" } } }),
        "not a credentials file",
      ]) {
        writeFileSync(file, content);
        const state = await readProject(fresh, { registry: location });
        expect(state.registryProblem).toBeUndefined();
        expect(state.registry?.index.items).toHaveLength(1);
      }
      expect(seen).toHaveLength(6);
      for (const headers of seen) expect(headers.authorization).toBeUndefined();
    } finally {
      vi.unstubAllEnvs();
      rmSync(home, { recursive: true, force: true });
      server.closeAllConnections();
      server.close();
    }
  });

  it("gets an item's files and metadata", async () => {
    const item = await run(installed, "get_registry_item", { name: "empty-state" });
    expect(item).toMatchObject({
      name: "empty-state",
      id: "uiux.empty-state",
      license: "MIT",
      access: "free",
      status: "installed",
      editedFiles: [],
    });
    expect(item.dependencies).toContain("@uiuxengine/react");
  });

  it("reports an upgrade when the installable content differs, not when metadata does", async () => {
    const state = await readProject(installed);
    const original = JSON.parse(
      readFileSync(join(registry, "empty-state.json"), "utf8"),
    ) as RegistryItem;
    const list = tools.find(({ name }) => name === "list_registry_items");
    const upgradeAvailable = (change: Partial<RegistryItem>) => {
      const revised = { ...original, ...change };
      const index = registryIndex("test", "", [{ ...revised, hash: itemHash(revised) }]);
      const result = list?.run({ ...state, registry: { location: registry, index } }, {}) as {
        items: { upgradeAvailable?: boolean }[];
      };
      return result.items[0]?.upgradeAvailable;
    };
    expect(upgradeAvailable({})).toBe(false);
    expect(upgradeAvailable({ dependencies: [...original.dependencies, "clsx"] })).toBe(true);
    expect(upgradeAvailable({ icons: [] })).toBe(true);
    expect(upgradeAvailable({ icons: [], version: "0.0.1" })).toBe(false);
    expect(upgradeAvailable({ engineRange: "^9.0.0" })).toBe(false);
    expect(upgradeAvailable({ title: "Another title", access: "pro" })).toBe(false);
  });
});

describe("validate_spec", () => {
  it("accepts a valid spec, by full id or alias", async () => {
    const definition = await run(installed, "get_definition", { id: "uiux.empty-state" });
    expect(await run(installed, "validate_spec", { spec: definition.example })).toEqual({
      ok: true,
      components: ["uiux.empty-state"],
    });
    expect(
      await run(installed, "validate_spec", {
        spec: { component: "button", props: { label: "Go" } },
      }),
    ).toEqual({ ok: true, components: ["uiux.button"] });
  });

  it("accepts a menu, an input and a dialog a person opens, and rejects a tab list, which its contract keeps out of specs", async () => {
    for (const id of ["menu", "input", "dialog"]) {
      const definition = await run(installed, "get_definition", { id });
      expect(await run(installed, "validate_spec", { spec: definition.example })).toMatchObject({
        ok: true,
      });
    }
    const result = await run(installed, "validate_spec", { spec: { component: "tab-list" } });
    expect(result).toMatchObject({
      ok: false,
      issues: [{ code: "unknown_component", message: '"uiux.tab-list" can\'t be used in specs.' }],
    });
  });

  it("limits a dialog in an agent's spec, and not in a host's", async () => {
    const spec = { component: "dialog", props: { title: "Hi" }, state: { open: true } };
    expect(await run(installed, "validate_spec", { spec })).toMatchObject({
      ok: false,
      issues: [{ code: "constraint", path: "state.open" }],
    });
    expect(await run(installed, "validate_spec", { spec, author: "host" })).toMatchObject({
      ok: true,
    });
  });

  it("rejects unknown icons, and actions the host doesn't register", async () => {
    const spec = {
      component: "uiux.button",
      props: { label: "Go" },
      slots: { icon: { type: "icon", id: "not-an-icon" } },
      events: { press: { action: "analysis.run" } },
    };
    for (const actions of [undefined, [{ name: "other", allowAgent: true }]]) {
      const result = await run(installed, "validate_spec", { spec, actions });
      expect(result.ok).toBe(false);
      expect(result.issues).toEqual([
        expect.objectContaining({ code: "unknown_icon" }),
        expect.objectContaining({ code: "unknown_action" }),
      ]);
    }
  });

  it("lets an agent's spec bind only actions agents may cause, and a host's any", async () => {
    const spec = {
      component: "button",
      props: { label: "Delete" },
      events: { press: { action: "account.delete" } },
    };
    const actions = [{ name: "account.delete" }];
    expect(await run(installed, "validate_spec", { spec, actions })).toMatchObject({
      ok: false,
      issues: [{ code: "unknown_action", message: '"account.delete" is not a registered action.' }],
    });
    expect(await run(installed, "validate_spec", { spec, actions, author: "host" })).toMatchObject({
      ok: true,
    });
  });

  it("lets a link name only a destination the host registers for the author, never a URL", async () => {
    const link = (href: string) => ({ component: "link", props: { href, label: "Billing" } });
    const destinations = [{ name: "docs.home", allowAgent: true }, { name: "account.billing" }];
    const check = (href: string, author?: "host") =>
      run(installed, "validate_spec", {
        spec: link(href),
        destinations,
        ...(author ? { author } : {}),
      });
    expect(await check("docs.home")).toMatchObject({ ok: true });
    expect(await check("account.billing", "host")).toMatchObject({ ok: true });
    for (const href of ["account.billing", "https://example.com/"]) {
      expect(await check(href)).toMatchObject({
        ok: false,
        issues: [{ code: "unknown_destination", path: "props.href" }],
      });
    }
    expect(await run(installed, "validate_spec", { spec: link("docs.home") })).toMatchObject({
      ok: false,
      issues: [{ code: "unknown_destination" }],
    });
    await expect(
      run(installed, "validate_spec", { spec: link("docs.home"), destinations: [{}] }),
    ).rejects.toThrow("destinations.0 must be an object with a name.");
  });

  it("checks that an event's payload fits the action it's bound to", async () => {
    const spec = {
      component: "input",
      props: { accessibleLabel: "Name" },
      events: { valueCommit: { action: "profile.rename" } },
    };
    const action = (payload: unknown) => [{ name: "profile.rename", allowAgent: true, payload }];
    expect(
      await run(installed, "validate_spec", { spec, actions: action({ value: { kind: "text" } }) }),
    ).toMatchObject({ ok: true });
    expect(
      await run(installed, "validate_spec", {
        spec,
        actions: action({ value: { kind: "number" } }),
      }),
    ).toMatchObject({ ok: false, issues: [{ code: "invalid_payload" }] });
    await expect(
      run(installed, "validate_spec", { spec, actions: action({ value: { kind: "enum" } }) }),
    ).rejects.toThrow("actions.0.payload.value must be a field in the prop vocabulary");
  });

  it("rejects a definition the project hasn't installed, and says how to get it", async () => {
    const result = await run(fresh, "validate_spec", {
      spec: { component: "uiux.empty-state", props: { title: "Nothing yet" } },
    });
    expect(result).toMatchObject({
      ok: false,
      issues: [
        {
          code: "unknown_component",
          hint: `Available in the registry: npx @uiuxengine/cli add empty-state --registry ${registry}`,
        },
      ],
    });
  });
});

describe("the server", () => {
  async function connect(root: string) {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await createServer({ root, version: "0.0.0" }).connect(serverTransport);
    const client = new Client({ name: "test", version: "0.0.0" });
    await client.connect(clientTransport);
    return client;
  }

  it("offers only read-only tools", async () => {
    const client = await connect(installed);
    const { tools: listed } = await client.listTools();
    expect(listed.map(({ name }) => name)).toEqual(tools.map(({ name }) => name));
    for (const tool of listed) {
      expect(tool.annotations).toMatchObject({ readOnlyHint: true, openWorldHint: false });
    }
    await client.close();
  });

  it("answers tool calls, and reports errors as tool errors", async () => {
    const client = await connect(installed);
    const result = await client.callTool({
      name: "validate_spec",
      arguments: { spec: { component: "button", props: { label: "Go" } } },
    });
    expect(result.structuredContent).toEqual({ ok: true, components: ["uiux.button"] });
    const missing = await client.callTool({ name: "get_registry_item", arguments: { name: "x" } });
    expect(missing.isError).toBe(true);
    await client.close();
  });

  it("gives a screen guide whose examples are valid, with icons that exist", async () => {
    const client = await connect(installed);
    const guide = await client.callTool({ name: "get_screen_guide", arguments: {} });
    expect(guide.structuredContent).toEqual(screenGuide);
    for (const { spec } of screenGuide.examples) {
      const result = await client.callTool({ name: "validate_spec", arguments: { spec } });
      expect(result.structuredContent).toMatchObject({ ok: true });
    }
    await client.close();
  });

  it("changes no file in the project, whatever it is asked", async () => {
    const before = snapshot(installed);
    const client = await connect(installed);
    const calls: Record<string, Record<string, unknown>> = {
      list_definitions: {},
      get_definition: { id: "uiux.empty-state" },
      list_registry_items: {},
      get_registry_item: { name: "empty-state" },
      validate_spec: { spec: { component: "uiux.empty-state", props: { title: "Hi" } } },
    };
    for (const { name } of tools) {
      const result = await client.callTool({ name, arguments: calls[name] ?? {} });
      expect(result.isError ?? false).toBe(false);
    }
    await client.close();
    expect(snapshot(installed)).toEqual(before);
  });
});
