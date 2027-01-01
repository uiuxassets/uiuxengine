import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { buildManifest, components } from "@uiuxengine/components";
import {
  type ComponentContract,
  type DesignDefinition,
  type Dimension,
  type ResolvedNode,
  resolveDesign,
  stableStringify,
  stateCombinations,
  stateDimensions,
  walkDesign,
} from "@uiuxengine/core";
import { fixtureSet, fixtures } from "@uiuxengine/fixtures";
import { blockSets, blocks } from "@uiuxengine/registry";
import { collections, createTokenResolver, cssVar } from "@uiuxengine/tokens";
import catalog from "@uiuxicons/core/uiuxicons.json" with { type: "json" };
import { describe, expect, it } from "vitest";
import {
  createManifestResolver,
  diffSync,
  flattenNodes,
  type NodePlan,
  planSync,
  presenceProperty,
} from "./index.ts";
import { styleCopyId } from "./styles.ts";
import { appliedSnapshot } from "./testing.ts";

const definitions: { contract: ComponentContract; design: DesignDefinition; shipped: boolean }[] = [
  ...components.map((definition) => ({ ...definition, shipped: true })),
  ...fixtures.map((definition) => ({ ...definition, shipped: false })),
  ...blocks.map(({ contract, design }) => ({ contract, design, shipped: false })),
];
const manifest = buildManifest({ sets: [fixtureSet, ...blockSets] });
const plan = planSync(manifest);
const resolver = createManifestResolver(manifest);

const bound = (ref: { token: string } | undefined) => (ref ? resolver.id(ref.token) : null);
const asValue = (dimension: Dimension) =>
  typeof dimension === "number" ? { value: dimension } : { variable: resolver.id(dimension.token) };

/** What core resolves for a variant against what the planner made of it, part by part. */
function parity(resolved: ResolvedNode, planned: NodePlan | undefined, path: string): string[] {
  const props = planned?.props;
  if (!props) return [`${path}: not planned`];
  const problems: string[] = [];
  const same = (field: string, actual: unknown, expected: unknown) => {
    if (stableStringify(actual) !== stableStringify(expected)) {
      problems.push(
        `${path}.${field}: ${stableStringify(actual)}, core has ${stableStringify(expected)}`,
      );
    }
  };
  if (resolved.kind === "frame") {
    if (props.kind !== "frame") return [`${path}: planned as ${props.kind}`];
    const { layout, style } = resolved;
    same("fill", props.fill, bound(style.fill));
    if (layout.gap !== undefined) same("gap", props.gap, asValue(layout.gap));
    const left = layout.padding?.start ?? layout.padding?.x;
    const right = layout.padding?.end ?? layout.padding?.x;
    if (left !== undefined) same("paddingLeft", props.paddingLeft, asValue(left));
    if (right !== undefined) same("paddingRight", props.paddingRight, asValue(right));
    if (layout.padding?.y !== undefined)
      same("paddingY", props.paddingY, asValue(layout.padding.y));
    if (style.radius !== undefined) same("radius", props.radius, asValue(style.radius));
    const stroke = style.stroke && style.stroke !== "none" ? style.stroke : undefined;
    same("stroke", props.stroke?.color ?? null, bound(stroke?.color));
    resolved.children.forEach((child, index) => {
      problems.push(...parity(child, planned.children[index], `${path}/${child.id}`));
    });
  } else if (resolved.kind === "text") {
    if (props.kind !== "text") return [`${path}: planned as ${props.kind}`];
    same("fill", props.fill, bound(resolved.style.color));
    if (resolved.style.typography) {
      const typography = resolver.id(resolved.style.typography.token);
      same(
        "textStyle",
        props.textStyle,
        styleCopyId(typography, {
          ...(resolved.style.fontStyle === "italic" ? { italic: true as const } : {}),
          ...(resolved.style.decoration === "underline" ? { underline: true as const } : {}),
        }),
      );
    }
    same("underline", props.underline ?? false, resolved.style.decoration === "underline");
  } else if (resolved.kind === "icon") {
    if (props.kind !== "icon") return [`${path}: planned as ${props.kind}`];
    same("color", props.color, bound(resolved.style.color));
    if (resolved.style.size !== undefined) same("size", props.size, asValue(resolved.style.size));
  }
  return problems;
}

