import { buildManifest } from "@uiuxengine/components";
import { validateSpec } from "@uiuxengine/core";
import { describe, expect, it } from "vitest";
import { agentIndex, type IndexedItem, llmsTxt } from "./agents.ts";

const manifest = buildManifest();
const item: IndexedItem = {
  name: "button",
  meta: {
    itemFormat: 1,
    id: "engine.button",
    version: "0.1.0",
    hash: "",
    engine: "^0.1.0",
    icons: [],
    contract: "button.contract.ts",
    design: "button.design.ts",
    license: "MIT",
    access: "pro",
  },
};

describe("agentIndex", () => {
  it("gives every definition an example spec that validates", () => {
    const index = agentIndex(manifest);
    const registry = {
      components: manifest.components.map(({ contract }) => contract),
      hasIcon: () => true,
      hasAction: () => true,
    };
    for (const definition of index.definitions) {
      expect(validateSpec(definition.example, registry)).toMatchObject({ ok: true });
    }
  });

  it("takes everything from the manifest", () => {
    const [button] = agentIndex(manifest).definitions;
    const [component] = manifest.components;
    expect(button).toMatchObject({
      id: "engine.button",
      alias: "button",
      source: "npm",
      version: component?.version,
      description: component?.contract.description,
      className: "ue-button",
      install: "npm install @uiuxengine/react",
    });
    expect(button?.schema).toEqual(component?.schema);
    expect(button).not.toHaveProperty("access");
  });

  it("marks definitions with a registry item, with their install command and access", () => {
    const [button] = agentIndex(manifest, [item], { registry: "./r" }).definitions;
    expect(button).toMatchObject({
      source: "registry",
      install: "npx @uiuxengine/cli add button --registry ./r",
      access: "pro",
    });
  });

  it("writes an llms.txt with every definition, its guidelines and its example", () => {
    const text = llmsTxt(agentIndex(manifest));
    expect(text).toMatch(/^# UI\/UX Engine\n\n> /);
    expect(text).toContain("### engine.button (alias `button`)");
    for (const guideline of manifest.components[0]?.contract.guidelines ?? []) {
      expect(text).toContain(`- ${guideline}`);
    }
    expect(text).toContain('{"component":"engine.button"');
  });
});
