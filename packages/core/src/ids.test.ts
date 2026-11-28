import { collections } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import {
  type ComponentContract,
  componentAlias,
  componentClass,
  createManifest,
  type DefinitionSet,
  type DesignDefinition,
  defineContract,
  defineDesign,
  mergeDefinitionSets,
  namespaceOf,
  resolveComponentId,
} from "./index.ts";

function definition(id: string): { contract: ComponentContract; design: DesignDefinition } {
  const contract = defineContract({
    id,
    name: "box",
    version: "1.0.0",
    props: {},
    semantics: { role: "generic" },
  });
  const design = defineDesign({
    component: id,
    axes: [],
    states: {},
    root: {
      id: "root",
      kind: "frame",
      layout: { direction: "horizontal" },
      style: {},
      children: [],
    },
    rules: [],
  });
  return { contract, design };
}

const manifestOf = (sets: DefinitionSet[]) =>
  createManifest({
    engineVersion: "1.0.0",
    iconDefaults: { style: "line", weight: "regular" },
    ...mergeDefinitionSets([{ namespace: "engine", components: [], collections }, ...sets]),
  });

describe("component ids", () => {
  it("give Engine components short aliases and classes, and every other id its own", () => {
    expect(componentAlias("engine.button")).toBe("button");
    expect(componentAlias("engine.forms.input")).toBeUndefined();
    expect(componentAlias("acme.button")).toBeUndefined();
    expect(resolveComponentId("button")).toBe("engine.button");
    expect(resolveComponentId("acme.button")).toBe("acme.button");
    expect(namespaceOf("acme.data-grid")).toBe("acme");
    expect(componentClass({ id: "engine.button" })).toBe("ue-button");
    expect(componentClass({ id: "acme.data-grid" })).toBe("ue-acme_data-grid");
  });

  it("map to classes one to one, also for ids built to collide", () => {
    const ids = [
      "engine.button",
      "engine.acme-button",
      "engine.acme.button",
      "acme.button",
      "acme-button.x",
      "acme.button-x",
      "acme-button.button",
      "acme.button.button",
      "engine.engine",
      "engine.engine.button",
      "engine-button.x",
    ];
    const classes = ids.map((id) => componentClass({ id }));
    expect(new Set(classes).size).toBe(ids.length);
  });
});

describe("definition sets", () => {
  it("merge into one manifest that records each component's namespace", () => {
    const manifest = manifestOf([
      { namespace: "acme", components: [definition("acme.box")] },
      { namespace: "studio", components: [definition("studio.box")] },
    ]);
    expect(
      manifest.components.map(({ id, namespace, className }) => [id, namespace, className]),
    ).toEqual([
      ["acme.box", "acme", "ue-acme_box"],
      ["studio.box", "studio", "ue-studio_box"],
    ]);
  });

  it("reject components, records and collections outside their set", () => {
    const [primitives] = collections;
    expect(() =>
      mergeDefinitionSets([
        { namespace: "acme", components: [definition("studio.box")] },
        { namespace: "acme", components: [] },
        { namespace: "Bad.Name", components: [] },
        {
          namespace: "studio",
          components: [],
          ...(primitives ? { collections: [primitives, primitives] } : {}),
          records: [{ kind: "prop", component: "acme.box", from: "a", to: "b", since: "1.0.0" }],
        },
      ]),
    ).toThrow(
      [
        "Invalid definition sets:",
        'studio.box is in the "acme" set but not its namespace.',
        '"Bad.Name" isn\'t a namespace: one lowercase id segment.',
        `The "studio" and "studio" sets both have a "${primitives?.id}" collection.`,
        'A record of the "studio" set is about acme.box.',
      ].join("\n"),
    );
  });

  it("reject a component defined twice", () => {
    expect(() =>
      manifestOf([
        { namespace: "acme", components: [definition("acme.box"), definition("acme.box")] },
      ]),
    ).toThrow("acme.box is defined twice.");
  });
});