describe.each(definitions)("$contract.id in Figma", ({ contract, design, shipped }) => {
  const set = plan.componentSets.find((candidate) => candidate.id === contract.id);

  it("plans a component set", () => {
    expect(set?.name).toBeTruthy();
  });

  it("has one variant per axis combination, planned presence of the props rules depend on, and allowed state combination", () => {
    const axisCombinations = design.axes.reduce((count, axis) => {
      const def = contract.props[axis];
      return count * (def?.kind === "enum" ? def.values.length : 1);
    }, 1);
    const presences = [
      ...new Set(
        design.rules.flatMap((rule) => [...(rule.when.present ?? []), ...(rule.when.absent ?? [])]),
      ),
    ];
    const combinations = new Set(
      (set?.variants ?? []).map((variant) =>
        presences.map((prop) => variant.values[presenceProperty(prop)]).join(),
      ),
    );
    for (const combination of combinations) {
      const present = new Set(
        presences.filter((_, index) => combination.split(",")[index] === "true"),
      );
      for (const constraint of contract.constraints ?? []) {
        if (constraint.kind === "requires") {
          const { prop, requires } = constraint;
          if (!presences.includes(prop) || !presences.includes(requires)) continue;
          expect(!present.has(prop) || present.has(requires), combination).toBe(true);
        }
        if (constraint.kind !== "requireOneOf") continue;
        if (!constraint.props.every((prop) => presences.includes(prop))) continue;
        expect(
          constraint.props.some((prop) => present.has(prop)),
          combination,
        ).toBe(true);
      }
    }
    const toggles = set?.toggles ?? [];
    const states = stateCombinations(design).filter((combination) =>
      toggles.every((name) => combination[name] === false),
    );
    expect(set?.variants).toHaveLength(axisCombinations * combinations.size * states.length);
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
    const contentSlots: string[] = [];
    walkDesign(design.root, (node) => {
      if (node.kind === "text") expected.push("prop" in node.content ? node.content.prop : node.id);
      if (node.kind === "icon" && "slot" in node.source) expected.push(node.source.slot);
      if (node.kind === "slot") contentSlots.push(node.source.slot);
    });
    const names = new Set(set?.properties.map((property) => property.name));
    expect(expected.filter((name) => !names.has(name))).toEqual([]);
    const slots = new Set(
      set?.properties.flatMap((property) => (property.type === "SLOT" ? [property.name] : [])),
    );
    expect(contentSlots.filter((name) => !slots.has(name))).toEqual([]);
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

  it("plans every variant with the colors, spacing and styles core resolves for it", () => {
    const dimensions = stateDimensions(design);
    const shown = new Set(stateCombinations(design).map((states) => stableStringify(states)));
    const presence = new Set<string>();
    walkDesign(design.root, (part) => {
      for (const condition of part.visibleWhen ?? []) {
        if ("present" in condition) presence.add(condition.prop);
      }
    });
    const problems = (set?.variants ?? []).flatMap((variant) => {
      const parse = (value: string) =>
        value === "true" ? true : value === "false" ? false : value;
      const states = Object.fromEntries(
        dimensions.flatMap(([name]) => {
          const value = variant.values[name];
          return value === undefined ? [] : [[name, parse(value)]];
        }),
      );
      for (const name of set?.toggles ?? []) {
        states[name] = shown.has(stableStringify({ ...states, [name]: true }));
      }
      const props: Record<string, unknown> = Object.fromEntries(
        design.axes.map((axis) => [axis, variant.values[axis]]),
      );
      for (const [name, dimension] of dimensions) {
        if (dimension.kind === "prop") props[dimension.prop] = states[name] === true;
      }
      const resolved = resolveDesign(design, {
        props,
        states,
        present: (name) => {
          const value = variant.values[presenceProperty(name)];
          return value === undefined ? presence.has(name) : value === "true";
        },
      });
      return parity(resolved, variant.root, variant.name);
    });
    expect(problems).toEqual([]);
  });

  // Figma has no accessible names, item keys or overlays that flip, so those are known differences.
  it.runIf(!shipped)("maps to Figma with no warnings, and only known limitations", () => {
    const known = ["assistive technology", "item's key", "flips to the other side"];
    expect(
      set?.limitations.filter((message) => !known.some((part) => message.includes(part))),
    ).toEqual([]);
    expect(set?.warnings).toEqual([]);
  });
});

describe("sync plan for every definition", () => {
  it("has no warnings", () => {
    expect(plan.warnings).toEqual([]);
  });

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

  it("places only icons that UI/UX Icons publishes in that variant and weight", () => {
    const names = new Set(catalog.icons.map((icon) => icon.name));
    const missing = plan.icons.filter(
      ({ id, variant, weight }) =>
        !names.has(id) || !catalog.variants.includes(variant) || !catalog.weights.includes(weight),
    );
    expect(missing).toEqual([]);
  });

  it("is deterministic", () => {
    expect(JSON.stringify(planSync(manifest))).toBe(JSON.stringify(plan));
  });
});

describe("the duotone accent", () => {
  it("is the color token UI/UX Icons reads, defined in every color mode", () => {
    const svg = createRequire(import.meta.url).resolve(
      "@uiuxicons/core/svg/duotone-regular/gear.svg",
    );
    expect(readFileSync(svg, "utf8")).toContain(
      `var(${cssVar("color.icon.accent")}, currentColor)`,
    );
    const resolver = createTokenResolver(collections);
    const colors = collections.find((collection) => collection.id === "color-mode");
    expect(colors?.modes.length).toBeGreaterThan(0);
    for (const mode of colors?.modes ?? []) {
      expect(resolver.resolve("color.icon.accent", { "color-mode": mode })).toBeDefined();
    }
  });
});
