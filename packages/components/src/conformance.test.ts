import {
  applyDefaults,
  type ComponentContract,
  collectTokenRefs,
  componentAlias,
  type DesignDefinition,
  isPropBinding,
  isTokenRef,
  previewCases,
  resolveDesign,
  toJSONSchema,
  validateContract,
  validateDesign,
  validateProps,
  walkDesign,
} from "@uiuxengine/core";
import { emitCSS } from "@uiuxengine/core/css";
import { fixtures } from "@uiuxengine/fixtures";
import { blocks } from "@uiuxengine/registry";
import { collections, createTokenResolver, emitTokensCSS } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { componentArtifacts, components } from "./index.ts";

const resolver = createTokenResolver(collections);
const definedVariables = new Set(emitTokensCSS(collections).match(/--uiux-[a-z0-9-]+(?=:)/g));
const modeSelections = collections.flatMap((collection) =>
  collection.modes.map((mode) => ({ [collection.id]: mode })),
);

const definitions: { contract: ComponentContract; design: DesignDefinition; shipped: boolean }[] = [
  ...components.map((definition) => ({ ...definition, shipped: true })),
  ...fixtures.map((definition) => ({ ...definition, shipped: false })),
  ...blocks.map(({ contract, design }) => ({ contract, design, shipped: false })),
];
const contracts = new Map(definitions.map(({ contract }) => [contract.id, contract]));

function tokenPaths(value: unknown, paths = new Set<string>()): Set<string> {
  if (isTokenRef(value)) paths.add(value.token);
  else if (typeof value === "object" && value !== null) {
    for (const child of Object.values(value)) tokenPaths(child, paths);
  }
  return paths;
}

describe.each(definitions)("$contract.id", ({ contract, design, shipped }) => {
  it("has a valid contract and a design that binds only to semantic tokens", () => {
    expect(validateContract(contract)).toEqual([]);
    expect(
      validateDesign(design, contract, {
        component: (id) => contracts.get(id),
        hasToken: (path) => {
          const collection = resolver.collectionOf(path);
          return collection !== undefined && collection.id !== "primitives";
        },
      }),
    ).toEqual([]);
  });

  it.runIf(shipped)("describes every event and every field of its payloads", () => {
    for (const [name, event] of Object.entries(contract.events ?? {})) {
      expect(event.description, name).toBeTruthy();
      for (const [field, def] of Object.entries(event.payload ?? {})) {
        expect(def.description, `${name}.${field}`).toBeTruthy();
      }
    }
  });

  it("is plain data", () => {
    expect(JSON.parse(JSON.stringify(contract))).toStrictEqual(contract);
    expect(JSON.parse(JSON.stringify(design))).toStrictEqual(design);
    expect(JSON.parse(JSON.stringify(toJSONSchema(contract)))).toStrictEqual(
      toJSONSchema(contract),
    );
  });

  it("renders every slot through a part with a placeholder for design tools", () => {
    const rendered = new Map<string, boolean>();
    walkDesign(design.root, (node) => {
      if (node.kind === "icon" && "slot" in node.source) {
        rendered.set(node.source.slot, node.placeholder !== undefined);
      }
      if (node.kind === "slot") rendered.set(node.source.slot, (node.placeholder?.length ?? 0) > 0);
      // An owned instance draws an icon slot bound to it, with its own placeholder.
      if (node.kind === "instance") {
        for (const bound of Object.values(node.props)) {
          if (isPropBinding(bound) && contract.slots?.[bound.prop]) rendered.set(bound.prop, true);
        }
      }
    });
    for (const slot of Object.keys(contract.slots ?? {})) {
      expect(rendered.get(slot), `slot "${slot}"`).toBe(true);
    }
  });

  const cases = previewCases(contract, design);

  it("has preview props that satisfy the contract in every case", () => {
    for (const { axes, state, props } of cases) {
      expect(validateProps(contract, props).issues, `${JSON.stringify(axes)} ${state}`).toEqual([]);
    }
  });

  it("resolves every axis value and state to tokens that exist in every mode", () => {
    for (const { axes, state, states, props } of cases) {
      const resolved = resolveDesign(design, { props: applyDefaults(contract, props), states });
      for (const path of tokenPaths(resolved)) {
        for (const modes of modeSelections) {
          expect(
            () => resolver.resolve(path, modes),
            `${JSON.stringify(axes)} ${state}`,
          ).not.toThrow();
        }
      }
    }
    for (const path of collectTokenRefs(design)) {
      for (const modes of modeSelections) expect(() => resolver.resolve(path, modes)).not.toThrow();
    }
  });

  it("generates CSS that is deterministic and uses only variables tokens.css defines", () => {
    const css = emitCSS(contract, design, collections, components);
    expect(emitCSS(contract, design, collections, components)).toBe(css);
    const used = new Set(css.match(/--uiux-[a-z0-9-]+/g));
    expect([...used].filter((name) => !definedVariables.has(name))).toEqual([]);
  });

  it.runIf(shipped)("is in components.css with its platform CSS", () => {
    const entry = componentArtifacts()["components.css"];
    const file = componentAlias(contract.id);
    expect(entry).toContain(`@import "./${file}.css";`);
    expect(entry).toContain(`@import "../src/${file}/${file}.platform.css";`);
  });
});

describe("component registry", () => {
  // Two namespaces may use one name: the id and the class tell them apart (ADR 0015).
  it("has unique ids and CSS classes, and unique names among what ships", () => {
    const ids = definitions.map(({ contract }) => contract.id);
    const names = components.map(({ contract }) => contract.name);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(names).size).toBe(names.length);
  });

  it("ships no fixtures and no blocks, which are installed as source", () => {
    const shipped = new Set<ComponentContract>(components.map(({ contract }) => contract));
    for (const { contract } of [...fixtures, ...blocks]) expect(shipped.has(contract)).toBe(false);
  });
});
