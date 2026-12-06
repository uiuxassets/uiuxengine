import { buildManifest } from "@uiuxengine/components";
import { type FixtureRevision, fixtureRevisions } from "@uiuxengine/fixtures";
import { describe, expect, it } from "vitest";
import { type Change, diffSync, flattenNodes, planSync, type SyncPlan } from "./index.ts";
import { appliedSnapshot } from "./testing.ts";

const [first, second, third] = fixtureRevisions.map((revision) =>
  planSync(buildManifest({ sets: [revision] })),
);
if (!first || !second || !third) throw new Error("Expected three fixture revisions.");

function engineIds(plan: SyncPlan): string[] {
  return [
    ...plan.collections.flatMap((collection) => [
      collection.id,
      ...collection.variables.map((variable) => variable.path),
    ]),
    ...plan.componentSets.flatMap((set) => [
      set.id,
      ...set.variants.flatMap((variant) => flattenNodes(variant.root).map((node) => node.id)),
    ]),
  ].sort();
}

function pending(changes: readonly Change[]): Change[] {
  return changes.filter((change) => change.status !== "unchanged");
}

function byStatus(changes: readonly Change[], status: Change["status"]): string[] {
  return changes.filter((change) => change.status === status).map((change) => change.id);
}

const badge = (plan: SyncPlan) => {
  const set = plan.componentSets.find((candidate) => candidate.id === "fixture.badge");
  if (!set) throw new Error("No Badge set.");
  return set;
};

interface EditableNode {
  kind: string;
  source?: object;
  children?: EditableNode[];
  placeholder?: unknown;
}

interface EditableDefinition {
  contract: { id: string; slots: Record<string, object>; constraints: object[] };
  design: { root: EditableNode };
}

function visit(node: EditableNode, change: (node: EditableNode) => void): void {
  change(node);
  for (const child of node.children ?? []) visit(child, change);
}

/** The revision with the List's `items` slot renamed to `entries`, keeping `items` as its key. */
function renameListSlot(revision: FixtureRevision): FixtureRevision {
  const copy = JSON.parse(JSON.stringify(revision)) as FixtureRevision;
  const definitions = copy.components as unknown as EditableDefinition[];
  const list = definitions.find(({ contract }) => contract.id === "fixture.list");
  const card = definitions.find(({ contract }) => contract.id === "fixture.card");
  if (!list || !card) throw new Error("No List or Card.");
  list.contract.slots = { entries: { ...list.contract.slots.items, key: "items" } };
  list.contract.constraints = [{ kind: "keyOf", state: "value", slot: "entries" }];
  visit(list.design.root, (node) => {
    if (node.kind === "slot") node.source = { slot: "entries" };
  });
  visit(card.design.root, (node) => {
    if (node.kind !== "slot" || !Array.isArray(node.placeholder)) return;
    for (const item of node.placeholder as {
      component: string;
      props: Record<string, unknown>;
    }[]) {
      if (item.component !== "fixture.list") continue;
      const { items, ...props } = item.props;
      item.props = { ...props, entries: items };
    }
  });
  return copy;
}

const variable = (plan: SyncPlan, id: string) =>
  plan.collections.flatMap((collection) => collection.variables).find((v) => v.path === id);

