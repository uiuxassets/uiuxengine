import { buttonContract, buttonDesign } from "@uiuxengine/components";
import { describe, expect, it } from "vitest";
import {
  buildRegistryItem,
  INDEX_SCHEMA_URL,
  ITEM_SCHEMA_URL,
  type ItemContent,
  itemHash,
  type RegistryEntry,
  registryIndex,
} from "./registry-item.ts";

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
  buildRegistryItem({ ...entry, ...overrides }, { files: content, engineRange: "^0.1.0" });

/** The hash test vector in the registry format guide. Another implementation must match it. */
const vector: ItemContent = {
  kind: "block",
  name: "notice",
  id: "acme.notice",
  version: "1.0.0",
  license: "MIT",
  dependencies: ["react", "@uiuxengine/react"],
  requires: [],
  icons: ["info"],
  definition: { contract: "notice.contract.ts", design: "notice.design.ts" },
  files: [
    { path: "notice.tsx", content: "export const Notice = () => null;\n" },
    { path: "notice.contract.ts", content: "export const contract = {};\n" },
    { path: "notice.design.ts", content: "export const design = {};\n" },
  ],
};

describe("buildRegistryItem", () => {
  it("lists the packages the files import, by package name", () => {
    expect(build().dependencies).toEqual(["@uiuxengine/core", "@uiuxengine/react", "react"]);
  });

  it("sees single quotes, side-effect imports, re-exports and dynamic imports", () => {
    const content = {
      ...files,
      "button.tsx": [
        "import { clsx } from 'clsx';",
        "import 'reset-css';",
        'import"@acme/polyfill";',
        'export { format } from "date-fns/format";',
        "const chart = await import( 'chart.js/auto' );",
        'const local = import("./local.ts");',
      ].join("\n"),
    };
    expect(build({}, content).dependencies).toEqual([
      "@acme/polyfill",
      "@uiuxengine/core",
      "chart.js",
      "clsx",
      "date-fns",
      "reset-css",
    ]);
  });

  it("takes identity and version from the contract, and icons from the design", () => {
    const item = build();
    expect(item).toMatchObject({
      $schema: ITEM_SCHEMA_URL,
      itemFormat: 3,
      kind: "block",
      name: "button",
      id: "uiux.button",
      version: buttonContract.version,
      description: buttonContract.description,
      definition: { contract: "button.contract.ts", design: "button.design.ts" },
    });
    expect(item.icons).toContain("spinner");
  });

  it("lists files by their path in the block's folder", () => {
    expect(build().files.map(({ path }) => path)).toEqual([
      "button.contract.ts",
      "button.design.ts",
      "button.tsx",
    ]);
  });

  it("requires the contract and design files", () => {
    const { "button.design.ts": _design, ...rest } = files;
    expect(() => build({}, rest)).toThrow("The button block has no button.design.ts.");
  });

  it("rejects a design for another component", () => {
    expect(() => build({ design: { ...buttonDesign, component: "uiux.other" } })).toThrow(
      "The button design is for uiux.other, not uiux.button.",
    );
  });
});

describe("itemHash", () => {
  it("matches the test vector in the registry format guide", () => {
    expect(itemHash(vector)).toBe(
      "9622017af78ed67046cd06438f40b33a0f053b5ec84a6ff9dfb900f46d741de9",
    );
  });

  it("doesn't depend on the order of lists or files", () => {
    expect(
      itemHash({
        ...vector,
        dependencies: [...vector.dependencies].reverse(),
        files: [...vector.files].reverse(),
      }),
    ).toBe(itemHash(vector));
  });

  it("covers what a project receives", () => {
    const changed: Partial<ItemContent>[] = [
      { name: "other" },
      { id: "acme.other" },
      { version: "1.0.1" },
      { license: "Apache-2.0" },
      { dependencies: ["react"] },
      { requires: ["card"] },
      { icons: ["warning"] },
      { definition: { contract: "notice.tsx", design: "notice.design.ts" } },
      { files: vector.files.map((file, index) => (index ? file : { ...file, content: "x" })) },
    ];
    for (const change of changed) {
      expect(itemHash({ ...vector, ...change }), JSON.stringify(change)).not.toBe(itemHash(vector));
    }
  });

  it("leaves out how a registry presents or gates the item", () => {
    const free = build();
    const presented = buildRegistryItem(
      { ...entry, title: "Another title", access: "pro" },
      { files, engineRange: "^9.0.0" },
    );
    expect(presented.hash).toBe(free.hash);
    expect(itemHash({ ...free, description: "Other" } as ItemContent)).toBe(free.hash);
  });
});

describe("registryIndex", () => {
  it("lists items without file contents or their own $schema", () => {
    const index = registryIndex("uiuxengine", "https://example.com", [build()]);
    expect(index.$schema).toBe(INDEX_SCHEMA_URL);
    expect(index.items[0]?.files[0]).toEqual({ path: "button.contract.ts" });
    expect(index.items[0]).not.toHaveProperty("$schema");
    expect(index.items[0]?.hash).toBe(build().hash);
  });
});
