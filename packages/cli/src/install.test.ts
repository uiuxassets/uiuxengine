import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buttonContract, buttonDesign } from "@uiuxengine/components";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ResolvedConfig } from "./config.ts";
import { add, upgrade } from "./install.ts";
import { readLockfile } from "./lockfile.ts";
import { buildRegistryItem, fileHash, itemHash, type RegistryItem } from "./registry-item.ts";

const config: ResolvedConfig = {
  blocks: "src/blocks",
  output: "src/uiuxengine",
  registry: "registry",
  sets: [],
  tokens: undefined,
};

const v1 = {
  "button.contract.ts": "export const contract = 1;\n",
  "button.design.ts": "export const design = 1;\n",
  "button.tsx": 'import { useComponent } from "@uiuxengine/react";\nexport const view = 1;\n',
};

let root: string;

function publish(files: Record<string, string>, engine = "^0.1.0", version = "0.1.0"): void {
  const item = buildRegistryItem(
    {
      folder: "button",
      title: "Button",
      license: "MIT",
      access: "free",
      contract: { ...buttonContract, version },
      design: buttonDesign,
    },
    { files, engineRange: engine },
  );
  mkdirSync(join(root, "registry"), { recursive: true });
  writeFileSync(join(root, "registry/button.json"), JSON.stringify(item));
}

/** Makes the published item require other items. */
function requireItems(...names: string[]): void {
  const path = join(root, "registry/button.json");
  const item = JSON.parse(readFileSync(path, "utf8")) as RegistryItem;
  item.requires = names;
  item.hash = itemHash(item);
  writeFileSync(path, JSON.stringify(item));
}

