import { buildManifest } from "@uiuxengine/components";
import type { EngineManifest } from "@uiuxengine/core";
import { fixtures } from "@uiuxengine/fixtures";
import { describe, expect, it } from "vitest";
import {
  type Change,
  diffSync,
  emptyIconKeys,
  emptySnapshot,
  iconComponentKey,
  isIconKeyMap,
  type NodePlan,
  normalizeIconName,
  normalizeVariantName,
  parseManifest,
  planSync,
  reverseIconKeys,
  type SyncPlan,
  summarize,
  unverifiedChanges,
} from "./index.ts";
import { appliedSnapshot } from "./testing.ts";

const manifest = buildManifest();
const plan = planSync(manifest);
const [button] = plan.componentSets;
if (!button) throw new Error("Expected a Button component set.");

function variant(values: string) {
  const found = button?.variants.find((candidate) => candidate.name === values);
  if (!found) throw new Error(`No variant ${values}`);
  return found;
}

function part(root: NodePlan, name: string) {
  const found = root.children.find((child) => child.props.name === name);
  if (!found) throw new Error(`No part ${name}`);
  return found.props;
}

function withDesignChange(change: (m: EngineManifest) => void): SyncPlan {
  const copy = structuredClone(manifest);
  change(copy);
  return planSync(copy);
}

describe("variables", () => {
  it("plans the three collections with their modes", () => {
    expect(plan.collections.map(({ name, modes }) => ({ name, modes }))).toEqual([
      { name: "Primitives", modes: ["value"] },
      { name: "Theme", modes: ["light", "dark"] },
      { name: "Density", modes: ["compact", "standard", "comfortable"] },
    ]);
  });

  it("keeps semantic tokens as aliases of primitives, with scopes and code syntax", () => {
    const theme = plan.collections.find((c) => c.id === "theme");
    const primaryBg = theme?.variables.find((v) => v.path === "color.action.primary.bg");
    expect(primaryBg).toMatchObject({
      name: "color/action/primary/bg",
      type: "COLOR",
      values: { light: { alias: "palette.blue.600" }, dark: { alias: "palette.blue.600" } },
      scopes: ["FRAME_FILL", "SHAPE_FILL"],
      codeSyntax: "var(--ue-color-action-primary-bg)",
      hiddenFromPublishing: false,
    });
    const density = plan.collections.find((c) => c.id === "density");
    expect(density?.variables.find((v) => v.path === "control.height.md")).toMatchObject({
      type: "FLOAT",
      values: {
        compact: { alias: "size.28" },
        standard: { alias: "size.32" },
        comfortable: { alias: "size.40" },
      },
      scopes: ["WIDTH_HEIGHT"],
    });
  });

  it("converts primitive literals and hides primitives from pickers", () => {
    const primitives = plan.collections.find((c) => c.id === "primitives");
    const white = primitives?.variables.find((v) => v.path === "palette.neutral.0");
    expect(white).toMatchObject({
      values: { value: { r: 1, g: 1, b: 1, a: 1 } },
      scopes: [],
      hiddenFromPublishing: true,
    });
    const sans = primitives?.variables.find((v) => v.path === "font.family.sans");
    expect(sans?.values).toEqual({ value: "Inter" });
  });
});

