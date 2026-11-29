import { buildManifest } from "@uiuxengine/components";
import { describe, expect, it } from "vitest";
import { diffSync, flattenNodes, planSync, summarize } from "./index.ts";
import { describeMigration, migrateSnapshot, planMigration } from "./migrate.ts";
import { appliedSnapshot } from "./testing.ts";

const manifest = buildManifest();
const plan = planSync(manifest);

/** The Button as it synced while its focus rule changed more than the ring: focus as a variant. */
function focusAsVariant() {
  const copy = structuredClone(manifest);
  const focus = copy.components
    .find((component) => component.contract.id === "engine.button")
    ?.design.rules.find((rule) => rule.id === "focus");
  const root = focus?.set.root;
  if (!root) throw new Error("Expected the Button's focus rule.");
  root.style = { ...root.style, fill: { token: "color.bg.canvas" } };
  return planSync(copy);
}

describe("migrating focus variants to the ring toggle", () => {
  const old = focusAsVariant();
  const snapshot = appliedSnapshot(old);
  const migration = planMigration(plan, Object.keys(snapshot.nodes));
  const oldButton = old.componentSets.find((set) => set.id === "engine.button");
  const button = plan.componentSets.find((set) => set.id === "engine.button");
  if (!oldButton || !button) throw new Error("Expected Button component sets.");

  it("starts from a Button with focus as a variant property", () => {
    expect(oldButton.toggles).toBeUndefined();
    expect(oldButton.variants).toHaveLength(120);
  });

  it("renames every layer of an unfocused variant to the id without focus", () => {
    const unfocused = oldButton.variants.filter((variant) => variant.values.focus === "false");
    const ids = unfocused.flatMap((variant) => flattenNodes(variant.root).map((node) => node.id));
    expect(Object.keys(migration.renamed).sort()).toEqual(ids.sort());
    expect(
      migration.renamed[
        "engine.button/variant=primary,size=md,pointer=rest,focus=false,disabled=false,loading=false/label"
      ],
    ).toBe("engine.button/variant=primary,size=md,pointer=rest,disabled=false,loading=false/label");
  });

  it("replaces each focused variant with its unfocused variant and the focus property on", () => {
    expect(Object.keys(migration.replaced)).toHaveLength(48);
    expect(
      migration.replaced[
        "engine.button/variant=ghost,size=sm,pointer=hover,focus=true,disabled=false,loading=false"
      ],
    ).toEqual({
      variant: "engine.button/variant=ghost,size=sm,pointer=hover,disabled=false,loading=false",
      set: "engine.button",
      properties: { focus: true },
    });
  });

  it("leaves sets without a toggle, and a document already migrated, alone", () => {
    const unrelated = Object.keys(migration.renamed).filter(
      (id) => !id.startsWith("engine.button/"),
    );
    expect(unrelated).toEqual([]);
    expect(planMigration(plan, Object.keys(appliedSnapshot(plan).nodes))).toEqual({
      renamed: {},
      replaced: {},
    });
  });

  it("keeps the unfocused layers, so only names change and rings are created", () => {
    const migrated = migrateSnapshot(snapshot, migration);
    const changes = diffSync(plan, migrated).filter(
      (change) => change.kind === "node" && change.id.startsWith("engine.button/"),
    );
    const created = changes.filter((change) => change.status === "create");
    expect(created).toHaveLength(48);
    expect(created.every((change) => change.id.endsWith("/:ring"))).toBe(true);
    const updated = changes.filter((change) => change.status === "update");
    expect(updated).toHaveLength(72);
    expect(updated.every((change) => change.fields.join() === "name")).toBe(true);
    expect(summarize(diffSync(plan, migrated), migrated).obsolete).toEqual([]);
  });

  it("describes the migration for the preview", () => {
    expect(describeMigration(plan, migration)).toEqual([
      'Button: "focus" becomes a property. 360 layers keep their instances under new ids, and 48 focused variants are removed after their instances in this file switch to the property.',
    ]);
  });
});
