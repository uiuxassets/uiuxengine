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
});