describe("component set", () => {
  it("has one variant per variant, size and state", () => {
    expect(button.variants).toHaveLength(4 * 3 * 5);
    expect(button.variants[0]?.name).toBe("variant=primary, size=sm, state=default");
    expect(new Set(button.variants.map((v) => v.root.id)).size).toBe(60);
  });

  it("maps contract props to Figma component properties", () => {
    expect(button.properties).toEqual([
      {
        name: "variant",
        type: "VARIANT",
        values: ["primary", "secondary", "ghost", "danger"],
        default: "secondary",
      },
      { name: "size", type: "VARIANT", values: ["sm", "md", "lg"], default: "md" },
      {
        name: "state",
        type: "VARIANT",
        values: ["default", "hover", "pressed", "disabled", "loading"],
        default: "default",
      },
      { name: "leadingIcon", type: "INSTANCE_SWAP", default: { icon: "plus" } },
      { name: "label", type: "TEXT", default: "Button" },
      { name: "trailingIcon", type: "INSTANCE_SWAP", default: { icon: "chevron-down" } },
      { name: "showLeadingIcon", type: "BOOLEAN", default: false },
      { name: "showLabel", type: "BOOLEAN", default: true },
      { name: "showTrailingIcon", type: "BOOLEAN", default: false },
    ]);
  });

  it("binds layout and colors to semantic variables", () => {
    const { root } = variant("variant=primary, size=sm, state=hover");
    expect(root.props).toMatchObject({
      kind: "frame",
      direction: "HORIZONTAL",
      primaryAlign: "CENTER",
      counterAlign: "CENTER",
      gap: { variable: "control.gap.sm" },
      paddingX: { variable: "control.padding-x.sm" },
      height: { fixed: { variable: "control.height.sm" } },
      width: "hug",
      fill: "color.action.primary.bg-hover",
      stroke: null,
      radius: { variable: "radius.control" },
    });
    expect(variant("variant=secondary, size=md, state=default").root.props).toMatchObject({
      fill: "color.action.secondary.bg",
      stroke: { color: "color.action.secondary.border", weight: { variable: "stroke.control" } },
    });
  });

  it("shows optional parts through boolean properties and states statically", () => {
    const normal = variant("variant=primary, size=md, state=default").root;
    expect(part(normal, "spinner").visible).toBe(false);
    expect(part(normal, "leading-icon").visible).toEqual({ property: "showLeadingIcon" });
    expect(part(normal, "label").visible).toEqual({ property: "showLabel" });
    const loading = variant("variant=primary, size=md, state=loading").root;
    expect(part(loading, "spinner").visible).toBe(true);
    expect(part(loading, "leading-icon").visible).toBe(false);
  });

  it("uses UI/UX Icons line regular for icons and swaps them through slots", () => {
    const { root } = variant("variant=ghost, size=lg, state=default");
    expect(part(root, "leading-icon")).toMatchObject({
      icon: { id: "plus", style: "line", weight: "regular" },
      swap: "leadingIcon",
      size: { variable: "icon.size.lg" },
      color: "color.action.ghost.fg",
    });
    expect(part(root, "spinner")).toMatchObject({ swap: null, icon: { id: "spinner" } });
    expect(plan.icons).toEqual([
      { id: "chevron-down", style: "line", weight: "regular" },
      { id: "plus", style: "line", weight: "regular" },
      { id: "spinner", style: "line", weight: "regular" },
    ]);
  });

  it("styles the label from tokens", () => {
    expect(part(variant("variant=danger, size=md, state=default").root, "label")).toMatchObject({
      characters: { property: "label", default: "Button" },
      fontFamily: "Inter",
      fontStyle: "Medium",
      fontSize: { variable: "control.font-size.md" },
      lineHeight: { variable: "control.line-height.md" },
      fill: "color.action.danger.fg",
    });
  });

  it("reports what Figma can't express", () => {
    expect(button.unsupported).toEqual([
      '"accessibleLabel" has no visual part, so it isn\'t a Figma property.',
      expect.stringContaining('Rule "icon-only-sm" applies when "label" is absent.'),
      expect.stringContaining('Rule "icon-only-md"'),
      expect.stringContaining('Rule "icon-only-lg"'),
    ]);
  });

  it("is deterministic and changes its hash when the design changes", () => {
    expect(planSync(manifest)).toEqual(plan);
    const changed = withDesignChange((m) => {
      const root = m.components[0]?.design.root;
      if (root) root.layout = { ...root.layout, gap: { token: "control.gap.lg" } };
    });
    expect(changed.componentSets[0]?.hash).not.toBe(button.hash);
  });
});