describe("identity across renames", () => {
  it("keeps every Engine id when names change", () => {
    const [before, after] = [new Set(engineIds(first)), new Set(engineIds(third))];
    expect(engineIds(second)).toEqual(engineIds(first));
    const added = [...after].filter((id) => !before.has(id));
    expect([...before].every((id) => after.has(id))).toBe(true);
    expect(added.length).toBeGreaterThan(0);
    expect(added.every((id) => id.endsWith("/trailing-icon"))).toBe(true);
  });

  it("turns each rename into an update of the renamed thing only", () => {
    const changes = pending(diffSync(second, appliedSnapshot(first)));
    expect(byStatus(changes, "create")).toEqual([]);
    expect(byStatus(changes, "conflict")).toEqual([]);
    const updates = (id: string) => changes.find((change) => change.id === id)?.fields;
    expect(updates("fixture.highlight")).toEqual(["codeSyntax", "name"]);
    expect(updates("fixture.badge")).toEqual(["properties"]);
    const root = "fixture.badge/tone=accent,selected=false";
    expect(updates(root)).toEqual(["name"]);
    expect(updates(`${root}/label`)).toEqual(["name"]);
    // The text and icon nodes refer to their properties by key, so the prop and slot renames
    // leave them alone, and so does the token rename for the nodes bound to it.
    expect(updates(`${root}/icon`)).toBeUndefined();
    // The revision also changes the card's gap and the list item's padding, and nothing else of
    // theirs: the instances they contain or are placed as stay as they were.
    const card = changes.filter((change) => change.id.startsWith("fixture.card"));
    expect(card.length).toBeGreaterThan(0);
    expect(card.every((change) => /^fixture\.card\/[^/]+$/.test(change.id))).toBe(true);
    expect(card.every((change) => change.fields.join() === "gap")).toBe(true);
    const listItem = changes.filter((change) => change.id.startsWith("fixture.list-item"));
    expect(listItem.length).toBeGreaterThan(0);
    expect(listItem.every((change) => change.fields.join() === "paddingY")).toBe(true);
    expect(changes.some((change) => change.id.startsWith("fixture.list/"))).toBe(false);
    expect(changes.every((change) => change.id.startsWith("fixture."))).toBe(true);
  });

  it("edits renamed component properties in place", () => {
    const properties = badge(second).properties;
    expect(properties).toContainEqual({
      name: "caption",
      key: "label",
      type: "TEXT",
      default: "Badge",
    });
    expect(properties).toContainEqual(expect.objectContaining({ name: "glyph", key: "icon" }));
    expect(properties).toContainEqual(
      expect.objectContaining({ name: "showGlyph", key: "showIcon", type: "BOOLEAN" }),
    );
    expect(badge(second).variants.map((v) => v.name)).toContain("tone=brand, selected=false");
  });

  it("reaches the same state from a file two renames behind as step by step", () => {
    const direct = pending(diffSync(third, appliedSnapshot(first)));
    const stepwise = pending(diffSync(third, appliedSnapshot(second)));
    expect(byStatus(direct, "conflict")).toEqual([]);
    expect(byStatus(stepwise, "conflict")).toEqual([]);
    expect(byStatus(direct, "create")).toEqual(byStatus(stepwise, "create"));
    expect(byStatus(direct, "create").every((id) => id.endsWith("/trailing-icon"))).toBe(true);
  });

  it("swaps two names without mixing up the variables", () => {
    expect(variable(third, "fixture.highlight")?.name).toBe("fixture/outline");
    expect(variable(third, "fixture.outline")?.name).toBe("fixture/emphasis");
    const changes = pending(diffSync(third, appliedSnapshot(second)));
    for (const id of ["fixture.highlight", "fixture.outline"]) {
      expect(changes.find((change) => change.id === id)?.fields).toEqual(["codeSyntax", "name"]);
    }
    // Bindings follow the variable, not the name: the root stroke stays on the same variable
    // although its token is now called fixture.emphasis.
    const root = badge(third).variants[0]?.root.props;
    expect(root?.kind === "frame" && root.stroke?.color).toBe("fixture.outline");
  });

  it("gives a reused former name its own identity", () => {
    const properties = badge(third).properties;
    expect(properties).toContainEqual(expect.objectContaining({ name: "icon", key: "trailing" }));
    expect(properties).toContainEqual(expect.objectContaining({ name: "glyph", key: "icon" }));
    expect(properties).toContainEqual(
      expect.objectContaining({ name: "showIcon", key: "showTrailing" }),
    );
  });

  it("edits a renamed slot's property in place, and its frames follow by key", () => {
    const [revision] = fixtureRevisions;
    if (!revision) throw new Error("No fixture revision.");
    const renamed = renameListSlot(revision);
    const plan = planSync(buildManifest({ sets: [renamed] }));
    const list = plan.componentSets.find((set) => set.id === "fixture.list");
    expect(list?.properties).toContainEqual(
      expect.objectContaining({ name: "entries", key: "items", type: "SLOT" }),
    );
    const changes = pending(diffSync(plan, appliedSnapshot(first)));
    expect(byStatus(changes, "create")).toEqual([]);
    const slotFrames = changes.filter((change) => change.id.endsWith("/items"));
    expect(slotFrames.length).toBeGreaterThan(0);
    expect(slotFrames.every((change) => change.fields.join() === "name")).toBe(true);
    for (const variant of list?.variants ?? []) {
      const frame = flattenNodes(variant.root).find((node) => node.id.endsWith("/items"));
      expect(frame?.props).toMatchObject({ kind: "frame", name: "entries", slot: "items" });
    }
  });

  it("finds nothing to do on a second sync", () => {
    for (const plan of [first, second, third]) {
      expect(pending(diffSync(plan, appliedSnapshot(plan)))).toEqual([]);
    }
  });

  it("keeps a manual edit made before the rename as a conflict", () => {
    const snapshot = appliedSnapshot(first);
    const id = "fixture.badge/tone=neutral,selected=false/label";
    const observed = snapshot.nodes[id];
    if (!observed) throw new Error(`No node ${id}`);
    snapshot.nodes[id] = { ...observed, actual: { ...observed.actual, name: "Edited" } };
    const changes = diffSync(second, snapshot);
    expect(changes.find((change) => change.id === id)).toMatchObject({
      status: "conflict",
      fields: ["name"],
    });
  });
});
