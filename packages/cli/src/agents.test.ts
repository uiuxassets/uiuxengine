import { buildManifest } from "@uiuxengine/components";
import { specRegistry, validateSpec } from "@uiuxengine/core";
import { describe, expect, it } from "vitest";
import { agentIndex, type IndexedItem, llmsTxt } from "./agents.ts";

const manifest = buildManifest();
const item: IndexedItem = { name: "button", id: "engine.button", access: "pro" };

describe("agentIndex", () => {
  it("gives every definition an example spec that validates", () => {
    const index = agentIndex(manifest);
    const registry = specRegistry({
      components: manifest.components.map(({ contract }) => contract),
      icons: () => true,
      actions: {},
      destinations: { home: { allowAgent: true } },
    });
    for (const definition of index.definitions) {
      expect(validateSpec(definition.example, registry)).toMatchObject({ ok: true });
    }
  });

  it("has Menu, MenuItem and Input, and leaves out the components their contracts keep out of specs", () => {
    const ids = agentIndex(manifest).definitions.map((definition) => definition.id);
    expect(ids).toEqual(
      expect.arrayContaining(["engine.menu", "engine.menu-item", "engine.input"]),
    );
    expect(manifest.components.map(({ id }) => id)).toContain("engine.dialog");
    expect(ids).not.toContain("engine.dialog");
    expect(llmsTxt(agentIndex(manifest))).not.toContain("engine.dialog");
  });

  it("gives Menu and Field examples that use the components they contain", () => {
    const examples = new Map(agentIndex(manifest).definitions.map((d) => [d.id, d.example]));
    const menu = examples.get("engine.menu")?.slots as { items: { component: string }[] };
    expect(menu.items.map(({ component }) => component)).toContain("engine.menu-item");
    const field = examples.get("engine.field")?.slots as { control: { component: string } };
    expect(field.control.component).toBe("engine.input");
  });

  // ADR 0033: the design previews a field with an input. Here, its contract keeps Input out.
  it("gives an example a control specs can use in place of one they can't, named by its owner", () => {
    const withoutInput = {
      ...manifest,
      components: manifest.components.map((component) =>
        component.id === "engine.input"
          ? { ...component, contract: { ...component.contract, specs: false as const } }
          : component,
      ),
    };
    const field = agentIndex(withoutInput).definitions.find(({ id }) => id === "engine.field");
    if (!field) throw new Error("No field in the index");
    const { control } = field.example.slots as { control: { component: string; props?: object } };
    expect(control.component).toBe("engine.select");
    expect(control.props).not.toHaveProperty("accessibleLabel");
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
      className: "uiux-button",
      install: "npm install @uiuxengine/react",
    });
    expect(button?.schema).toEqual(component?.schema);
    expect(button).not.toHaveProperty("access");
  });

  it("lists each component's events with their payloads, and the state a spec may set", () => {
    const definitions = agentIndex(manifest).definitions;
    const select = definitions.find((definition) => definition.id === "engine.select");
    expect(select?.events).toEqual([
      expect.objectContaining({
        name: "valueChange",
        payload: {
          type: "object",
          properties: {
            value: {
              type: ["string", "null"],
              description: "The chosen option's value, or null when a reset leaves none chosen.",
            },
          },
          required: ["value"],
          additionalProperties: false,
        },
      }),
      expect.objectContaining({ name: "openChange" }),
    ]);
    expect(Object.keys(select?.state?.properties ?? {})).toEqual(["value", "open"]);
    const option = definitions.find((definition) => definition.id === "engine.option");
    expect(option?.events).toEqual([]);
    expect(option).not.toHaveProperty("state");
    expect(llmsTxt({ ...agentIndex(manifest) })).toContain(
      "Events: `valueChange` (value), `openChange` (open).",
    );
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
