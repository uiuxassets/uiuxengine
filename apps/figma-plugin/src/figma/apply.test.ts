import { buildManifest } from "@uiuxengine/components";
import { blockSets } from "@uiuxengine/registry";
import { afterEach, describe, expect, it, vi } from "vitest";
import { planSync } from "../plan/index.ts";
import { emptyHandles } from "./read.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("applySync", () => {
  it("goes on to the next component set when one fails, and reports each failure", async () => {
    vi.stubGlobal("figma", {
      loadFontAsync: async () => {},
      createComponent: () => {
        throw new Error("the canvas is read-only");
      },
    });
    const { applySync } = await import("./apply.ts");
    const plan = { ...planSync(buildManifest()), collections: [], styles: [] };
    const sets = plan.componentSets.slice(0, 2);
    const result = await applySync({ ...plan, componentSets: sets }, [], emptyHandles(), {
      overwriteConflicts: false,
      icons: new Map(),
    });
    expect(result.errors).toEqual(sets.map((set) => `${set.name}: the canvas is read-only`));
  });

  it("stops on a set whose property changed type, before editing it, and says what to do", async () => {
    vi.stubGlobal("figma", { loadFontAsync: async () => {} });
    const { applySync } = await import("./apply.ts");
    const full = planSync(buildManifest({ sets: blockSets }));
    const set = full.componentSets.find(({ id }) => id === "engine.empty-state");
    if (!set) throw new Error("No Empty State set.");
    const edit = vi.fn();
    const handles = emptyHandles();
    handles.componentSets.set(set.id, {
      name: set.name,
      children: [],
      componentPropertyDefinitions: {
        "action#1:2": { type: "INSTANCE_SWAP", defaultValue: "1:1" },
      },
      getSharedPluginData: () => "",
      addComponentProperty: edit,
      editComponentProperty: edit,
      deleteComponentProperty: edit,
    } as unknown as ComponentSetNode);
    for (const variant of set.variants) {
      handles.nodes.set(variant.root.id, { type: "COMPONENT" } as unknown as ComponentNode);
    }
    const result = await applySync(
      { ...full, collections: [], styles: [], componentSets: [set] },
      [{ kind: "componentSet", id: set.id, label: set.name, status: "unchanged", fields: [] }],
      handles,
      { overwriteConflicts: false, icons: new Map() },
    );
    expect(result.errors).toEqual([
      `${set.name}: "action" is an instance swap property in Figma and is now a slot. Delete the "${set.name}" component set in Figma and sync again.`,
    ]);
    expect(edit).not.toHaveBeenCalled();
  });

  it("claims variants as it creates them, and reclaims those a failed sync left without an id", async () => {
    const component = (name = "") => {
      const data: Record<string, string> = {};
      return {
        type: "COMPONENT",
        name,
        fills: [],
        children: [],
        remove: vi.fn(),
        getSharedPluginData: (_: string, key: string) => data[key] ?? "",
        setSharedPluginData: (_: string, key: string, value: string) => {
          data[key] = value;
        },
      };
    };
    const created: ReturnType<typeof component>[] = [];
    vi.stubGlobal("figma", {
      loadFontAsync: async () => {},
      createComponent: () => {
        const node = component();
        created.push(node);
        return node;
      },
    });
    const { applySync } = await import("./apply.ts");
    const set = button();
    const [missing, existing] = set.variants;
    if (!missing || !existing) throw new Error("Expected Button variants.");
    const leftover = component(missing.name);
    const duplicate = component(existing.name);
    const handles = emptyHandles();
    handles.componentSets.set(set.id, {
      name: set.name,
      children: [leftover, duplicate],
      appendChild: () => {},
      getSharedPluginData: () => "",
      get componentPropertyDefinitions() {
        throw new Error("Component set has existing errors");
      },
    } as unknown as ComponentSetNode);
    handles.nodes.set(existing.root.id, component(existing.name) as unknown as ComponentNode);

    const result = await applySync(
      { ...planSync(buildManifest()), collections: [], styles: [], componentSets: [set] },
      [{ kind: "componentSet", id: set.id, label: set.name, status: "unchanged", fields: [] }],
      handles,
      { overwriteConflicts: false, icons: new Map() },
    );
    expect(result.errors).toEqual([`${set.name}: Component set has existing errors`]);
    expect(leftover.getSharedPluginData("uiuxengine", "id")).toBe(missing.root.id);
    expect(duplicate.remove).toHaveBeenCalled();
    expect(created).toHaveLength(set.variants.length - 2);
    expect(created.every((node) => node.getSharedPluginData("uiuxengine", "id") !== "")).toBe(true);
  });
});

describe("variantsFit", () => {
  const variant = (x: number, y: number, height = 32, overlay = 0) =>
    ({
      x,
      y,
      width: 100,
      height,
      children: overlay
        ? [{ visible: true, layoutPositioning: "ABSOLUTE", y: height, height: overlay }]
        : [],
    }) as unknown as ComponentNode;
  const set = { width: 300, height: 200 } as ComponentSetNode;

  it("accepts variants that sit apart inside their set", async () => {
    const { variantsFit } = await import("./apply.ts");
    expect(variantsFit(set, [variant(24, 24), variant(148, 24), variant(24, 80)])).toBe(true);
  });

  it("rejects variants a larger design makes overlap, or that spill out of the set", async () => {
    const { variantsFit } = await import("./apply.ts");
    expect(variantsFit(set, [variant(24, 24, 64), variant(24, 80)])).toBe(false);
    expect(variantsFit(set, [variant(24, 24, 32, 100), variant(24, 80)])).toBe(false);
    expect(variantsFit(set, [variant(24, 150, 64)])).toBe(false);
  });
});

function button() {
  const set = planSync(buildManifest()).componentSets.find(({ id }) => id === "engine.button");
  if (!set) throw new Error("No Button set.");
  return set;
}
