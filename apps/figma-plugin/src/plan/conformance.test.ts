import { buildManifest, components } from "@uiuxengine/components";
import {
  type ComponentContract,
  type DesignDefinition,
  stateCombinations,
  walkDesign,
} from "@uiuxengine/core";
import { fixtureSet, fixtures } from "@uiuxengine/fixtures";
import { blockSets, blocks } from "@uiuxengine/registry";
import catalog from "@uiuxicons/core/uiuxicons.json" with { type: "json" };
import { describe, expect, it } from "vitest";
import { diffSync, flattenNodes, planSync } from "./index.ts";
import { appliedSnapshot } from "./testing.ts";

const definitions: { contract: ComponentContract; design: DesignDefinition; shipped: boolean }[] = [
  ...components.map((definition) => ({ ...definition, shipped: true })),
  ...fixtures.map((definition) => ({ ...definition, shipped: false })),
  ...blocks.map(({ contract, design }) => ({ contract, design, shipped: false })),
];
const manifest = buildManifest({ sets: [fixtureSet, ...blockSets] });
const plan = planSync(manifest);

describe.each(definitions)("$contract.id in Figma", ({ contract, design, shipped }) => {
  const set = plan.componentSets.find((candidate) => candidate.id === contract.id);

  it("plans a component set", () => {
    expect(set?.name).toBeTruthy();
  });

  it("has one variant per axis combination and allowed state combination", () => {
    const axisCombinations = design.axes.reduce((count, axis) => {
      const def = contract.props[axis];
      return count * (def?.kind === "enum" ? def.values.length : 1);
    }, 1);
    const toggles = set?.toggles ?? [];
    const states = stateCombinations(design).filter((combination) =>
      toggles.every((name) => combination[name] === false),
    );
    expect(set?.variants).toHaveLength(axisCombinations * states.length);
  });

  it("toggles rings with a property rather than variants, when focus only shows rings", () => {
    for (const name of set?.toggles ?? []) {
      expect(set?.properties).toContainEqual({ name, type: "BOOLEAN", default: false });
      expect(set?.columns).not.toContain(name);
      for (const variant of set?.variants ?? []) {
        expect(variant.values).not.toHaveProperty(name);
        expect(variant.root.id).not.toContain(`${name}=`);
      }
    }
  });

  it("exposes the content of every text and slot part as a component property", () => {
    const expected: string[] = [];
    walkDesign(design.root, (node) => {
      if (node.kind === "text") expected.push("prop" in node.content ? node.content.prop : node.id);
      if (node.kind === "icon" && "slot" in node.source) expected.push(node.source.slot);
    });
    const names = new Set(set?.properties.map((property) => property.name));
    expect(expected.filter((name) => !names.has(name))).toEqual([]);
  });

  it("gives every node an id under the component set", () => {
    for (const variant of set?.variants ?? []) {
      for (const node of flattenNodes(variant.root)) {
        expect(node.id.startsWith(`${contract.id}/`)).toBe(true);
      }
    }
  });

  it("never asks a variant root to fill, which Figma rejects", () => {
    for (const variant of set?.variants ?? []) {
      const { props } = variant.root;
      if (props.kind !== "frame") throw new Error(`${variant.name} root isn't a frame`);
      expect([props.width, props.height], variant.name).not.toContain("fill");
    }
  });

  // Figma has no accessible names or item keys, so props for those are known differences.
  it.runIf(!shipped)("maps to Figma with nothing unsupported, only known differences", () => {
    const known = ["assistive technology", "item's key"];
    expect(
      set?.unsupported.filter((message) => !known.some((part) => message.includes(part))),
    ).toEqual([]);
  });
});

describe("sync plan for every definition", () => {
  it("uses each node id once", () => {
    const ids = plan.componentSets.flatMap((set) =>
      set.variants.flatMap((variant) => flattenNodes(variant.root).map((node) => node.id)),
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has nothing to do right after it was applied", () => {
    const pending = diffSync(plan, appliedSnapshot(plan)).filter((c) => c.status !== "unchanged");
    expect(pending).toEqual([]);
  });

  it("places only icons that UI/UX Icons publishes in that style and weight", () => {
    const variants = new Map(catalog.icons.map((icon) => [icon.name, new Set(icon.variants)]));
    const missing = plan.icons.filter(
      ({ id, style, weight }) => !variants.get(id)?.has(`${style}-${weight}`),
    );
    expect(missing).toEqual([]);
  });

  it("is deterministic", () => {
    expect(JSON.stringify(planSync(manifest))).toBe(JSON.stringify(plan));
  });
});