describe("layouts beyond the Button", () => {
  const fixtureManifest = buildManifest({ components: fixtures });
  const fixturePlan = planSync(fixtureManifest);
  const setOf = (id: string, target = fixturePlan) => {
    const found = target.componentSets.find((set) => set.id === id);
    if (!found) throw new Error(`No component set ${id}`);
    return found;
  };
  const nested = (root: NodePlan, path: string[]) =>
    path.reduce((node, name) => {
      const child = node.children.find((candidate) => candidate.props.name === name);
      if (!child) throw new Error(`No part ${name}`);
      return child;
    }, root).props;

  it("gives a root that fills a fixed size from its limit, and keeps the limit", () => {
    const card = setOf("fixture.card").variants[0]?.root;
    expect(card?.props).toMatchObject({
      width: { fixed: { value: 320 } },
      maxWidth: { value: 320 },
    });
    const item = setOf("fixture.list-item").variants[0]?.root;
    expect(item?.props).toMatchObject({
      width: { fixed: { value: 240 } },
      minWidth: { value: 240 },
      minHeight: { variable: "control.height.sm" },
    });
  });

  it("lets nested frames fill their parent", () => {
    const item = setOf("fixture.list-item").variants[0]?.root;
    if (!item) throw new Error("No list item variant");
    expect(nested(item, ["text"])).toMatchObject({ direction: "VERTICAL", width: "fill" });
    expect(nested(item, ["text", "detail"]).visible).toEqual({ property: "showDetail" });
  });

  it("hugs and reports a root that fills without a limit", () => {
    const changed = structuredClone(fixtureManifest);
    const card = changed.components.find((component) => component.id === "fixture.card");
    if (card) {
      const { maxWidth: _maxWidth, ...layout } = card.design.root.layout;
      card.design.root.layout = layout;
    }
    const set = setOf("fixture.card", planSync(changed));
    expect(set.variants[0]?.root.props).toMatchObject({ width: "hug" });
    expect(set.unsupported).toEqual([
      expect.stringContaining("The root fills its container's width"),
    ]);
  });

  it("maps a boolean prop that shows a part to a BOOLEAN property with its default", () => {
    const card = setOf("fixture.card");
    expect(card.properties).toContainEqual({ name: "divided", type: "BOOLEAN", default: false });
    const root = card.variants[0]?.root;
    if (!root) throw new Error("No card variant");
    expect(nested(root, ["divider"]).visible).toEqual({ property: "divided" });
    expect(nested(root, ["footer"]).visible).toEqual({ property: "showMeta" });
  });

  it("plans a component with no axes as one variant per state", () => {
    expect(setOf("fixture.card").variants.map((variant) => variant.name)).toEqual([
      "state=default",
      "state=hover",
      "state=selected",
    ]);
  });
});

describe("diffSync", () => {
  it("creates everything in an empty document", () => {
    const summary = summarize(diffSync(plan, emptySnapshot()), emptySnapshot());
    const nodes = 60 * 5;
    const variables = plan.collections.reduce((sum, c) => sum + c.variables.length, 0);
    expect(summary).toEqual({
      create: 3 + variables + 1 + nodes,
      update: 0,
      unchanged: 0,
      conflict: 0,
      obsolete: [],
    });
  });

  it("has nothing to do when the document matches", () => {
    const changes = diffSync(plan, appliedSnapshot(plan));
    expect(changes.every((change) => change.status === "unchanged")).toBe(true);
  });

  it("updates only the nodes a design change affects", () => {
    const changed = withDesignChange((m) => {
      const rule = m.components[0]?.design.rules.find((r) => r.id === "size-lg");
      const root = rule?.set.root;
      if (root?.layout) root.layout = { ...root.layout, gap: { token: "control.gap.md" } };
    });
    const updates = diffSync(changed, appliedSnapshot(plan)).filter(
      (c) => c.status !== "unchanged",
    );
    expect(updates).toHaveLength(4 * 5);
    expect(updates.every((u) => u.status === "update" && u.id.includes("size=lg"))).toBe(true);
    expect(updates[0]?.fields).toEqual(["gap"]);
  });

  it("updates variables when a token value changes", () => {
    const changed = withDesignChange((m) => {
      const theme = m.tokens.collections.find((c) => c.id === "theme");
      const token = theme?.tokens.find((t) => t.path === "color.action.primary.bg");
      if (token) token.values.dark = { alias: "palette.blue.500" };
    });
    const updates = diffSync(changed, appliedSnapshot(plan)).filter(
      (c) => c.status !== "unchanged",
    );
    expect(updates).toEqual([
      {
        kind: "variable",
        id: "color.action.primary.bg",
        label: "Theme / color/action/primary/bg",
        status: "update",
        fields: ["values"],
      },
    ]);
  });

  it("reports a manual edit as a conflict", () => {
    const snapshot = appliedSnapshot(plan);
    const id = variant("variant=primary, size=md, state=default").root.id;
    const observed = snapshot.nodes[id];
    if (!observed) throw new Error("missing node");
    snapshot.nodes[id] = {
      ...observed,
      actual: { ...observed.actual, name: "Renamed", fill: null } as never,
    };
    const conflicts = diffSync(plan, snapshot).filter((c) => c.status === "conflict");
    expect(conflicts).toEqual([expect.objectContaining({ id, fields: ["fill", "name"] })]);
  });

  it("refreshes paints that are bound correctly but render an out-of-date color", () => {
    const snapshot = appliedSnapshot(plan);
    const id = variant("variant=ghost, size=md, state=default").root.id;
    const observed = snapshot.nodes[id];
    if (!observed) throw new Error("missing node");
    snapshot.nodes[id] = { ...observed, stale: ["stroke", "fill"] };
    const pending = diffSync(plan, snapshot).filter((c) => c.status !== "unchanged");
    expect(pending).toEqual([
      expect.objectContaining({ id, status: "update", fields: ["fill", "stroke"] }),
    ]);
  });

  it("lists Engine objects the plan no longer contains", () => {
    const snapshot = appliedSnapshot(plan);
    snapshot.nodes["engine.button/variant=huge,size=md,state=default"] = {
      actual: plan.componentSets[0]?.variants[0]?.root.props as never,
    };
    expect(summarize(diffSync(plan, snapshot), snapshot).obsolete).toEqual([
      "engine.button/variant=huge,size=md,state=default",
    ]);
  });
});

