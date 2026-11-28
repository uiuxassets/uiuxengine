import { buttonContract, buttonDesign } from "@uiuxengine/components";
import { describe, expect, it } from "vitest";
import { buildRegistryItem, type RegistryEntry, registryIndex } from "./registry-item.ts";

const entry: RegistryEntry = {
  folder: "button",
  title: "Button",
  license: "MIT",
  access: "free",
  contract: buttonContract,
  design: buttonDesign,
};

const files = {
  "button.contract.ts": 'import { defineContract } from "@uiuxengine/core";\n',
  "button.design.ts": 'import { token } from "@uiuxengine/core";\n',
  "button.tsx":
    'import type { ReactNode } from "react";\nimport { useComponent } from "@uiuxengine/react/runtime";\nimport "./local.ts";\nimport { readFile } from "node:fs";\n',
};

const build = (overrides: Partial<RegistryEntry> = {}, content: Record<string, string> = files) =>
  buildRegistryItem({ ...entry, ...overrides }, { files: content, engine: "^0.1.0" });

describe("buildRegistryItem", () => {
  it("lists the packages the files import, by package name", () => {
    expect(build().dependencies).toEqual(["@uiuxengine/core", "@uiuxengine/react", "react"]);
  });

  it("takes identity and version from the contract, and icons from the design", () => {
    const { meta, name, description } = build();
    expect(name).toBe("button");
    expect(meta.id).toBe("engine.button");
    expect(meta.version).toBe(buttonContract.version);
    expect(description).toBe(buttonContract.description);
    expect(meta.icons).toContain("spinner");
    expect(meta.contract).toBe("button.contract.ts");
  });

  it("places files under the block's folder", () => {
    expect(build().files.map(({ path, target }) => [path, target])).toEqual([
      ["blocks/button/button.contract.ts", "src/blocks/button/button.contract.ts"],
      ["blocks/button/button.design.ts", "src/blocks/button/button.design.ts"],
      ["blocks/button/button.tsx", "src/blocks/button/button.tsx"],
    ]);
  });

  it("hashes content, and not access", () => {
    const free = build();
    expect(build({ access: "pro" }).meta.hash).toBe(free.meta.hash);
    expect(build().meta.hash).toBe(free.meta.hash);
    expect(build({}, { ...files, "button.tsx": "// edited\n" }).meta.hash).not.toBe(free.meta.hash);
    expect(build({ license: "Commercial" }).meta.hash).not.toBe(free.meta.hash);
  });

  it("requires the contract and design files", () => {
    const { "button.design.ts": _design, ...rest } = files;
    expect(() => build({}, rest)).toThrow("The button block has no button.design.ts.");
  });

  it("rejects a design for another component", () => {
    expect(() => build({ design: { ...buttonDesign, component: "engine.other" } })).toThrow(
      "The button design is for engine.other, not engine.button.",
    );
  });
});

describe("registryIndex", () => {
  it("lists items without file contents", () => {
    const index = registryIndex("engine", "https://example.com", [build()]);
    expect(index.items[0]?.files[0]).toEqual({
      path: "blocks/button/button.contract.ts",
      type: "registry:file",
      target: "src/blocks/button/button.contract.ts",
    });
    expect(index.items[0]?.meta.hash).toBe(build().meta.hash);
  });
});
