import { buildManifest, screenGuide } from "@uiuxengine/components";
import { specRegistry, validateSpec } from "@uiuxengine/core";
import { describe, expect, it } from "vitest";
import { agentIndex, type IndexedItem, llmsTxt } from "./agents.ts";

const manifest = buildManifest();
const item: IndexedItem = { name: "button", id: "uiux.button", access: "pro" };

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
    expect(ids).toEqual(expect.arrayContaining(["uiux.menu", "uiux.menu-item", "uiux.input"]));
    expect(manifest.components.map(({ id }) => id)).toContain("uiux.tab-list");
    expect(ids).not.toContain("uiux.tab-list");
    expect(llmsTxt(agentIndex(manifest))).not.toContain("uiux.tab-list");
  });

  it("gives Menu and Field examples that use the components they contain", () => {
    const examples = new Map(agentIndex(manifest).definitions.map((d) => [d.id, d.example]));
    const menu = examples.get("uiux.menu")?.slots as { items: { component: string }[] };
    expect(menu.items.map(({ component }) => component)).toContain("uiux.menu-item");
    const field = examples.get("uiux.field")?.slots as { control: { component: string } };
    expect(field.control.component).toBe("uiux.input");
  });

  // ADR 0063: an agent's dialog opens only when a person activates something.
  it("gives Dialog an example with the Button that opens it, and actions that close it", () => {
    const dialog = agentIndex(manifest).definitions.find(({ id }) => id === "uiux.dialog");
    expect(dialog?.example).toMatchObject({
      component: "uiux.stack",
      shared: { open: false },
      slots: {
        items: [
          { component: "uiux.button", events: { press: { set: { open: true } } } },
          {
            component: "uiux.dialog",
            state: { open: { shared: "open" } },
            slots: { actions: [{ events: { press: { set: { open: false } } } }, {}] },
          },
        ],
      },
    });
  });

  // ADR 0033: the design previews a field with an input. Here, its contract keeps Input out.
  it("gives an example a control specs can use in place of one they can't, named by its owner", () => {
    const withoutInput = {
      ...manifest,
      components: manifest.components.map((component) =>
        component.id === "uiux.input"
          ? { ...component, contract: { ...component.contract, specs: false as const } }
          : component,
      ),
    };
    const field = agentIndex(withoutInput).definitions.find(({ id }) => id === "uiux.field");
    if (!field) throw new Error("No field in the index");
    const { control } = field.example.slots as { control: { component: string; props?: object } };
    expect(control.component).toBe("uiux.textarea");
    expect(control.props).not.toHaveProperty("accessibleLabel");
  });

  it("names an example in words, and keeps the slots of a nested item apart from its props", () => {
    const examples = new Map(agentIndex(manifest).definitions.map((d) => [d.id, d.example]));
    expect(examples.get("uiux.segmented-control")?.props).toMatchObject({
      accessibleLabel: "Segmented control",
    });
    expect(examples.get("uiux.disclosure")).toMatchObject({
      slots: {
        content: [
          {
            component: "uiux.field",
            props: { label: "Name" },
            slots: { control: { component: "uiux.input" } },
          },
        ],
      },
    });
  });

  it("takes everything from the manifest", () => {
    const [button] = agentIndex(manifest).definitions;
    const [component] = manifest.components;
    expect(button).toMatchObject({
      id: "uiux.button",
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
    const select = definitions.find((definition) => definition.id === "uiux.select");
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
    const option = definitions.find((definition) => definition.id === "uiux.option");
    expect(option?.events).toEqual([]);
    expect(option).not.toHaveProperty("state");
    expect(llmsTxt({ ...agentIndex(manifest) })).toContain(
      "Events: `valueChange` (value), `openChange` (open).",
    );
  });

  it("lists what each prop and slot takes, so a spec can be written from the text alone", () => {
    const text = llmsTxt(agentIndex(manifest));
    expect(text).toContain("Props: `direction` (`vertical` or `horizontal`), `gap` (`sm` or `md`");
    expect(text).toContain("Slots: `items` (any component, several, required).");
    expect(text).toContain("`actions` (`uiux.button`, several).");
    expect(text).toContain("Slots: `icon` (an icon), `iconEnd` (an icon).");
    expect(text).not.toContain("undefined");
  });

  it("says how to put a screen together before it lists the components", () => {
    const text = llmsTxt(agentIndex(manifest));
    expect(text.indexOf("## Screens")).toBeLessThan(text.indexOf("## Components"));
    for (const guideline of screenGuide.guidelines) expect(text).toContain(`- ${guideline}`);
    for (const { spec } of screenGuide.examples) expect(text).toContain(JSON.stringify(spec));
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
    expect(text).toContain("### uiux.button (alias `button`)");
    for (const guideline of manifest.components[0]?.contract.guidelines ?? []) {
      expect(text).toContain(`- ${guideline}`);
    }
    expect(text).toContain('{"component":"uiux.button"');
  });
});