describe("icon keys", () => {
  const keys = {
    source: "UI/UX Icons",
    capturedAt: "2026-11-27",
    icons: { plus: { set: "set-plus", variants: { "style=line, weight=regular": "k-plus-lr" } } },
  };

  it("accepts only well-formed key maps", () => {
    expect(isIconKeyMap(keys)).toBe(true);
    expect(isIconKeyMap(emptyIconKeys())).toBe(true);
    for (const bad of [
      null,
      [],
      { icons: {} },
      { ...keys, icons: [] },
      { ...keys, icons: { "../x": keys.icons.plus } },
      { ...keys, icons: { plus: { set: "s", variants: { "style=line, weight=regular": 1 } } } },
      { ...keys, icons: { plus: { variants: {} } } },
    ]) {
      expect(isIconKeyMap(bad), JSON.stringify(bad)).toBe(false);
    }
  });

  it("normalizes names captured from the library file", () => {
    expect(normalizeIconName("Icons / Chevron Down")).toBe("chevron-down");
    expect(normalizeVariantName("Weight=Regular, Style=Line")).toBe("style=line, weight=regular");
  });

  it("looks up component keys and maps keys back to icons", () => {
    expect(iconComponentKey(keys, { id: "plus", style: "line", weight: "regular" })).toBe(
      "k-plus-lr",
    );
    expect(iconComponentKey(keys, { id: "plus", style: "solid", weight: "bold" })).toBeUndefined();
    expect(
      iconComponentKey(keys, { id: "constructor", style: "line", weight: "regular" }),
    ).toBeUndefined();
    expect(reverseIconKeys(keys).get("k-plus-lr")).toEqual({
      id: "plus",
      style: "line",
      weight: "regular",
    });
  });
});

describe("parseManifest", () => {
  it("accepts the generated manifest and rejects other versions", () => {
    expect(parseManifest(JSON.parse(JSON.stringify(manifest)))).toEqual(manifest);
    expect(() => parseManifest({ ...manifest, manifestVersion: 2 })).toThrow(
      /Unsupported manifest version/,
    );
    expect(() => parseManifest("nope")).toThrow();
  });
});

describe("unverifiedChanges", () => {
  const change = (id: string, status: Change["status"], fields: string[] = []): Change => ({
    kind: "node",
    id,
    label: id,
    status,
    fields,
  });

  it("is empty when everything reads back as applied", () => {
    expect(
      unverifiedChanges([change("a", "update", ["radius"])], [change("a", "unchanged")], {
        overwriteConflicts: false,
      }),
    ).toEqual([]);
  });

  it("expects kept conflicts to remain, but not overwritten ones", () => {
    const before = [change("a", "conflict", ["radius"])];
    const after = [change("a", "conflict", ["radius"])];
    expect(unverifiedChanges(before, after, { overwriteConflicts: false })).toEqual([]);
    expect(unverifiedChanges(before, after, { overwriteConflicts: true })).toEqual(after);
  });

  it("reports anything else that still differs", () => {
    const after = [change("a", "update", ["fill"]), change("b", "create")];
    expect(
      unverifiedChanges([change("a", "update", ["fill"])], after, { overwriteConflicts: false }),
    ).toEqual(after);
  });
});