const file = (name: string) => join(root, "src/blocks/button", name);
const read = (name: string) => readFileSync(file(name), "utf8");
const statuses = (report: { files: { path: string; status: string }[] }) =>
  Object.fromEntries(report.files.map(({ path, status }) => [path.split("/").pop(), status]));

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "engine-cli-"));
  mkdirSync(join(root, "node_modules/@uiuxengine/core"), { recursive: true });
  writeFileSync(
    join(root, "node_modules/@uiuxengine/core/package.json"),
    JSON.stringify({ version: "0.1.2" }),
  );
  writeFileSync(
    join(root, "package.json"),
    JSON.stringify({ dependencies: { "@uiuxengine/core": "0.1.2" } }),
  );
  publish(v1);
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("add", () => {
  it("copies the files and records their hashes, the source and the Engine version", async () => {
    const report = await add(root, config, "button");
    expect(statuses(report)).toEqual({
      "button.contract.ts": "added",
      "button.design.ts": "added",
      "button.tsx": "added",
    });
    expect(report.missingDependencies).toEqual(["@uiuxengine/react"]);
    expect(read("button.tsx")).toBe(v1["button.tsx"]);
    const locked = readLockfile(root).items["uiux.button"];
    expect(locked).toMatchObject({
      name: "button",
      version: "0.1.0",
      source: "registry/button.json",
      engineVersion: "0.1.2",
      contract: "src/blocks/button/button.contract.ts",
      design: "src/blocks/button/button.design.ts",
    });
    expect(locked?.files["src/blocks/button/button.tsx"]).toBe(fileHash(v1["button.tsx"]));
    expect(JSON.parse(readFileSync(join(root, "uiuxengine.lock.json"), "utf8")).lockVersion).toBe(
      2,
    );
  });

  it("refuses an item whose Engine range excludes the project's Engine", async () => {
    publish(v1, "^0.2.0");
    await expect(add(root, config, "button")).rejects.toThrow(
      "uiux.button 0.1.0 needs Engine ^0.2.0; this project has 0.1.2.",
    );
    expect(readLockfile(root).items).toEqual({});
  });

  it("refuses an item that requires an item the project hasn't installed", async () => {
    requireItems("card");
    await expect(add(root, config, "button")).rejects.toThrow(
      "uiux.button needs card. Add them first.",
    );
    expect(readLockfile(root).items).toEqual({});
  });

  it("refuses an item that is installed already", async () => {
    await add(root, config, "button");
    await expect(add(root, config, "button")).rejects.toThrow("installed already");
  });

  it("writes nothing when a file exists with other content", async () => {
    mkdirSync(join(root, "src/blocks/button"), { recursive: true });
    writeFileSync(file("button.tsx"), "mine\n");
    await expect(add(root, config, "button")).rejects.toThrow("src/blocks/button/button.tsx");
    expect(read("button.tsx")).toBe("mine\n");
    expect(() => read("button.contract.ts")).toThrow();
  });

  it("refuses an item format it doesn't know", async () => {
    writeFileSync(join(root, "registry/button.json"), JSON.stringify({ itemFormat: 2 }));
    await expect(add(root, config, "button")).rejects.toThrow(
      "it is in item format 2; this CLI reads item format 3",
    );
  });

  it("reads items from a localhost URL", async () => {
    const body = readFileSync(join(root, "registry/button.json"), "utf8");
    const server = createServer((request, response) => {
      response.writeHead(request.url === "/r/button.json" ? 200 : 404).end(body);
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const { port } = server.address() as AddressInfo;
    try {
      const registry = `http://127.0.0.1:${port}/r`;
      await add(root, config, "button", { registry });
      expect(readLockfile(root).items["uiux.button"]?.source).toBe(`${registry}/button.json`);
    } finally {
      server.close();
    }
  });

  it("reads the release snapshot of the project's Engine when nothing names a registry", async () => {
    const body = readFileSync(join(root, "registry/button.json"), "utf8");
    const requested: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      requested.push(url);
      return new Response(body);
    });
    try {
      const unset = { ...config, registry: undefined };
      await add(root, unset, "button");
      writeFileSync(
        join(root, "node_modules/@uiuxengine/core/package.json"),
        JSON.stringify({ version: "0.1.3" }),
      );
      await upgrade(root, unset, "button");
      expect(requested).toEqual([
        "https://uiuxengine.com/r/v/0.1.2/button.json",
        "https://uiuxengine.com/r/v/0.1.3/button.json",
      ]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("registry content", () => {
  const item = () => JSON.parse(readFileSync(join(root, "registry/button.json"), "utf8"));

  it("writes nothing for an item that fails its checks", async () => {
    const tampered = item();
    tampered.files[0].path = "../../../escape.ts";
    writeFileSync(join(root, "registry/button.json"), JSON.stringify(tampered));
    await expect(add(root, config, "button")).rejects.toThrow("isn't an Engine item");
    expect(() => readFileSync(join(root, "uiuxengine.lock.json"))).toThrow();
    expect(() => read("button.tsx")).toThrow();
  });

  it("refuses names that aren't item names", async () => {
    await expect(add(root, config, "../registry/button")).rejects.toThrow("isn't an item name");
  });

  it("refuses invalid JSON and plain HTTP to other machines", async () => {
    writeFileSync(join(root, "registry/button.json"), "{");
    await expect(add(root, config, "button")).rejects.toThrow("isn't valid JSON");
    await expect(
      add(root, config, "button", { registry: "http://registry.example.com/r" }),
    ).rejects.toThrow("isn't HTTPS");
  });

  it("refuses a redirect away from HTTPS and reports bad statuses", async () => {
    const server = createServer((request, response) => {
      if (request.url === "/r/button.json") {
        response.writeHead(302, { Location: "http://127.0.0.2:9/button.json" }).end();
      } else response.writeHead(404).end();
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const { port } = server.address() as AddressInfo;
    try {
      await expect(
        add(root, config, "button", { registry: `http://127.0.0.1:${port}/r` }),
      ).rejects.toThrow(/isn't HTTPS|failed/);
      await expect(
        add(root, config, "button", { registry: `http://127.0.0.1:${port}/other` }),
      ).rejects.toThrow("answered 404");
    } finally {
      server.close();
    }
  });

  it("refuses a lockfile that lists files outside the project", async () => {
    await add(root, config, "button");
    const lock = JSON.parse(readFileSync(join(root, "uiuxengine.lock.json"), "utf8"));
    lock.items["uiux.button"].files["../outside.ts"] = "0".repeat(64);
    writeFileSync(join(root, "uiuxengine.lock.json"), JSON.stringify(lock));
    await expect(upgrade(root, config, "button")).rejects.toThrow(
      "uiuxengine.lock.json lists ../outside.ts, which is outside the project.",
    );
  });

  it("refuses a lockfile in another version or with fields it doesn't know", async () => {
    await add(root, config, "button");
    const path = join(root, "uiuxengine.lock.json");
    const lock = JSON.parse(readFileSync(path, "utf8"));
    const locked = lock.items["uiux.button"];
    const { engineVersion, ...rest } = locked;
    const withItem = (item: object) => ({ ...lock, items: { "uiux.button": item } });
    for (const [value, message] of [
      [{ ...lock, lockVersion: 1 }, "has lockVersion 1; this CLI reads 2"],
      [{ ...lock, registry: "x" }, "has registry, which isn't a field of lockVersion 2"],
      [withItem({ ...rest, engine: engineVersion }), "has items.uiux.button.engine, which isn't"],
      [withItem({ ...locked, engine: engineVersion }), "has items.uiux.button.engine, which isn't"],
      [withItem({ ...locked, note: "x" }), "has items.uiux.button.note, which isn't"],
      [withItem(rest), "has no items.uiux.button.engineVersion"],
    ] as const) {
      writeFileSync(path, JSON.stringify(value));
      expect(() => readLockfile(root), message).toThrow(message);
    }
  });
});

describe("upgrade", () => {
  beforeEach(async () => {
    await add(root, config, "button");
  });

  it("updates untouched files, keeps edits the item doesn't touch, and reports conflicts", async () => {
    writeFileSync(file("button.design.ts"), "export const design = 'mine';\n");
    writeFileSync(file("button.tsx"), "export const view = 'mine';\n");
    publish(
      {
        "button.contract.ts": "export const contract = 2;\n",
        "button.design.ts": v1["button.design.ts"],
        "button.tsx": "export const view = 2;\n",
      },
      "^0.1.0",
      "0.2.0",
    );
    const report = await upgrade(root, config, "button");
    expect(report.from).toBe("0.1.0");
    expect(report.version).toBe("0.2.0");
    expect(statuses(report)).toEqual({
      "button.contract.ts": "updated",
      "button.design.ts": "kept",
      "button.tsx": "conflict",
    });
    expect(read("button.contract.ts")).toBe("export const contract = 2;\n");
    expect(read("button.design.ts")).toBe("export const design = 'mine';\n");
    expect(read("button.tsx")).toBe("export const view = 'mine';\n");
    const locked = readLockfile(root).items["uiux.button"];
    expect(locked?.version).toBe("0.2.0");
    expect(locked?.files["src/blocks/button/button.contract.ts"]).toBe(
      fileHash("export const contract = 2;\n"),
    );
    expect(locked?.files["src/blocks/button/button.tsx"]).toBe(fileHash(v1["button.tsx"]));

    const again = await upgrade(root, config, "uiux.button");
    expect(statuses(again)["button.tsx"]).toBe("conflict");
    const resolved = await upgrade(root, config, "button", {
      overwrite: ["src/blocks/button/button.tsx"],
    });
    expect(statuses(resolved)["button.tsx"]).toBe("overwritten");
    expect(read("button.tsx")).toBe("export const view = 2;\n");
  });

  it("adds new files and removes untouched files the item dropped", async () => {
    const { "button.tsx": _view, ...rest } = v1;
    publish({ ...rest, "button.view.tsx": "export const view = 2;\n" });
    const report = await upgrade(root, config, "button");
    expect(statuses(report)).toMatchObject({ "button.view.tsx": "added", "button.tsx": "removed" });
    expect(() => read("button.tsx")).toThrow();
    expect(Object.keys(readLockfile(root).items["uiux.button"]?.files ?? {})).not.toContain(
      "src/blocks/button/button.tsx",
    );
  });

  it("refuses an Engine the new version doesn't support, and changes nothing", async () => {
    publish({ ...v1, "button.tsx": "export const view = 2;\n" }, "^0.2.0");
    const before = readFileSync(join(root, "uiuxengine.lock.json"), "utf8");
    await expect(upgrade(root, config, "button")).rejects.toThrow("needs Engine ^0.2.0");
    expect(read("button.tsx")).toBe(v1["button.tsx"]);
    expect(readFileSync(join(root, "uiuxengine.lock.json"), "utf8")).toBe(before);
  });

  it("refuses an item that isn't installed", async () => {
    await expect(upgrade(root, config, "card")).rejects.toThrow('"card" isn\'t installed');
  });

  it("refuses a new version that requires an item the project hasn't installed", async () => {
    publish({ ...v1, "button.tsx": "export const view = 2;\n" }, "^0.1.0", "0.2.0");
    requireItems("card");
    const before = readFileSync(join(root, "uiuxengine.lock.json"), "utf8");
    await expect(upgrade(root, config, "button")).rejects.toThrow(
      "uiux.button needs card. Add them first.",
    );
    expect(read("button.tsx")).toBe(v1["button.tsx"]);
    expect(readFileSync(join(root, "uiuxengine.lock.json"), "utf8")).toBe(before);
  });

  it("never goes back to an older version, unless told to", async () => {
    publish({ ...v1, "button.tsx": "export const view = 2;\n" }, "^0.1.0", "0.2.0");
    await upgrade(root, config, "button");
    // The older version doesn't fit this Engine either, which isn't worth an error.
    publish(v1, "^0.0.9");
    const before = readFileSync(join(root, "uiuxengine.lock.json"), "utf8");
    const kept = await upgrade(root, config, "button");
    expect(kept).toMatchObject({ version: "0.2.0", offered: "0.1.0", files: [] });
    expect(kept.from).toBeUndefined();
    expect(read("button.tsx")).toBe("export const view = 2;\n");
    expect(readFileSync(join(root, "uiuxengine.lock.json"), "utf8")).toBe(before);

    publish(v1);
    const back = await upgrade(root, config, "button", { allowOlder: true });
    expect(back).toMatchObject({ version: "0.1.0", from: "0.2.0" });
    expect(back.offered).toBeUndefined();
    expect(statuses(back)["button.tsx"]).toBe("updated");
    expect(readLockfile(root).items["uiux.button"]?.version).toBe("0.1.0");
  });
});
