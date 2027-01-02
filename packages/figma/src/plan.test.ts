import { buildManifest } from "@uiuxengine/components";
import {
  defineContract,
  defineDesign,
  type EngineManifest,
  prop,
  validateProps,
} from "@uiuxengine/core";
import { fixtureSet } from "@uiuxengine/fixtures";
import { describe, expect, it } from "vitest";
import {
  type Change,
  type ComponentSetPlan,
  diffSync,
  emptyIconKeys,
  emptySnapshot,
  flattenNodes,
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
  type VariantPlan,
} from "./index.ts";
import { appliedSnapshot } from "./testing.ts";

const manifest = buildManifest();
const plan = planSync(manifest);
const [button] = plan.componentSets;
if (!button) throw new Error("Expected a Button component set.");

/** A Button variant by axis values, at rest unless `states` says otherwise. */
function variant(axes: string, states = "") {
  const rest = {
    hasLabel: "true",
    hasIcon: "false",
    hasIconEnd: "false",
    pointer: "rest",
    disabled: "false",
    loading: "false",
  };
  const values = Object.fromEntries(
    [...axes.split(", "), ...(states ? states.split(", ") : [])].map((pair) => pair.split("=")),
  );
  const wanted = { ...rest, ...values };
  const found = button?.variants.find((candidate) =>
    Object.entries(wanted).every(([name, value]) => candidate.values[name] === value),
  );
  if (!found) throw new Error(`No variant ${JSON.stringify(wanted)}`);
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
  it("plans the collections with their modes", () => {
    expect(plan.collections.map(({ name, modes }) => ({ name, modes }))).toEqual([
      { name: "Primitives", modes: ["value"] },
      { name: "Color mode", modes: ["light", "dark"] },
      { name: "Theme", modes: ["default"] },
      { name: "Density", modes: ["compact", "standard", "comfortable"] },
    ]);
  });

  it("keeps semantic tokens as aliases of primitives, with scopes and code syntax", () => {
    const colors = plan.collections.find((c) => c.id === "color-mode");
    const primaryBg = colors?.variables.find((v) => v.path === "color.action.primary.bg");
    expect(primaryBg).toMatchObject({
      name: "color/action/primary/bg",
      type: "COLOR",
      values: { light: { alias: "palette.blue.600" }, dark: { alias: "palette.blue.600" } },
      scopes: ["FRAME_FILL", "SHAPE_FILL"],
      codeSyntax: "var(--uiux-color-action-primary-bg)",
      hiddenFromPublishing: false,
    });
    const density = plan.collections.find((c) => c.id === "density");
    expect(density?.variables.find((v) => v.path === "control.height.md")).toMatchObject({
      type: "FLOAT",
      values: {
        compact: { alias: "size.24" },
        standard: { alias: "size.28" },
        comfortable: { alias: "size.32" },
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
  it("has one variant per variant, size, planned content and allowed state combination", () => {
    // Per variant and size: the label alone, with an icon, an end icon or both, and
    // icon-only (ADR 0041). Per content: 3 enabled (by pointer), 1 loading (loading suppresses the
    // pointer) and 2 disabled (with and without loading). Focus only shows the ring, so it's a
    // property.
    expect(button.variants).toHaveLength(4 * 3 * 5 * 6);
    expect(button.variants[0]?.name).toBe(
      "variant=primary, size=sm, hasLabel=true, hasIcon=false, hasIconEnd=false, pointer=rest, disabled=false, loading=false",
    );
    expect(new Set(button.variants.map((v) => v.root.id)).size).toBe(360);
    expect(button.toggles).toEqual(["focus"]);
  });

  it("plans icon-only Buttons with the primary icon only, since an end icon needs a label", () => {
    const content = new Set(
      button.variants.map(({ values }) =>
        [values.hasLabel, values.hasIcon, values.hasIconEnd].join(),
      ),
    );
    expect([...content]).toEqual([
      "true,false,false",
      "true,false,true",
      "true,true,false",
      "true,true,true",
      "false,true,false",
    ]);
  });

  it("plans exactly the label and icon combinations the contracts allow", () => {
    const flags = [false, true];
    for (const { id, extra } of [
      { id: "uiux.button", extra: {} },
      { id: "uiux.link-button", extra: { href: "/" } },
    ]) {
      const contract = manifest.components.find((entry) => entry.contract.id === id)?.contract;
      const set = plan.componentSets.find((candidate) => candidate.id === id);
      if (!contract || !set) throw new Error(`Expected ${id}`);
      const planned = new Set(
        set.variants.map(({ values }) =>
          [values.hasLabel, values.hasIcon, values.hasIconEnd].join(),
        ),
      );
      for (const label of flags) {
        for (const start of flags) {
          for (const end of flags) {
            const { ok } = validateProps(contract, {
              ...extra,
              accessibleLabel: "Name",
              ...(label ? { label: "Label" } : {}),
              ...(start ? { icon: { type: "icon", id: "plus" } } : {}),
              ...(end ? { iconEnd: { type: "icon", id: "plus" } } : {}),
            });
            expect(planned.has([label, start, end].join()), `${id} ${label} ${start} ${end}`).toBe(
              ok,
            );
          }
        }
      }
    }
  });

  it("names variants by the content away from its default, so existing Buttons keep their ids", () => {
    const labelled = variant("variant=primary, size=md");
    expect(labelled.root.id).toBe(
      "uiux.button/variant=primary,size=md,pointer=rest,disabled=false,loading=false",
    );
    expect(variant("variant=primary, size=md", "hasIcon=true").root.id).toBe(
      labelled.root.id.replace(",pointer", ",hasIcon=true,pointer"),
    );
    // Its icon follows from the missing label, so the icon-only id is the one ADR 0040 gave.
    expect(variant("variant=primary, size=md", "hasLabel=false, hasIcon=true").root.id).toBe(
      labelled.root.id.replace(",pointer", ",hasLabel=false,pointer"),
    );
    const ids = button.variants.map((planned) => planned.root.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("makes the label's presence a variant, square without it as in code (ADR 0040)", () => {
    for (const size of ["sm", "md", "lg"]) {
      const iconOnly = variant(`variant=primary, size=${size}`, "hasLabel=false, hasIcon=true");
      expect(iconOnly.root.props).toMatchObject({
        width: { fixed: { variable: `control.height.${size}` } },
        height: { fixed: { variable: `control.height.${size}` } },
        paddingLeft: { value: 0 },
        paddingRight: { value: 0 },
      });
    }
  });

  it("insets a side with an icon or the spinner as far as an icon-only Button's sides (ADR 0041)", () => {
    const padding = (states: string) => {
      const { props } = variant("variant=primary, size=sm", states).root;
      if (props.kind !== "frame") throw new Error("The root isn't a frame");
      return [props.paddingLeft, props.paddingRight];
    };
    const label = { variable: "control.padding-x.sm" };
    const inset = { variable: "control.padding-icon.sm" };
    expect(padding("")).toEqual([label, label]);
    expect(padding("hasIcon=true")).toEqual([inset, label]);
    expect(padding("hasIconEnd=true")).toEqual([label, inset]);
    expect(padding("hasIcon=true, hasIconEnd=true")).toEqual([inset, inset]);
    expect(padding("loading=true")).toEqual([inset, label]);
  });

  it("shows the icons from the content properties, and the spinner in place of the primary icon", () => {
    const md = "variant=primary, size=md";
    const iconOnly = variant(md, "hasLabel=false, hasIcon=true").root;
    expect(part(iconOnly, "icon").visible).toBe(true);
    expect(part(iconOnly, "icon-end").visible).toBe(false);
    const loading = variant(md, "hasLabel=false, hasIcon=true, loading=true").root;
    expect(part(loading, "icon").visible).toBe(false);
    expect(part(variant(md).root, "icon").visible).toBe(false);
    expect(part(variant(md, "hasIconEnd=true").root, "icon-end").visible).toBe(true);
  });

  it("uses the square variant for a Button part without a label, such as Dialog's close", () => {
    const root = plan.componentSets.find((set) => set.id === "uiux.dialog")?.variants[0]?.root;
    if (!root) throw new Error("Expected a Dialog variant.");
    const close = flattenNodes(root).find((node) => node.props.name === "close");
    const component = close?.props.kind === "instance" ? close.props.component : undefined;
    const target = button.variants.find((candidate) => candidate.root.id === component);
    expect(target?.values).toMatchObject({
      variant: "ghost",
      size: "sm",
      hasLabel: "false",
      hasIcon: "true",
      hasIconEnd: "false",
    });
  });

  it("rejects an owned Button with an end icon and no label, rather than dropping the icon", () => {
    const owner = defineContract({
      id: "test.toolbar",
      name: "toolbar",
      version: "0.1.0",
      props: {},
      semantics: { role: "toolbar" },
    });
    const design = defineDesign({
      component: "test.toolbar",
      axes: [],
      states: {},
      root: {
        id: "root",
        kind: "frame",
        layout: { direction: "horizontal" },
        children: [
          {
            id: "more",
            kind: "instance",
            component: "uiux.button",
            props: { accessibleLabel: "More", iconEnd: { type: "icon", id: "chevron-down" } },
          },
        ],
      },
      rules: [],
    });
    expect(() =>
      buildManifest({ sets: [{ namespace: "test", components: [{ contract: owner, design }] }] }),
    ).toThrow("A button's iconEnd follows its label.");
  });

  it("lays out one column per state combination", () => {
    expect(button.columns).toEqual(["pointer", "disabled", "loading"]);
  });

  it("draws the set on the canvas color, so transparent variants show", () => {
    expect(button.fill).toBe("color.bg.canvas");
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
      { name: "hasLabel", type: "VARIANT", values: ["true", "false"], default: "true" },
      { name: "hasIcon", type: "VARIANT", values: ["false", "true"], default: "false" },
      { name: "hasIconEnd", type: "VARIANT", values: ["false", "true"], default: "false" },
      { name: "pointer", type: "VARIANT", values: ["rest", "hover", "pressed"], default: "rest" },
      { name: "disabled", type: "VARIANT", values: ["false", "true"], default: "false" },
      { name: "loading", type: "VARIANT", values: ["false", "true"], default: "false" },
      { name: "focus", type: "BOOLEAN", default: false },
      { name: "icon", type: "INSTANCE_SWAP", default: { icon: "plus" } },
      { name: "label", type: "TEXT", default: "Button" },
      { name: "iconEnd", type: "INSTANCE_SWAP", default: { icon: "chevron-down" } },
    ]);
  });

  it("binds layout and colors to semantic variables", () => {
    const { root } = variant("variant=primary, size=sm", "pointer=hover");
    expect(root.props).toMatchObject({
      kind: "frame",
      direction: "HORIZONTAL",
      primaryAlign: "CENTER",
      counterAlign: "CENTER",
      gap: { variable: "control.gap.sm" },
      paddingLeft: { variable: "control.padding-x.sm" },
      paddingRight: { variable: "control.padding-x.sm" },
      height: { fixed: { variable: "control.height.sm" } },
      width: "hug",
      fill: "color.action.primary.bg-hover",
      stroke: null,
      radius: { variable: "radius.control" },
    });
    expect(variant("variant=secondary, size=md").root.props).toMatchObject({
      fill: "color.action.secondary.bg",
      stroke: { color: "color.action.secondary.border", weight: { variable: "stroke.control" } },
    });
  });

  it("shows optional parts from variant properties and states statically", () => {
    const normal = variant("variant=primary, size=md").root;
    expect(part(normal, "spinner").visible).toBe(false);
    expect(part(normal, "icon").visible).toBe(false);
    expect(part(normal, "label").visible).toBe(true);
    expect(
      part(variant("variant=primary, size=md", "hasLabel=false, hasIcon=true").root, "label")
        .visible,
    ).toBe(false);
    const loading = variant("variant=primary, size=md", "loading=true").root;
    expect(part(loading, "spinner").visible).toBe(true);
    expect(part(loading, "icon").visible).toBe(false);
  });

  it("uses UI/UX Icons line regular for icons and swaps them through slots", () => {
    const { root } = variant("variant=ghost, size=lg", "hasIcon=true");
    expect(part(root, "icon")).toMatchObject({
      icon: { id: "plus", variant: "line", weight: "regular" },
      swap: "icon",
      size: { variable: "icon.size.lg" },
      color: "color.action.ghost.fg",
    });
    expect(part(root, "spinner")).toMatchObject({ swap: null, icon: { id: "spinner" } });
    expect(plan.icons).toEqual([
      { id: "arrow-right", variant: "line", weight: "regular" },
      { id: "check", variant: "line", weight: "regular" },
      { id: "chevron-down", variant: "line", weight: "regular" },
      { id: "envelope", variant: "line", weight: "regular" },
      { id: "file", variant: "line", weight: "regular" },
      { id: "plus", variant: "line", weight: "regular" },
      { id: "search", variant: "line", weight: "regular" },
      { id: "spinner", variant: "line", weight: "regular" },
      { id: "x", variant: "line", weight: "regular" },
    ]);
  });

  it("styles the label with its size's text style", () => {
    for (const size of ["sm", "md", "lg"]) {
      expect(part(variant(`variant=danger, size=${size}`).root, "label")).toEqual({
        kind: "text",
        name: "label",
        visible: true,
        characters: { property: "label", default: "Button" },
        textStyle: `text.control.${size}`,
        fill: "color.action.danger.fg",
      });
    }
  });

  it("draws the focus ring as a layer the focus property shows, except where focus is suppressed", () => {
    const ringOf = (v: VariantPlan) => v.root.children.find((child) => child.props.kind === "ring");
    const focused = variant("variant=primary, size=md");
    expect(ringOf(focused)).toEqual({
      id: `${focused.root.id}/:ring`,
      props: {
        kind: "ring",
        name: "focus-ring",
        visible: { property: "focus" },
        color: "color.focus.ring",
        width: { variable: "stroke.focus" },
        offset: 2,
        radius: 5,
      },
      children: [],
    });
    expect(focused.root.children.at(-1)).toBe(ringOf(focused));
    expect(ringOf(variant("variant=primary, size=md", "loading=true"))).toBeDefined();
    const disabled = button.variants.filter((v) => v.values.disabled === "true");
    expect(disabled).toHaveLength(4 * 3 * 5 * 2);
    expect(disabled.every((v) => v.values.pointer === "rest" && !ringOf(v))).toBe(true);
  });

  it("reports what Figma can't express apart from what the definition could change", () => {
    expect(button.limitations).toEqual([
      '"accessibleLabel" has no visual part, so it isn\'t a Figma property.',
    ]);
    expect(button.warnings).toEqual([]);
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

describe("Checkbox in Figma", () => {
  const checkbox = plan.componentSets.find((set) => set.id === "uiux.checkbox");
  if (!checkbox) throw new Error("Expected a Checkbox component set.");

  it("plans pointer, checked, invalid and disabled as variants, with focus as a ring toggle", () => {
    expect(checkbox.columns).toEqual(["pointer", "checked", "invalid", "disabled"]);
    expect(checkbox.toggles).toEqual(["focus"]);
    // Disabled suppresses the pointer: 2 × 2 × 2 enabled, and 2 × 2 disabled.
    expect(checkbox.variants).toHaveLength(8 + 4);
  });

  it("draws the box and the check, with no layer for the native input", () => {
    for (const variant of checkbox.variants) {
      const names = variant.root.children.map((child) => child.props.name);
      expect(names, variant.name).toEqual(["box", "label"]);
    }
  });
});

describe("composites in Figma", () => {
  const set = (id: string) => {
    const found = plan.componentSets.find((candidate) => candidate.id === id);
    if (!found) throw new Error(`Expected a ${id} component set.`);
    return found;
  };

  it("plans a segment's and a tab's states as variants, with focus as a ring toggle", () => {
    expect(set("uiux.segment").columns).toEqual(["pointer", "checked", "disabled"]);
    expect(set("uiux.tab").columns).toEqual(["pointer", "selected", "disabled"]);
    for (const id of ["uiux.segment", "uiux.tab"]) {
      expect(set(id).toggles, id).toEqual(["focus"]);
    }
    // Disabled suppresses the pointer: 2 × 2 enabled, and 2 disabled. A segment has three sizes.
    expect(set("uiux.tab").variants).toHaveLength(4 + 2);
    expect(set("uiux.segment").variants).toHaveLength(3 * (4 + 2));
  });

  it("draws a segment without a layer for its native radio", () => {
    for (const variant of set("uiux.segment").variants) {
      const names = variant.root.children.map((child) => child.props.name);
      expect(names[0], variant.name).toBe("label");
      expect(names, variant.name).not.toContain("input");
    }
  });

  it("plans the containers as one variant each, and a panel with its focus ring", () => {
    for (const id of ["uiux.tab-list", "uiux.toolbar"]) {
      expect(set(id).variants, id).toHaveLength(1);
      expect(set(id).toggles ?? [], id).toEqual([]);
    }
    expect(set("uiux.tab-panel").variants).toHaveLength(1);
    expect(set("uiux.tab-panel").toggles).toEqual(["focus"]);
  });

  it("gives a segmented control's segments its size in every variant", () => {
    const control = set("uiux.segmented-control");
    expect(control.variants.map(({ name }) => name)).toEqual(["size=sm", "size=md", "size=lg"]);
    const segmentOf = new Map(
      set("uiux.segment").variants.map((variant) => [variant.root.id, variant.values.size]),
    );
    for (const variant of control.variants) {
      const segments = variant.root.children[0]?.children ?? [];
      expect(segments.length).toBeGreaterThan(1);
      for (const { props } of segments) {
        if (props.kind !== "instance") throw new Error("Expected a segment instance.");
        expect(segmentOf.get(props.component), variant.name).toBe(variant.values.size);
        expect(props.height).toBe("fill");
      }
    }
  });

  it("keeps a segment's checked look on its variants, rounded inside the track", () => {
    for (const variant of set("uiux.segment").variants) {
      expect(variant.root.props, variant.name).toMatchObject({
        radius: { variable: "radius.control-inner" },
      });
    }
    const checked = set("uiux.segment").variants.find(
      (variant) => variant.name === "size=md, pointer=rest, checked=true, disabled=false",
    );
    expect(checked?.root.props).toMatchObject({ fill: "color.action.secondary.bg" });
    expect(set("uiux.segmented-control").limitations).toContain(
      `The "checked" look slides between "segments" in code, which Figma doesn't model. Each item's variant shows it.`,
    );
  });

  it("brightens only a segment's text on hover", () => {
    const variant = (name: string) => {
      const found = set("uiux.segment").variants.find((candidate) => candidate.name === name);
      if (found?.root.props.kind !== "frame")
        throw new Error(`Expected the segment variant ${name}.`);
      return found.root.props;
    };
    for (const checked of ["false", "true"]) {
      const rest = variant(`size=md, pointer=rest, checked=${checked}, disabled=false`);
      const hover = variant(`size=md, pointer=hover, checked=${checked}, disabled=false`);
      expect(hover.fill, checked).toEqual(rest.fill);
    }
    expect(variant("size=md, pointer=rest, checked=false, disabled=false").fill).toBe(
      "color.action.ghost.bg",
    );
  });

  it("notes that the selected tab's underline slides in code", () => {
    expect(set("uiux.tab-list").limitations).toContain(
      `The "selected" look slides between "tabs" in code, which Figma doesn't model. Each item's variant shows it.`,
    );
  });
});

describe("Splitter in Figma", () => {
  const splitter = plan.componentSets.find((set) => set.id === "uiux.splitter");
  if (!splitter) throw new Error("Expected a Splitter component set.");

  it("plans two orientations by three pointer states, with focus as a ring toggle", () => {
    expect(splitter.columns).toEqual(["pointer"]);
    expect(splitter.variants).toHaveLength(6);
    expect(splitter.toggles).toEqual(["focus"]);
  });

  it("draws the line in the hit area, and doesn't model the value", () => {
    for (const variant of splitter.variants) {
      const names = variant.root.children.map((child) => child.props.name);
      expect(names[0], variant.name).toBe("line");
    }
    expect(splitter.limitations).toContain(
      '"value" is a number state, which Figma doesn\'t model.',
    );
  });
});

describe("Document tabs in Figma", () => {
  const set = (id: string) => {
    const found = plan.componentSets.find((candidate) => candidate.id === id);
    if (!found) throw new Error(`Expected a ${id} component set.`);
    return found;
  };

  it("shows a preview's name in the italic copy of its text style", () => {
    for (const variant of set("uiux.document-tab").variants) {
      const label = variant.root.children.find(({ props }) => props.name === "label")?.props;
      expect(label, variant.name).toMatchObject({
        textStyle: variant.values.preview === "true" ? "text.control.sm#italic" : "text.control.sm",
        maxWidth: { value: 200 },
      });
    }
    const base = plan.styles.find(({ id }) => id === "text.control.sm");
    if (base?.type !== "TEXT") throw new Error("Expected a text style.");
    expect(plan.styles.find(({ id }) => id === "text.control.sm#italic")).toEqual({
      ...base,
      id: "text.control.sm#italic",
      name: "text/control/sm italic",
      description: `${base.description} Italic.`,
      italic: true,
      literal: { ...base.literal, fontStyle: "Medium Italic" },
    });
  });

  it("keeps the focus ring inside a tab, and scrolls the list sideways", () => {
    for (const { name, root } of set("uiux.document-tab").variants) {
      const ring = root.children.find(({ props }) => props.kind === "ring")?.props;
      expect(ring, name).toMatchObject({ offset: -2, radius: 0, visible: { property: "focus" } });
    }
    const strip = set("uiux.document-tab-list").variants[0]?.root;
    expect(strip?.children.map(({ props }) => props.name)).toEqual(["list", "action"]);
    const list = strip?.children[0]?.props;
    expect(list).toMatchObject({ scroll: "horizontal" });
    expect(list).not.toHaveProperty("maxHeight");
  });
});

describe("Tooltip in Figma", () => {
  it("stands below its control, or after it", () => {
    const tooltip = plan.componentSets.find(({ id }) => id === "uiux.tooltip");
    const open = tooltip?.variants.filter(({ values }) => values.open === "true") ?? [];
    expect(
      open.map(({ values, root }) => [
        values.side,
        root.props.kind === "frame" && root.props.direction,
        root.children.map(({ props }) =>
          props.kind === "frame" ? props.overlay?.side : undefined,
        ),
      ]),
    ).toEqual([
      ["below", "VERTICAL", [undefined, "below"]],
      ["beside", "HORIZONTAL", [undefined, "after"]],
    ]);
  });
});

describe("Popover in Figma", () => {
  it("lines its surface up with the trigger's start or end", () => {
    const popover = plan.componentSets.find(({ id }) => id === "uiux.popover");
    const open = popover?.variants.filter(({ values }) => values.open === "true") ?? [];
    expect(
      open.map(({ values, root }) => [
        values.align,
        root.children.flatMap(({ props }) =>
          props.kind === "frame" && props.overlay ? [props.overlay.align] : [],
        ),
      ]),
    ).toEqual([
      ["start", ["MIN"]],
      ["end", ["MAX"]],
    ]);
  });
});

describe("Link in Figma", () => {
  const link = plan.componentSets.find((set) => set.id === "uiux.link");
  if (!link) throw new Error("Expected a Link component set.");
  const part = (variant: VariantPlan, name: string) =>
    variant.root.children.find((child) => child.props.name === name)?.props;
  const label = (variant: VariantPlan) => {
    const found = part(variant, "label");
    if (found?.kind !== "text") throw new Error(`No label in ${variant.name}`);
    return found;
  };

  it("plans three pointer states by inline, in two tones and sizes, with focus as a ring toggle", () => {
    expect(link.columns).toEqual(["pointer", "inline"]);
    expect(link.variants).toHaveLength(3 * 2 * 2 * 2);
    expect(link.toggles).toEqual(["focus"]);
    expect(link.description).toContain("in the font of its sentence");
    expect(link.limitations).toContain(
      '"href" is where the link goes, which Figma doesn\'t model.',
    );
  });

  it("underlines through the underlined copy of body text, except a standalone link at rest", () => {
    for (const variant of link.variants) {
      const { pointer, inline, size } = variant.values;
      const underlined = inline === "true" || pointer !== "rest";
      expect(label(variant).textStyle, variant.name).toBe(
        underlined ? `text.body.${size}#underline` : `text.body.${size}`,
      );
    }
    const base = plan.styles.find((style) => style.id === "text.body.md");
    expect(plan.styles.find((style) => style.id === "text.body.md#underline")).toEqual({
      ...base,
      id: "text.body.md#underline",
      name: `${base?.name} underlined`,
      description: `${base?.description} Underlined.`.trim(),
      underline: true,
    });
    expect(
      plan.styles.filter((style) => style.id.endsWith("#underline")).map((style) => style.id),
    ).toEqual(["text.body.sm#underline", "text.body.md#underline"]);
  });

  it("is as high as its text", () => {
    for (const { name, root } of link.variants) {
      expect(root.props, name).toMatchObject({ height: "hug" });
      expect(root.props.kind === "frame" && root.props.minHeight, name).toBeUndefined();
    }
  });

  it("hides the end icon on an inline link", () => {
    for (const variant of link.variants) {
      expect(part(variant, "icon-end")?.visible, variant.name).toEqual(
        variant.values.inline === "true" ? false : { property: "showIconEnd" },
      );
    }
  });
});

describe("LinkButton in Figma", () => {
  const linkButton = plan.componentSets.find((set) => set.id === "uiux.link-button");
  const button = plan.componentSets.find((set) => set.id === "uiux.button");
  if (!linkButton || !button) throw new Error("Expected LinkButton and Button component sets.");

  it("plans Button's variants, sizes and content by three pointer states, with focus as a ring toggle", () => {
    expect(linkButton.columns).toEqual(["pointer"]);
    expect(linkButton.variants).toHaveLength(4 * 3 * 5 * 3);
    expect(linkButton.toggles).toEqual(["focus"]);
    expect(new Set(linkButton.variants.map((variant) => variant.values.variant))).toEqual(
      new Set(["primary", "secondary", "ghost", "danger"]),
    );
  });

  it("styles its label as a Button does, without an underline", () => {
    for (const variant of linkButton.variants) {
      const label = variant.root.children.find((child) => child.props.name === "label")?.props;
      if (label?.kind !== "text") continue;
      expect(label.textStyle, variant.name).toBe(`text.control.${variant.values.size}`);
      expect(label.underline, variant.name).toBeUndefined();
    }
  });
});

describe("Select in Figma", () => {
  const select = plan.componentSets.find((set) => set.id === "uiux.select");
  const option = plan.componentSets.find((set) => set.id === "uiux.option");
  if (!select || !option) throw new Error("Expected Select and Option component sets.");
  const list = (variant: VariantPlan) => {
    const found = variant.root.children.find((child) => child.props.name === "list");
    if (!found) throw new Error(`No list in ${variant.name}`);
    return found;
  };

  it("plans state dimensions as variants, with focus as a ring toggle", () => {
    expect(select.variants).toHaveLength(3 * 10);
    expect(select.columns).toEqual(["pointer", "open", "invalid", "disabled"]);
    expect(select.toggles).toEqual(["focus"]);
    expect(option.variants).toHaveLength(6);
  });

  it("places the list below the trigger, as wide as it, scrolling past its maximum height", () => {
    const open = select.variants.find((variant) => variant.values.open === "true");
    if (!open) throw new Error("No open variant");
    expect(list(open).props).toMatchObject({
      kind: "frame",
      visible: true,
      width: "hug",
      maxHeight: { value: 240 },
      scroll: "vertical",
      overlay: {
        anchor: `${open.root.id}/trigger`,
        side: "below",
        align: "MIN",
        offset: expect.any(Number),
        matchWidth: true,
      },
    });
    for (const variant of select.variants) {
      expect(list(variant).props.visible, variant.name).toBe(variant.values.open === "true");
    }
  });
});

describe("Menu in Figma", () => {
  const menu = plan.componentSets.find((set) => set.id === "uiux.menu");
  const item = plan.componentSets.find((set) => set.id === "uiux.menu-item");
  const button = plan.componentSets.find((set) => set.id === "uiux.button");
  if (!menu || !item || !button) throw new Error("Expected Menu, MenuItem and Button sets.");
  const open = menu.variants.find((variant) => variant.values.open === "true");
  if (!open) throw new Error("No open variant");
  const part = (name: string) => {
    const found = open.root.children.find((child) => child.props.name === name);
    if (!found) throw new Error(`No part ${name}`);
    return found.props;
  };

  it("plans the open state as its only variant axis, and items with active and disabled", () => {
    expect(menu.variants.map((variant) => variant.name)).toEqual(["open=false", "open=true"]);
    expect(menu.limitations).toEqual([
      'Overlay "list" flips to the other side when there\'s no room in a browser. Figma shows it on one side.',
    ]);
    expect(menu.warnings).toEqual([]);
    expect(item.variants.map((variant) => variant.name)).toEqual([
      "active=false, disabled=false",
      "active=false, disabled=true",
      "active=true, disabled=false",
      "active=true, disabled=true",
    ]);
  });

  it("makes the trigger a Button instance and places the list below it at its own width", () => {
    const secondary = button.variants.find(
      (variant) =>
        variant.values.variant === "secondary" &&
        variant.values.size === "md" &&
        variant.values.pointer === "rest" &&
        variant.values.disabled === "false" &&
        variant.values.loading === "false",
    );
    expect(part("trigger")).toMatchObject({
      kind: "instance",
      component: secondary?.root.id,
      overrides: { label: "Actions" },
    });
    expect(part("list")).toMatchObject({
      maxHeight: { value: 320 },
      scroll: "vertical",
      overlay: { anchor: `${open.root.id}/trigger`, side: "below", matchWidth: false },
    });
  });
});

describe("layouts beyond the Button", () => {
  const fixtureManifest = buildManifest({ sets: [fixtureSet] });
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
    expect(set.warnings).toContainEqual(
      expect.stringContaining("The root fills its container's width"),
    );
  });

  it("hugs a root that fills without a warning when every slot that takes it makes it fill", () => {
    const engine = planSync(manifest);
    for (const id of ["uiux.option", "uiux.menu-item"]) {
      const set = setOf(id, engine);
      expect(set.variants[0]?.root.props).toMatchObject({ width: "hug" });
      expect(set.warnings).toEqual([]);
    }
  });

  // ADR 0062: what a layout container holds is anything, so its slot names nothing.
  it("plans Stack as a set of its four props, whose rows wrap and whose slot takes anything", () => {
    const stack = setOf("uiux.stack", planSync(manifest));
    expect(stack.variants).toHaveLength(2 * 3 * 3 * 3);
    expect(stack.warnings).toEqual([]);
    expect(stack.properties).toContainEqual(
      expect.objectContaining({ name: "items", type: "SLOT", preferred: [], onlyPreferred: false }),
    );
    for (const { name, root } of stack.variants) {
      const props = nested(root, ["items"]);
      const row = "direction" in props && props.direction === "HORIZONTAL";
      expect("wraps" in props, name).toBe(row);
    }
  });

  it("maps a boolean prop that shows a part to a BOOLEAN property with its default", () => {
    const card = setOf("fixture.card");
    expect(card.properties).toContainEqual({ name: "divided", type: "BOOLEAN", default: false });
    const root = card.variants[0]?.root;
    if (!root) throw new Error("No card variant");
    expect(nested(root, ["divider"]).visible).toEqual({ property: "divided" });
    expect(nested(root, ["footer"]).visible).toEqual({ property: "showMeta" });
  });

  it("plans composite tokens as styles bound to variables, and parts that use them", () => {
    expect(fixturePlan.styles.find((style) => style.id === "text.body.md")).toEqual({
      id: "text.body.md",
      type: "TEXT",
      name: "text/body/md",
      description: "Text that reads as prose and may wrap, such as a description.",
      fontFamily: "font.family.ui",
      fontSize: "font.size.md",
      lineHeight: "font.line-height.md",
      fontWeight: "font.weight.body",
      literal: { fontFamily: "Inter", fontStyle: "Regular", fontSize: 14, lineHeight: 20 },
    });
    const raised = fixturePlan.styles.find((style) => style.id === "shadow.raised");
    expect(raised).toMatchObject({
      type: "EFFECT",
      name: "shadow/raised",
      layers: [
        {
          color: "color.shadow.ambient",
          offsetX: "size.0",
          offsetY: "size.1",
          blur: "size.2",
          spread: "size.0",
        },
        { color: "color.shadow.key", offsetY: "size.4", blur: "size.12" },
      ],
      literal: [{ color: { r: 0, g: 0, b: 0, a: 0.0784 }, offsetY: 1, blur: 2 }, { offsetY: 4 }],
    });
    for (const variant of setOf("fixture.card").variants) {
      const { pointer, selected } = variant.values;
      const flat = pointer === "hover" && selected === "true";
      expect(variant.root.props).toEqual(
        flat
          ? expect.not.objectContaining({ shadow: expect.anything() })
          : expect.objectContaining({ shadow: "shadow.raised" }),
      );
      expect(nested(variant.root, ["header", "title"])).toEqual(
        expect.objectContaining({ textStyle: "text.control.md" }),
      );
      expect(nested(variant.root, ["header", "title"])).not.toHaveProperty("fontSize");
    }
    expect(fixturePlan.collections.map((collection) => collection.id)).not.toContain("styles");
    expect(button.variants[0]?.root.props).not.toHaveProperty("shadow");
  });

  it("gives a component with no axes or states one named variant, which node ids leave out", () => {
    const noticeContract = defineContract({
      id: "acme.notice",
      name: "notice",
      version: "1.0.0",
      props: { message: prop.text({ required: true }) },
      semantics: { role: "status" },
    });
    const noticeDesign = defineDesign({
      component: "acme.notice",
      axes: [],
      states: {},
      root: {
        id: "root",
        kind: "frame",
        layout: { direction: "horizontal" },
        style: { foreground: { token: "color.fg.default" } },
        children: [
          {
            id: "message",
            kind: "text",
            content: { prop: "message" },
            placeholder: "Saved",
            style: { typography: { token: "text.body.md" } },
          },
        ],
      },
      rules: [],
    });
    const notice = planSync(
      buildManifest({
        sets: [
          { namespace: "acme", components: [{ contract: noticeContract, design: noticeDesign }] },
        ],
      }),
    ).componentSets.find(({ id }) => id === "acme.notice");
    expect(notice?.properties.filter(({ type }) => type === "VARIANT")).toEqual([
      { name: "state", type: "VARIANT", values: ["default"], default: "default" },
    ]);
    expect(notice?.variants.map(({ name, root }) => [name, root.id, root.props.name])).toEqual([
      ["state=default", "acme.notice/", "state=default"],
    ]);
  });

  it("plans a VARIANT per state dimension and a variant per combination", () => {
    const card = setOf("fixture.card");
    expect(card.properties.filter((property) => property.type === "VARIANT")).toEqual([
      { name: "pointer", type: "VARIANT", values: ["rest", "hover"], default: "rest" },
      { name: "selected", type: "VARIANT", values: ["false", "true"], default: "false" },
    ]);
    expect(card.variants.map((variant) => variant.name)).toHaveLength(4);
    expect(card.variants[0]?.name).toBe("pointer=rest, selected=false");
    expect(card.variants[0]?.root.id).toBe("fixture.card/pointer=rest,selected=false");
  });

  it("leaves out the combinations a suppressing state rules out", () => {
    const names = setOf("fixture.list-item").variants.map((variant) => variant.name);
    expect(
      names.filter((name) => name.startsWith("size=md") && name.includes("selected=false")),
    ).toEqual([
      "size=md, pointer=rest, active=false, selected=false, disabled=false",
      "size=md, pointer=rest, active=false, selected=false, disabled=true",
      "size=md, pointer=rest, active=true, selected=false, disabled=false",
      "size=md, pointer=hover, active=false, selected=false, disabled=false",
      "size=md, pointer=hover, active=true, selected=false, disabled=false",
      "size=md, pointer=pressed, active=false, selected=false, disabled=false",
      "size=md, pointer=pressed, active=true, selected=false, disabled=false",
    ]);
  });

  it("shows an overlay only in the variants where it is open", () => {
    const set = setOf("fixture.disclosure");
    expect(set.properties).toContainEqual({
      name: "open",
      type: "VARIANT",
      values: ["false", "true"],
      default: "false",
    });
    for (const variant of set.variants) {
      const panel = variant.root.children.find((child) => child.props.name === "panel");
      expect(panel?.props.visible, variant.name).toBe(variant.values.open === "true");
    }
  });

  it("keeps a frame's shadow as its style, beside the ring layer the focus property shows", () => {
    const card = setOf("fixture.card");
    const [rest] = card.variants;
    expect(rest?.root.props).toMatchObject({ shadow: "shadow.raised" });
    expect(rest?.root.children.at(-1)?.props).toMatchObject({
      kind: "ring",
      visible: { property: "focus" },
      offset: 2,
    });
    const flat = card.variants.find((variant) => variant.name === "pointer=hover, selected=true");
    expect(flat?.root.props).not.toHaveProperty("shadow");
    expect(flat?.root.children.at(-1)?.props.kind).toBe("ring");
    expect(card.limitations).toEqual([]);
    expect(card.warnings).toEqual([]);
  });
});

describe("composition in Figma", () => {
  const fixturePlan = planSync(buildManifest({ sets: [fixtureSet] }));
  const setOf = (id: string) => {
    const found = fixturePlan.componentSets.find((set) => set.id === id);
    if (!found) throw new Error(`No component set ${id}`);
    return found;
  };
  const variantOf = (id: string, values: Record<string, string>) => {
    const found = setOf(id).variants.find((variant) =>
      Object.entries(values).every(([name, value]) => variant.values[name] === value),
    );
    if (!found) throw new Error(`No variant of ${id} with ${JSON.stringify(values)}`);
    return found;
  };
  const part = (root: NodePlan, name: string) => {
    const found = root.children.find((child) => child.props.name === name);
    if (!found) throw new Error(`No part ${name}`);
    return found;
  };
  const card = variantOf("fixture.card", { pointer: "rest", selected: "false" });

  it("gives wrapping and truncating text a width and a line limit, and other text neither", () => {
    expect(part(card.root, "description").props).toMatchObject({ width: "fill", maxLines: 3 });
    const title = part(part(card.root, "header"), "title").props;
    expect(title).not.toHaveProperty("width");
    expect(title).not.toHaveProperty("maxLines");
    const item = variantOf("fixture.list-item", { size: "md", pointer: "rest", disabled: "false" });
    expect(part(part(item.root, "text"), "label").props).toMatchObject({
      width: "fill",
      maxLines: 1,
    });
    for (const node of flattenNodes(button.variants[0]?.root as NodePlan)) {
      expect(node.props).not.toHaveProperty("maxLines");
    }
  });

  it("plans components after the components they contain", () => {
    const order = fixturePlan.componentSets.map((set) => set.id);
    const before = (child: string, parent: string) =>
      expect(order.indexOf(child), `${child} before ${parent}`).toBeLessThan(order.indexOf(parent));
    before("uiux.button", "fixture.card");
    before("fixture.list", "fixture.card");
    before("fixture.list-item", "fixture.list");
  });

  it("makes an owned part an instance of the child's variant, with its properties set", () => {
    const button = variantOf("uiux.button", {
      variant: "secondary",
      size: "sm",
      pointer: "rest",
      disabled: "false",
      loading: "false",
    });
    expect(part(card.root, "action").props).toEqual({
      kind: "instance",
      name: "action",
      visible: { property: "showActionLabel" },
      component: button.root.id,
      overrides: { focus: false, label: "Open" },
      width: "hug",
      height: "hug",
      swap: null,
    });
    expect(setOf("fixture.card").limitations).not.toContainEqual(
      expect.stringContaining('"actionLabel"'),
    );
  });

  it("makes a single slot a SLOT property for one accepted component, with its placeholder", () => {
    const list = variantOf("fixture.list", {});
    expect(setOf("fixture.card").properties).toContainEqual({
      name: "content",
      type: "SLOT",
      description: "",
      preferred: ["fixture.list"],
      min: null,
      max: 1,
      stretch: true,
      onlyPreferred: true,
      emptyByDefault: false,
    });
    const content = part(card.root, "content");
    expect(content.props).toMatchObject({
      kind: "frame",
      name: "content",
      visible: { property: "showContent" },
      slot: "content",
    });
    expect(content.children).toEqual([
      {
        id: `${content.id}/0`,
        props: expect.objectContaining({
          kind: "instance",
          name: "List",
          component: list.root.id,
          width: "fill",
          swap: null,
        }),
        children: [],
      },
    ]);
  });

  it("shows an optional slot with placeholder content by default, as previews do", () => {
    expect(setOf("fixture.card").properties).toContainEqual(
      expect.objectContaining({ name: "showContent", type: "BOOLEAN", default: true }),
    );
    const dialog = plan.componentSets.find((set) => set.id === "uiux.dialog");
    expect(dialog?.properties).toContainEqual(
      expect.objectContaining({ name: "showActions", type: "BOOLEAN", default: true }),
    );
  });

  it("makes a multiple slot a SLOT property whose default content is its placeholders", () => {
    expect(setOf("fixture.list").properties).toContainEqual(
      expect.objectContaining({ name: "items", type: "SLOT", min: 1, max: null }),
    );
    const list = variantOf("fixture.list", {});
    const items = part(list.root, "items");
    expect(items.props).toMatchObject({
      kind: "frame",
      direction: "VERTICAL",
      width: "fill",
      slot: "items",
    });
    const item = (disabled: string) =>
      variantOf("fixture.list-item", { size: "md", pointer: "rest", disabled }).root.id;
    expect(items.children.map((child) => [child.id, child.props])).toEqual([
      [
        `${items.id}/0`,
        expect.objectContaining({
          component: item("false"),
          overrides: {
            label: "Inbox",
            detail: "12 unread",
            showDetail: true,
            showIcon: false,
          },
          width: "fill",
        }),
      ],
      [
        `${items.id}/1`,
        expect.objectContaining({
          component: item("false"),
          overrides: expect.objectContaining({ label: "Drafts", showDetail: false }),
        }),
      ],
      [`${items.id}/2`, expect.objectContaining({ component: item("true") })],
    ]);
  });
});

describe("diffSync", () => {
  it("creates everything in an empty document", () => {
    const summary = summarize(diffSync(plan, emptySnapshot()), emptySnapshot());
    const count = (node: NodePlan): number =>
      1 + node.children.reduce((sum, child) => sum + count(child), 0);
    const nodesOf = (set: ComponentSetPlan) =>
      set.variants.reduce((sum, variant) => sum + count(variant.root), 0);
    const focusableVariants = 240;
    expect(nodesOf(button)).toBe(360 * 5 + focusableVariants);
    const nodes = plan.componentSets.reduce((sum, set) => sum + nodesOf(set), 0);
    const variables = plan.collections.reduce((sum, c) => sum + c.variables.length, 0);
    expect(summary).toEqual({
      create:
        plan.collections.length +
        variables +
        plan.styles.length +
        plan.componentSets.length +
        nodes,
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
    expect(updates).toHaveLength(4 * 5 * 6);
    expect(updates.every((u) => u.status === "update" && u.id.includes("size=lg"))).toBe(true);
    expect(updates[0]?.fields).toEqual(["gap"]);
  });

  it("updates variables when a token value changes", () => {
    const changed = withDesignChange((m) => {
      const colors = m.tokens.collections.find((c) => c.id === "color-mode");
      const token = colors?.tokens.find((t) => t.path === "color.action.primary.bg");
      if (token) token.values.dark = { alias: "palette.blue.500" };
    });
    const updates = diffSync(changed, appliedSnapshot(plan)).filter(
      (c) => c.status !== "unchanged",
    );
    expect(updates).toEqual([
      {
        kind: "variable",
        id: "color.action.primary.bg",
        label: "Color mode / color/action/primary/bg",
        status: "update",
        fields: ["values"],
      },
    ]);
  });

  it("reports a manual edit as a conflict", () => {
    const snapshot = appliedSnapshot(plan);
    const id = variant("variant=primary, size=md").root.id;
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
    const id = variant("variant=ghost, size=md").root.id;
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
    snapshot.nodes["uiux.button/variant=huge,size=md,state=default"] = {
      actual: plan.componentSets[0]?.variants[0]?.root.props as never,
    };
    expect(summarize(diffSync(plan, snapshot), snapshot).obsolete).toEqual([
      "uiux.button/variant=huge,size=md,state=default",
    ]);
  });
});

describe("icon keys", () => {
  const keys = {
    source: "UI/UX Icons",
    capturedAt: "2026-11-27",
    icons: { plus: { set: "set-plus", variants: { "variant=line, weight=regular": "k-plus-lr" } } },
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
      { ...keys, icons: { plus: { set: "s", variants: { "variant=line, weight=regular": 1 } } } },
      { ...keys, icons: { plus: { variants: {} } } },
    ]) {
      expect(isIconKeyMap(bad), JSON.stringify(bad)).toBe(false);
    }
  });

  it("normalizes names captured from the library file", () => {
    expect(normalizeIconName("Icons / Chevron Down")).toBe("chevron-down");
    expect(normalizeVariantName("Weight=Regular, Variant=Line")).toBe(
      "variant=line, weight=regular",
    );
  });

  it("looks up component keys and maps keys back to icons", () => {
    expect(iconComponentKey(keys, { id: "plus", variant: "line", weight: "regular" })).toBe(
      "k-plus-lr",
    );
    expect(
      iconComponentKey(keys, { id: "plus", variant: "solid", weight: "bold" }),
    ).toBeUndefined();
    expect(
      iconComponentKey(keys, { id: "constructor", variant: "line", weight: "regular" }),
    ).toBeUndefined();
    expect(reverseIconKeys(keys).get("k-plus-lr")).toEqual({
      id: "plus",
      variant: "line",
      weight: "regular",
    });
  });
});

describe("parseManifest", () => {
  it("accepts the generated manifest and rejects other versions", () => {
    expect(parseManifest(JSON.parse(JSON.stringify(manifest)))).toEqual(manifest);
    for (const manifestVersion of [6, 8]) {
      expect(() => parseManifest({ ...manifest, manifestVersion })).toThrow(
        /Unsupported manifest version/,
      );
    }
    expect(() => parseManifest("nope")).toThrow();
  });

  it("rejects a manifest that is missing parts the plugin reads", () => {
    const { icons: _icons, ...withoutIcons } = manifest;
    expect(() => parseManifest(withoutIcons)).toThrow(/no icon defaults/);
    expect(() => parseManifest({ ...manifest, components: [{ id: "uiux.button" }] })).toThrow(
      /Component 0 in the manifest has no contract or design/,
    );
  });

  it("checks every contract and design with core, against the manifest's own tokens", () => {
    const [first, ...rest] = manifest.components;
    if (!first) throw new Error("No components.");
    const unknownToken = {
      ...first,
      design: {
        ...first.design,
        root: {
          ...first.design.root,
          style: { ...first.design.root.style, fill: { token: "color.nowhere" } },
        },
      },
    };
    expect(() => parseManifest({ ...manifest, components: [unknownToken, ...rest] })).toThrow(
      /invalid definitions:\n.*color\.nowhere/,
    );
    const misnamed = { ...first, contract: { ...first.contract, id: "Not An Id" } };
    expect(() => parseManifest({ ...manifest, components: [misnamed, ...rest] })).toThrow(
      /invalid definitions/,
    );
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
