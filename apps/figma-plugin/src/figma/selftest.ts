import { stableStringify } from "@uiuxengine/core";
import {
  type Change,
  type ComponentSetPlan,
  diffSync,
  flattenNodes,
  type IconKeyMap,
  iconVariantId,
  propertyKey,
  type SyncPlan,
  summarize,
  unverifiedChanges,
  type VariableValue,
} from "../plan/index.ts";
import { applySync, loadInstanceFonts, removeObjects } from "./apply.ts";
import { createIconIdentifier, prepareIcons } from "./icons.ts";
import {
  type Handles,
  NAMESPACE,
  overlayBox,
  propertyBaseName,
  readDocument,
  referencesOf,
} from "./read.ts";
export interface SelfTestStep {
  name: string;
  ok: boolean;
  detail: string;
}

const PAGE_NAME = "Engine self-test";
const PAGE_ROLE = "self-test";
const OVERRIDE = "Self-test override";
const NESTED_OVERRIDE = "Nested override";
const BLOCK_OVERRIDE = "Self-test title";
const LONG_TEXT = "with more words than fit on one line";

class StepFailed extends Error {}

function pending(changes: readonly Change[]): Change[] {
  return changes.filter((change) => change.status !== "unchanged");
}

function describe(changes: readonly Change[], errors: readonly string[] = []): string {
  return [
    ...errors,
    ...changes
      .slice(0, 5)
      .map((change) => `${change.status}: ${change.label} (${change.fields.join(", ")})`),
    ...(changes.length > 5 ? [`and ${changes.length - 5} more`] : []),
  ].join("\n");
}

/** The same plan with a literal corner radius on every variant root, as a design change. */
function withRootRadius(plan: SyncPlan, radius: number): SyncPlan {
  return {
    ...plan,
    componentSets: plan.componentSets.map((set) => ({
      ...set,
      variants: set.variants.map((variant) => ({
        ...variant,
        root:
          variant.root.props.kind === "frame"
            ? { ...variant.root, props: { ...variant.root.props, radius: { value: radius } } }
            : variant.root,
      })),
    })),
  };
}

function withoutLastVariant(plan: SyncPlan, set: ComponentSetPlan): SyncPlan {
  return {
    ...plan,
    componentSets: plan.componentSets.map((candidate) =>
      candidate === set ? { ...set, variants: set.variants.slice(0, -1) } : candidate,
    ),
  };
}

/** The nested instance a placed instance shows for a planned part, by layer name. */
function nestedInstance(instance: InstanceNode, name: string): InstanceNode | undefined {
  const found = instance.findOne((node) => node.type === "INSTANCE" && node.name === name);
  return found?.type === "INSTANCE" ? found : undefined;
}

function textPropertyOf(instance: InstanceNode): string | undefined {
  return Object.keys(instance.componentProperties).find(
    (name) => instance.componentProperties[name]?.type === "TEXT",
  );
}

function overlaps(a: SceneNode, b: SceneNode): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

function anyOverlap(nodes: readonly SceneNode[]): boolean {
  return nodes.some((a, index) => nodes.slice(index + 1).some((b) => overlaps(a, b)));
}

async function removeScratchPages(): Promise<void> {
  for (const page of figma.root.children) {
    if (page.getSharedPluginData(NAMESPACE, "role") !== PAGE_ROLE) continue;
    if (figma.currentPage === page) {
      const other = figma.root.children.find((candidate) => candidate !== page);
      if (other) await figma.setCurrentPageAsync(other);
    }
    page.remove();
  }
}

/** A variable's value in the given modes, following aliases. Unlisted collections use their first. */
function planValue(plan: SyncPlan, path: string, modes: Record<string, string>): VariableValue {
  for (const collection of plan.collections) {
    const variable = collection.variables.find((candidate) => candidate.path === path);
    if (!variable) continue;
    const value = variable.values[modes[collection.id] ?? collection.modes[0] ?? ""];
    if (value === undefined) throw new Error(`${path} has no value in ${JSON.stringify(modes)}.`);
    return typeof value === "object" && "alias" in value
      ? planValue(plan, value.alias, modes)
      : value;
  }
  throw new Error(`No variable "${path}".`);
}

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Where a styled instance under explicit modes differs from the values its styles' variables have
 * in those modes.
 */
function modeMismatches(
  instance: InstanceNode,
  plan: SyncPlan,
  modes: Record<string, string>,
  handles: Handles,
): string[] {
  const styleOf = (id: string) =>
    plan.styles.find((style) => handles.styles.get(style.id)?.id === id);
  const problems: string[] = [];
  const expect = (label: string, actual: number, path: string) => {
    const expected = planValue(plan, path, modes);
    const value = typeof expected === "object" ? (expected as { a: number }).a : Number(expected);
    if (round(actual) !== round(value)) problems.push(`${label}: ${actual}, expected ${value}`);
  };
  const shadow = styleOf(instance.effectStyleId);
  if (shadow?.type === "EFFECT") {
    shadow.layers.forEach((layer, index) => {
      const effect = instance.effects[index];
      if (effect?.type !== "DROP_SHADOW") {
        problems.push(`effect ${index} is ${effect?.type ?? "missing"}`);
        return;
      }
      expect(`effect ${index} alpha`, effect.color.a, layer.color);
      expect(`effect ${index} y`, effect.offset.y, layer.offsetY);
      expect(`effect ${index} blur`, effect.radius, layer.blur);
    });
  } else problems.push("the root has no Engine effect style");
  for (const text of instance.findAllWithCriteria({ types: ["TEXT"] })) {
    const style = text.textStyleId === figma.mixed ? undefined : styleOf(text.textStyleId);
    if (style?.type !== "TEXT") continue;
    if (text.fontSize !== figma.mixed) expect(`${text.name} size`, text.fontSize, style.fontSize);
    if (text.lineHeight !== figma.mixed && text.lineHeight.unit === "PIXELS") {
      expect(`${text.name} line height`, text.lineHeight.value, style.lineHeight);
    }
  }
  return problems;
}

function engineIds(plan: SyncPlan): Set<string> {
  return new Set([
    ...plan.collections.flatMap((collection) => [
      collection.id,
      ...collection.variables.map((variable) => variable.path),
    ]),
    ...plan.componentSets.flatMap((set) => [
      set.id,
      ...set.variants.flatMap((variant) => flattenNodes(variant.root).map((node) => node.id)),
    ]),
  ]);
}

/**
 * Syncs fixture revisions onto a scratch page and checks the guarantees the sync makes against the
 * real Figma API: creation reads back as applied, rings and overlays are placed, updates keep nodes and instance overrides,
 * manual edits are kept as conflicts until overwritten, removal is opt-in, added variants get
 * their own place, renames edit objects in place, and overrides on nested instances survive
 * updates to the parent and the child. The revisions include a block, the Empty State under a
 * fixture id, whose placed instance must follow its revision in place with its overrides and its
 * Button's focus ring bound. Last, a project's token overrides update Engine variables in place and
 * add the project's primitives, and removing them restores the Engine's values. Removes the page
 * and the scratch collections afterwards, and puts back the Engine variables it overrode even when
 * a step fails. Writes no other Engine variables, and no styles or
 * component sets: they must already be synced, and the fixtures contain the Engine's components.
 */
export async function runSelfTest(
  revisions: readonly SyncPlan[],
  scratchCollections: readonly string[],
  engineSets: readonly string[],
  block: string,
  keys: IconKeyMap,
  svgs: Record<string, string>,
): Promise<SelfTestStep[]> {
  const steps: SelfTestStep[] = [];
  const step = (name: string, ok: boolean, detail = "") => {
    steps.push({ name, ok, detail: ok ? "" : detail });
    if (!ok) throw new StepFailed(name);
  };
  /** A step before the scratch page exists: a failure ends the test without anything to undo. */
  const precondition = (name: string, ok: boolean, detail = "") => {
    steps.push({ name, ok, detail: ok ? "" : detail });
  };
  const fixturesOf = (revision: SyncPlan): SyncPlan => ({
    ...revision,
    componentSets: revision.componentSets.filter((set) => !engineSets.includes(set.id)),
  });
  const [full] = revisions;
  const [plan, second, third, overriddenTokens] = revisions.map(fixturesOf);
  if (!full || !plan || !second || !third || !overriddenTokens) {
    throw new Error("The self-test needs three fixture revisions and one with token overrides.");
  }
  const identify = createIconIdentifier(keys);
  const read = () => readDocument(identify);
  const setIds = plan.componentSets.map((set) => set.id);
  const isScratch = (id: string) => scratchCollections.includes(id);
  const scratchVariables = new Set(
    revisions.flatMap((revision) =>
      revision.collections
        .filter((collection) => isScratch(collection.id))
        .flatMap((collection) => collection.variables.map((variable) => variable.path)),
    ),
  );
  const isFixture = (id: string) =>
    setIds.some((set) => id === set || id.startsWith(`${set}/`)) || scratchVariables.has(id);
  const firstSet = plan.componentSets[0];
  const firstVariant = firstSet?.variants[0];
  if (!firstSet || !firstVariant) throw new Error("The self-test manifest has no components.");

  await removeScratchPages();
  const start = await read();
  const engine = {
    ...full,
    collections: full.collections.filter((c) => !isScratch(c.id)),
    componentSets: full.componentSets.filter((set) => engineSets.includes(set.id)),
  };
  const engineChanges = pending(diffSync(engine, start.snapshot));
  for (const change of engineChanges) {
    if (change.status !== "conflict") continue;
    const observed =
      change.kind === "componentSet"
        ? start.snapshot.componentSets[change.id]
        : change.kind === "node"
          ? start.snapshot.nodes[change.id]
          : undefined;
    const pick = (state: unknown) =>
      Object.fromEntries(
        change.fields.map((field) => [
          field,
          (state as Record<string, unknown> | undefined)?.[field],
        ]),
      );
    console.log(
      `Engine conflict ${change.label}\napplied ${JSON.stringify(pick(observed?.applied))}\nactual  ${JSON.stringify(pick(observed?.actual))}`,
    );
  }
  precondition(
    "Engine variables, styles and components are in sync, so the self-test writes none",
    engineChanges.length === 0,
    `Sync the Engine manifest first. ${describe(engineChanges)}`,
  );
  precondition(
    `Recorded: in the file, ${engine.componentSets
      .map(
        (set) =>
          `Engine ${set.name} has ${start.handles.componentSets.get(set.id)?.children.length ?? 0} variants`,
      )
      .join(", ")}`,
    true,
  );
  const leftovers = [
    ...setIds.filter((id) => start.handles.componentSets.has(id)),
    ...scratchCollections.filter((id) => start.handles.collections.has(id)),
  ];
  precondition(
    "The file has no fixture components or collections outside the self-test",
    leftovers.length === 0,
    `Remove these: ${leftovers.join(", ")}`,
  );
  if (steps.some((done) => !done.ok)) return steps;

  const previousPage = figma.currentPage;
  const page = figma.createPage();
  page.name = PAGE_NAME;
  page.setSharedPluginData(NAMESPACE, "role", PAGE_ROLE);
  await figma.setCurrentPageAsync(page);
  let restoreEngine = () => {};

  try {
    const wanted = new Map(
      revisions.flatMap((revision) => revision.icons).map((icon) => [iconVariantId(icon), icon]),
    );
    const icons = await prepareIcons([...wanted.values()], keys, svgs, page);
    step("Every icon is available", icons.errors.length === 0, icons.errors.join("\n"));

    // Icon-only Buttons (ADR 0040): square through the label's presence, as in code.
    const buttonPlan = engine.componentSets.find((set) => set.id === "engine.button");
    const mainOf = (values: Record<string, string>) => {
      const found = buttonPlan?.variants.find((candidate) =>
        Object.entries(values).every(([name, value]) => candidate.values[name] === value),
      );
      const node = found && start.handles.nodes.get(found.root.id);
      return node?.type === "COMPONENT" ? node : undefined;
    };
    const iconOnly = (buttonPlan?.variants ?? []).filter(
      (variant) => variant.values.hasLabel === "false",
    );
    const notSquare = iconOnly.flatMap((variant) => {
      const node = start.handles.nodes.get(variant.root.id);
      const height = start.handles.variables.get(`control.height.${variant.values.size}`);
      if (node?.type !== "COMPONENT") return [`${variant.name}: missing`];
      const square = Math.abs(node.width - node.height) < 0.01;
      const bound = node.boundVariables?.width?.id === height?.id;
      const iconPlan = flattenNodes(variant.root).find(
        (part) => part.props.name === "leading-icon",
      );
      const icon = iconPlan && start.handles.nodes.get(iconPlan.id);
      const iconShown =
        iconPlan?.props.visible !== true ||
        (icon?.visible === true && icon.componentPropertyReferences?.visible === undefined);
      return square && bound && iconShown && node.paddingLeft === 0
        ? []
        : [
            `${variant.name}: ${node.width}×${node.height}, width bound: ${bound}, leading icon shown: ${iconShown}`,
          ];
    });
    step(
      `${iconOnly.length} icon-only Button variants are square, as wide as control.height, and show their leading icon`,
      iconOnly.length > 0 && notSquare.length === 0,
      notSquare.join("\n"),
    );

    // Icon-side padding (ADR 0041): a side with an icon or the spinner is inset as far as an
    // icon-only Button's sides, and a side with the label keeps the label padding.
    const labelledVariants = (buttonPlan?.variants ?? []).filter(
      (variant) => variant.values.hasLabel === "true",
    );
    const misplaced = labelledVariants.flatMap((variant) => {
      const { size, hasLeadingIcon, hasTrailingIcon, loading } = variant.values;
      const node = start.handles.nodes.get(variant.root.id);
      if (node?.type !== "COMPONENT") return [`${variant.name}: missing`];
      const token = (inset: boolean) => (inset ? "control.padding-icon" : "control.padding-x");
      const expected = {
        paddingLeft: `${token(hasLeadingIcon === "true" || loading === "true")}.${size}`,
        paddingRight: `${token(hasTrailingIcon === "true")}.${size}`,
      };
      return Object.entries(expected).flatMap(([field, path]) => {
        const actual = node.boundVariables?.[field as "paddingLeft" | "paddingRight"]?.id;
        return actual === start.handles.variables.get(path)?.id
          ? []
          : [`${variant.name}: ${field} bound to ${actual ?? "nothing"}, expected ${path}`];
      });
    });
    step(
      `${labelledVariants.length} labelled Button variants pad a side with an icon by control.padding-icon and a side with the label by control.padding-x`,
      labelledVariants.length > 0 && misplaced.length === 0,
      misplaced.join("\n"),
    );

    const labelled = {
      variant: "secondary",
      size: "md",
      hasLabel: "true",
      hasLeadingIcon: "false",
      hasTrailingIcon: "false",
      pointer: "rest",
      disabled: "false",
      loading: "false",
    };
    const withLabel = mainOf(labelled);
    const withIcon = mainOf({ ...labelled, hasLeadingIcon: "true" });
    const withoutLabel = mainOf({ ...labelled, hasLabel: "false", hasLeadingIcon: "true" });
    if (!withLabel || !withIcon || !withoutLabel) {
      throw new Error("The Engine Button has no md variants.");
    }
    const leadingIconShown = async (instance: InstanceNode) => {
      const main = await instance.getMainComponentAsync();
      return (
        main?.children.some((child) => child.name === "leading-icon" && child.visible) === true
      );
    };

    const iconButton = withLabel.createInstance();
    page.appendChild(iconButton);
    iconButton.setProperties({ hasLeadingIcon: "true" });
    const withIconMain = await iconButton.getMainComponentAsync();
    const iconShown = await leadingIconShown(iconButton);
    step(
      "A placed Button switched to hasLeadingIcon=true stays linked and shows its leading icon",
      withIconMain?.id === withIcon.id && iconShown,
      `main: ${withIconMain?.name ?? "none"}, leading icon: ${iconShown}`,
    );
    iconButton.remove();

    // No label and no icon isn't planned, as a Button needs one, and the API refuses it.
    const placedButton = withLabel.createInstance();
    page.appendChild(placedButton);
    let refused = false;
    try {
      placedButton.setProperties({ hasLabel: "false" });
    } catch {
      refused = true;
    }
    placedButton.setProperties({ hasLabel: "false", hasLeadingIcon: "true" });
    const switched = await placedButton.getMainComponentAsync();
    const keepsIcon = await leadingIconShown(placedButton);
    step(
      "A placed Button can't drop its label alone, and switched to hasLabel=false with hasLeadingIcon=true it stays linked, square with its leading icon",
      refused &&
        switched?.id === withoutLabel.id &&
        keepsIcon &&
        Math.abs(placedButton.width - placedButton.height) < 0.01,
      `label alone refused: ${refused}, main: ${switched?.name ?? "none"}, leading icon: ${keepsIcon}, ${placedButton.width}×${placedButton.height}`,
    );
    placedButton.remove();

    const sync = async (
      target: SyncPlan,
      options: { overwriteConflicts: boolean; removeObsolete?: boolean },
    ) => {
      const before = await read();
      const { handles, snapshot } = before;
      const changes = diffSync(target, snapshot);
      const result = await applySync(target, changes, handles, {
        overwriteConflicts: options.overwriteConflicts,
        icons: icons.components,
        page,
      });
      const obsolete = summarize(changes, snapshot).obsolete.filter(isFixture);
      const removal = options.removeObsolete
        ? removeObjects(obsolete, handles)
        : { removed: 0, errors: [] };
      const after = await read();
      const afterChanges = diffSync(target, after.snapshot);
      return {
        changes,
        result,
        obsolete,
        removal,
        after,
        afterChanges,
        unverified: unverifiedChanges(changes, afterChanges, options),
      };
    };
    const figmaIds = (handles: Awaited<ReturnType<typeof read>>["handles"]) =>
      [...handles.nodes, ...handles.componentSets, ...handles.variables]
        .filter(([id]) => isFixture(id))
        .map(([id, node]) => `${id}=${node.id}`)
        .sort();

    // Create
    const created = await sync(plan, { overwriteConflicts: false });
    step(
      "Creates the fixture components and reads them back as applied",
      created.result.errors.length === 0 && created.unverified.length === 0,
      [
        describe(created.unverified, created.result.errors),
        ...created.unverified.slice(0, 1).flatMap((change) => {
          const observed = created.after.snapshot.nodes[change.id];
          if (!observed) return [];
          const pick = (state: object | undefined) =>
            JSON.stringify(
              Object.fromEntries(
                change.fields.map((field) => [
                  field,
                  (state as Record<string, unknown> | undefined)?.[field],
                ]),
              ),
            );
          return [`applied ${pick(observed.applied)}`, `actual ${pick(observed.actual)}`];
        }),
      ].join("\n"),
    );
    step(
      "A re-check reports nothing to do",
      pending(created.afterChanges).length === 0,
      describe(pending(created.afterChanges)),
    );
    const sets = setIds.flatMap((id) => created.after.handles.componentSets.get(id) ?? []);
    step(
      "Component sets don't overlap each other or other content",
      !anyOverlap(page.children.filter((node) => node.type === "COMPONENT_SET")),
      sets.map((set) => `${set.name}: ${set.x},${set.y} ${set.width}x${set.height}`).join("\n"),
    );
    const canvas = created.after.handles.variables.get("color.bg.canvas")?.id;
    const unfilled = sets.filter((set) => {
      const [fill] = set.fills === figma.mixed ? [] : set.fills;
      return !canvas || fill?.type !== "SOLID" || fill.boundVariables?.color?.id !== canvas;
    });
    step(
      "Component sets are drawn on the theme's canvas color",
      unfilled.length === 0,
      `Not on the canvas color: ${unfilled.map((set) => set.name).join(", ")}`,
    );

    // Styles
    const { handles: styled } = created.after;
    const unbound = plan.styles.flatMap((stylePlan) => {
      const style = styled.styles.get(stylePlan.id);
      if (!style) return [`${stylePlan.id} is missing`];
      if (style.type === "TEXT") {
        return (["fontFamily", "fontSize", "lineHeight", "fontWeight"] as const)
          .filter((field) => !style.boundVariables?.[field])
          .map((field) => `${stylePlan.id}.${field}`);
      }
      return style.effects.flatMap((effect, index) =>
        effect.type === "DROP_SHADOW"
          ? (["color", "offsetX", "offsetY", "radius", "spread"] as const)
              .filter((field) => !effect.boundVariables?.[field])
              .map((field) => `${stylePlan.id}[${index}].${field}`)
          : [`${stylePlan.id}[${index}] is ${effect.type}`],
      );
    });
    step(
      "Text styles bind family, size, line height and weight, and every shadow layer binds color, offsets, blur and spread",
      unbound.length === 0,
      `Not bound: ${unbound.join(", ")}`,
    );
    const styledParts = plan.componentSets
      .flatMap((set) => set.variants)
      .flatMap((variant) => flattenNodes(variant.root))
      .flatMap((node) => {
        const id = node.props.kind === "text" ? node.props.textStyle : undefined;
        const shadow = node.props.kind === "frame" ? node.props.shadow : undefined;
        return id || shadow ? [{ node, style: (id ?? shadow) as string }] : [];
      });
    const unstyled = styledParts.filter(({ node, style }) => {
      const figmaNode = styled.nodes.get(node.id);
      const figmaStyle = styled.styles.get(style)?.id;
      if (!figmaNode || !figmaStyle) return true;
      if (figmaNode.type === "TEXT") return figmaNode.textStyleId !== figmaStyle;
      return !("effectStyleId" in figmaNode) || figmaNode.effectStyleId !== figmaStyle;
    });
    step(
      `${styledParts.length} styled parts use their Figma styles`,
      styledParts.length > 0 && unstyled.length === 0,
      `Not styled: ${unstyled.map(({ node }) => node.id).join(", ")}`,
    );
    const shadowed = styledParts.find(({ node }) => node.props.kind === "frame");
    const shadowedMain = shadowed && styled.nodes.get(shadowed.node.id);
    if (shadowedMain?.type !== "COMPONENT") throw new Error("No component uses a shadow.");
    for (const modes of [
      { theme: "dark", density: "compact" },
      { theme: "light", density: "comfortable" },
    ]) {
      const frame = figma.createFrame();
      page.appendChild(frame);
      frame.layoutMode = "HORIZONTAL";
      frame.layoutSizingHorizontal = "HUG";
      frame.layoutSizingVertical = "HUG";
      frame.y = -600;
      const styledInstance = shadowedMain.createInstance();
      frame.appendChild(styledInstance);
      for (const [collectionId, modeName] of Object.entries(modes)) {
        const collection = styled.collections.get(collectionId);
        const mode = collection?.modes.find((candidate) => candidate.name === modeName);
        if (!collection || !mode) throw new Error(`No ${collectionId} mode ${modeName}.`);
        frame.setExplicitVariableModeForCollection(collection, mode.modeId);
      }
      const mismatches = modeMismatches(styledInstance, plan, modes, styled);
      frame.remove();
      step(
        `Styles follow explicit ${modes.theme} and ${modes.density} modes on a frame`,
        mismatches.length === 0,
        mismatches.join("\n"),
      );
    }

    // States
    const variantMismatches = plan.componentSets.flatMap((setPlan) => {
      const set = styled.componentSets.get(setPlan.id);
      if (!set) return [`${setPlan.id} is missing`];
      const definitions = set.componentPropertyDefinitions;
      const problems = setPlan.properties.flatMap((property) => {
        if (property.type !== "VARIANT") return [];
        const values = definitions[property.name]?.variantOptions ?? [];
        return [...values].sort().join() === [...property.values].sort().join()
          ? []
          : [`${setPlan.id} ${property.name}: ${values.join(", ")}`];
      });
      if (set.children.length !== setPlan.variants.length) {
        problems.push(`${setPlan.id} has ${set.children.length} variants`);
      }
      return problems;
    });
    step(
      "Every axis and state dimension is a VARIANT property, without the combinations suppression rules out",
      variantMismatches.length === 0,
      variantMismatches.join("\n"),
    );
    step(
      `Recorded: ${plan.componentSets.map((set) => `${set.name} has ${set.variants.length} variants`).join(", ")}`,
      true,
    );
    const rings = plan.componentSets
      .flatMap((set) => set.variants)
      .flatMap((variant) => flattenNodes(variant.root))
      .flatMap((node) => (node.props.kind === "ring" ? [{ node, props: node.props }] : []));
    const variableId = (path: string) => styled.variables.get(path)?.id;
    const ringProblems = rings.flatMap(({ node, props }) => {
      const figmaNode = styled.nodes.get(node.id);
      const frame = figmaNode?.parent;
      if (figmaNode?.type !== "FRAME") return [`${node.id} is missing`];
      if (!frame || !("clipsContent" in frame)) return [`${node.id} isn't inside its frame`];
      const problems: string[] = [];
      const expect = (label: string, ok: boolean) => {
        if (!ok) problems.push(`${node.id}: ${label}`);
      };
      const [stroke] = figmaNode.strokes;
      expect("not absolute", figmaNode.layoutPositioning === "ABSOLUTE");
      expect(
        "not stretched",
        figmaNode.constraints.horizontal === "STRETCH" &&
          figmaNode.constraints.vertical === "STRETCH",
      );
      expect("stroke isn't outside", figmaNode.strokeAlign === "OUTSIDE");
      expect(
        "stroke color isn't bound",
        stroke?.type === "SOLID" && stroke.boundVariables?.color?.id === variableId(props.color),
      );
      expect(
        "stroke width isn't bound",
        !("variable" in props.width) ||
          (figmaNode.boundVariables?.strokeWeight ?? figmaNode.boundVariables?.strokeTopWeight)
            ?.id === variableId(props.width.variable),
      );
      expect("has a fill", figmaNode.fills !== figma.mixed && figmaNode.fills.length === 0);
      expect("frame clips content", !frame.clipsContent);
      expect(
        typeof props.visible === "boolean"
          ? "visibility isn't fixed"
          : `visibility isn't bound to "${props.visible.property}"`,
        typeof props.visible === "boolean"
          ? figmaNode.visible === props.visible
          : figmaNode.componentPropertyReferences?.visible !== undefined,
      );
      expect(
        `not ${props.offset}px outside the frame`,
        Math.abs(figmaNode.x + props.offset) < 0.01 &&
          Math.abs(figmaNode.y + props.offset) < 0.01 &&
          Math.abs(figmaNode.width - frame.width - props.offset * 2) < 0.01 &&
          Math.abs(figmaNode.height - frame.height - props.offset * 2) < 0.01,
      );
      return problems;
    });
    step(
      `${rings.length} focus rings are outside strokes bound to the ring's color and width, around frames that don't clip them, shown by their focus property`,
      rings.length > 0 && ringProblems.length === 0,
      ringProblems.join("\n"),
    );
    const textRing = rings.find(({ node }) => {
      const variant = plan.componentSets
        .flatMap((set) => set.variants)
        .find((candidate) => `${candidate.root.id}/:ring` === node.id);
      return variant && flattenNodes(variant.root).some((part) => part.props.kind === "text");
    });
    const ringedMain = textRing && styled.nodes.get(textRing.node.id.slice(0, -"/:ring".length));
    if (!textRing || ringedMain?.type !== "COMPONENT") {
      throw new Error("No variant with text has a focus ring.");
    }
    const ringed = ringedMain.createInstance();
    page.appendChild(ringed);
    ringed.y = -900;
    await loadInstanceFonts(ringed);
    const shown = Object.entries(ringed.componentProperties).find(
      ([name, property]) => property.type === "BOOLEAN" && propertyBaseName(name) === "focus",
    );
    if (shown) ringed.setProperties({ [shown[0]]: true });
    // Nested instances have hidden rings of their own; the root's ring is its own child.
    const ringLayer = ringed.children.find((child) => child.name === "focus-ring") ?? null;
    const offset = textRing.props.offset;
    const sizes: string[] = [];
    const surrounds = () => {
      sizes.push(
        `instance ${ringed.width}x${ringed.height}, ring ${ringLayer?.width}x${ringLayer?.height}`,
      );
      return (
        ringLayer !== null &&
        Math.abs(ringLayer.width - ringed.width - offset * 2) < 0.01 &&
        Math.abs(ringLayer.height - ringed.height - offset * 2) < 0.01 &&
        ringLayer.visible
      );
    };
    for (const [name, property] of Object.entries(ringed.componentProperties)) {
      if (property.type === "TEXT") {
        ringed.setProperties({ [name]: `${String(property.value)} ${LONG_TEXT}` });
      }
    }
    const afterText = surrounds();
    ringed.resize(ringed.width + 40, ringed.height + 20);
    const afterResize = surrounds();
    ringed.remove();
    step(
      "A focused instance keeps its ring around it when its text changes and when it's resized",
      afterText && afterResize,
      sizes.join("; "),
    );

    // Overlays
    const overlays = full.componentSets
      .flatMap((set) => set.variants)
      .flatMap((variant) => flattenNodes(variant.root))
      .flatMap((node) =>
        node.props.kind === "frame" && node.props.overlay
          ? [{ node, props: node.props, placement: node.props.overlay }]
          : [],
      );
    const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
    const overlayProblems = overlays.flatMap(({ node, props, placement }) => {
      const figmaNode = styled.nodes.get(node.id);
      const anchor = styled.nodes.get(placement.anchor);
      if (figmaNode?.type !== "FRAME" || !anchor) return [`${node.id} is missing`];
      const problems: string[] = [];
      const expect = (label: string, ok: boolean) => {
        if (!ok) problems.push(`${node.id}: ${label}`);
      };
      const parent = figmaNode.parent;
      const box = overlayBox(anchor, figmaNode, placement);
      expect("not absolute", figmaNode.layoutPositioning === "ABSOLUTE");
      expect("parent clips it", !(parent && "clipsContent" in parent && parent.clipsContent));
      expect(
        `not ${placement.side} its anchor`,
        near(figmaNode.x, box.x) && near(figmaNode.y, box.y),
      );
      expect("not as wide as its anchor", near(figmaNode.width, box.width));
      if (props.scroll) {
        expect(
          "doesn't clip and scroll at its maximum height",
          figmaNode.clipsContent &&
            figmaNode.overflowDirection === "VERTICAL" &&
            figmaNode.maxHeight !== null &&
            figmaNode.height <= figmaNode.maxHeight + 0.01,
        );
      }
      return problems;
    });
    step(
      `${overlays.length} overlays sit against their anchors outside the flow, and scrolling ones clip at their maximum height`,
      overlays.length > 0 && overlayProblems.length === 0,
      overlayProblems.join("\n"),
    );

    // Text layout
    const laidOut = plan.componentSets
      .flatMap((set) => set.variants)
      .flatMap((variant) => flattenNodes(variant.root))
      .flatMap((node) =>
        node.props.kind === "text" && node.props.width !== undefined
          ? [{ node, props: node.props }]
          : [],
      );
    const textProblems = laidOut.flatMap(({ node, props }) => {
      const figmaNode = styled.nodes.get(node.id);
      if (figmaNode?.type !== "TEXT") return [`${node.id} is missing`];
      const problems: string[] = [];
      if (figmaNode.textAutoResize !== "HEIGHT") {
        problems.push(`${node.id}: resizes ${figmaNode.textAutoResize}`);
      }
      if (props.width === "fill" && figmaNode.layoutSizingHorizontal !== "FILL") {
        problems.push(`${node.id}: ${figmaNode.layoutSizingHorizontal} instead of FILL`);
      }
      if (
        props.maxLines !== undefined &&
        (figmaNode.textTruncation !== "ENDING" || figmaNode.maxLines !== props.maxLines)
      ) {
        problems.push(`${node.id}: ${figmaNode.textTruncation}, ${figmaNode.maxLines} lines`);
      }
      return problems;
    });
    step(
      `${laidOut.length} texts that wrap or truncate have a set width, an automatic height and their line limit`,
      laidOut.length > 0 && textProblems.length === 0,
      textProblems.join("\n"),
    );
    /** Places a set's first variant, fills one text part with long text and counts its lines. */
    const linesOfLongText = async (setId: string, part: string) => {
      const variant = plan.componentSets.find((set) => set.id === setId)?.variants[0];
      const component = variant && styled.nodes.get(variant.root.id);
      if (component?.type !== "COMPONENT") throw new Error(`${setId} has no variant.`);
      const placed = component.createInstance();
      page.appendChild(placed);
      placed.y = -1400;
      await loadInstanceFonts(placed);
      const find = () =>
        placed.findOne((node) => node.type === "TEXT" && node.name === part) as TextNode | null;
      const names = Object.keys(placed.componentProperties);
      const content = names.find(
        (name) =>
          placed.componentProperties[name]?.type === "TEXT" && propertyBaseName(name) === part,
      );
      const show = names.find(
        (name) => propertyBaseName(name) === `show${part.charAt(0).toUpperCase()}${part.slice(1)}`,
      );
      const before = find();
      if (!before || !content) throw new Error(`${setId} has no text "${part}".`);
      const line = before.height;
      const width = placed.width;
      placed.setProperties({
        [content]: Array.from({ length: 12 }, () => LONG_TEXT).join(" "),
        ...(show ? { [show]: true } : {}),
      });
      const after = find();
      if (!after) throw new Error(`${setId} lost its text "${part}".`);
      const result = { lines: Math.round(after.height / line), keepsWidth: placed.width === width };
      placed.remove();
      return result;
    };
    const description = await linesOfLongText("fixture.card", "description");
    const label = await linesOfLongText("fixture.list-item", "label");
    step(
      "Long text wraps to three lines in the card and truncates to one in the list item, and neither grows wider",
      description.lines === 3 && label.lines === 1 && description.keepsWidth && label.keepsWidth,
      `description: ${JSON.stringify(description)}, label: ${JSON.stringify(label)}`,
    );

    // Composition
    const planNodes = plan.componentSets
      .flatMap((set) => set.variants)
      .flatMap((variant) => flattenNodes(variant.root));
    const slotItemIds = new Set(
      planNodes
        .filter((node) => node.props.kind === "frame" && node.props.slot)
        .flatMap((node) => node.children.map((child) => child.id)),
    );
    const instanceParts = planNodes.filter(
      (node) => node.props.kind === "instance" && !slotItemIds.has(node.id),
    );
    const unexposed = instanceParts.filter((node) => {
      const figmaNode = styled.nodes.get(node.id);
      return figmaNode?.type !== "INSTANCE" || !figmaNode.isExposedInstance;
    });
    step(
      `${instanceParts.length} owned parts are exposed instances of their child's variant`,
      instanceParts.length > 0 && unexposed.length === 0,
      `Not exposed instances: ${unexposed.map((node) => node.id).join(", ")}`,
    );
    const slotItems = [...slotItemIds].map((id) => styled.nodes.get(id));
    step(
      `${slotItems.length} slot items are instances without property references`,
      slotItems.length > 0 &&
        slotItems.every(
          (node) => node?.type === "INSTANCE" && Object.keys(referencesOf(node)).length === 0,
        ),
    );

    // Slots
    const slotFrames = plan.componentSets
      .flatMap((set) => set.variants)
      .flatMap((variant) => flattenNodes(variant.root))
      .filter((node) => node.props.kind === "frame" && node.props.slot !== undefined);
    const unslotted = slotFrames.filter((node) => {
      const figmaNode = styled.nodes.get(node.id);
      return figmaNode?.type !== "SLOT" || !referencesOf(figmaNode).slotContentId;
    });
    step(
      `${slotFrames.length} slots are SLOT nodes of their set's SLOT property`,
      slotFrames.length > 0 && unslotted.length === 0,
      `Not slots: ${unslotted.map((node) => node.id).join(", ")}`,
    );
    const slotProperties = plan.componentSets.flatMap((set) =>
      set.properties.flatMap((property) => (property.type === "SLOT" ? [{ set, property }] : [])),
    );
    const unread = slotProperties.filter(({ set, property }) => {
      const actual = created.after.snapshot.componentSets[set.id]?.actual.properties.find(
        (candidate) =>
          candidate.type === "SLOT" && propertyKey(candidate) === propertyKey(property),
      );
      return stableStringify(actual) !== stableStringify(property);
    });
    step(
      `${slotProperties.length} SLOT properties read back with their limits and accepted components`,
      slotProperties.length > 0 && unread.length === 0,
      unread.map(({ set, property }) => `${set.name} ${property.name}`).join(", "),
    );
    /** An instance of a set's first variant, placed below everything else on the page. */
    const placeFirst = (setId: string) => {
      const variant = plan.componentSets.find((set) => set.id === setId)?.variants[0];
      const component = variant && created.after.handles.nodes.get(variant.root.id);
      if (component?.type !== "COMPONENT") throw new Error(`${setId} has no variant.`);
      const placed = component.createInstance();
      page.appendChild(placed);
      placed.x = -2000;
      placed.y = page.children.reduce((y, child) => Math.max(y, child.y + child.height), 0) + 80;
      return { placed, main: component };
    };
    const slotOf = (instance: InstanceNode, name: string) => {
      const found = instance.findOne((node) => node.type === "SLOT" && node.name === name);
      if (found?.type !== "SLOT") throw new Error(`${instance.name} shows no slot "${name}".`);
      return found;
    };
    const placedList = placeFirst("fixture.list");
    const placedCard = placeFirst("fixture.card");
    const placedItem = placeFirst("fixture.list-item");
    const engineButton = start.handles.componentSets.get("engine.button")?.defaultVariant;
    if (!engineButton) throw new Error("The Engine Button isn't synced.");
    const itemsSlot = slotOf(placedList.placed, "items");
    itemsSlot.appendChild(placedItem.main.createInstance());
    const withItem = [...itemsSlot.limitViolations];
    itemsSlot.appendChild(engineButton.createInstance());
    const withButton = [...itemsSlot.limitViolations];
    const contentSlot = slotOf(placedCard.placed, "content");
    contentSlot.appendChild(placedList.main.createInstance());
    const withSecondList = [...contentSlot.limitViolations];
    step(
      "A placed List takes another item and flags a Button, which it doesn't accept, and a placed Card flags a second list",
      withItem.length === 0 &&
        withButton.includes("HAS_NON_PREFERRED") &&
        withSecondList.includes("ABOVE_MAX"),
      `list after an item: ${withItem.join() || "none"}, after a Button: ${withButton.join() || "none"}, card: ${withSecondList.join() || "none"}`,
    );
    for (const { placed } of [placedList, placedCard, placedItem]) placed.remove();

    /** Places an instance of a set's first variant and overrides the text of a nested instance. */
    const placeNested = async (setId: string, part: string) => {
      const { placed } = placeFirst(setId);
      const nested = nestedInstance(placed, part);
      const property = nested && textPropertyOf(nested);
      if (!nested || !property) throw new Error(`${setId} shows no "${part}" with text.`);
      await loadInstanceFonts(nested);
      nested.setProperties({ [property]: NESTED_OVERRIDE });
      return { placed, part };
    };
    const nestedPlacements = [
      await placeNested("fixture.card", "action"),
      await placeNested("fixture.list", "ListItem"),
      await placeNested(block, "Button"),
    ];
    const placedBlock = nestedPlacements[2]?.placed;
    const blockMain = await placedBlock?.getMainComponentAsync();
    const titleProperty =
      placedBlock &&
      Object.keys(placedBlock.componentProperties).find(
        (name) => propertyBaseName(name) === "title",
      );
    if (!placedBlock || !blockMain || !titleProperty) {
      throw new Error(`${block} has no title property.`);
    }
    await loadInstanceFonts(placedBlock);
    placedBlock.setProperties({ [titleProperty]: BLOCK_OVERRIDE });
    const nestedOverrides = () =>
      nestedPlacements.flatMap(({ placed, part }) => {
        const nested = nestedInstance(placed, part);
        const property = nested && textPropertyOf(nested);
        const value = property && nested.componentProperties[property]?.value;
        return value === NESTED_OVERRIDE ? [] : [`${placed.name} ${part}: ${String(value)}`];
      });

    // Place an instance with an override
    const main = created.after.handles.nodes.get(firstVariant.root.id);
    if (main?.type !== "COMPONENT") throw new Error(`${firstVariant.root.id} isn't a component.`);
    const instance = main.createInstance();
    page.appendChild(instance);
    instance.x = (sets[0]?.x ?? 0) - instance.width - 120;
    instance.y = sets[0]?.y ?? 0;
    const textProperty = Object.keys(instance.componentProperties).find(
      (name) => instance.componentProperties[name]?.type === "TEXT",
    );
    if (!textProperty) throw new Error(`${firstSet.name} has no text property to override.`);
    instance.setProperties({ [textProperty]: OVERRIDE });

    // Update
    const idsBefore = figmaIds(created.after.handles);
    const changed = withRootRadius(plan, 7);
    const updated = await sync(changed, { overwriteConflicts: false });
    const variantCount = plan.componentSets.reduce((count, set) => count + set.variants.length, 0);
    step(
      "Applies a design change to every variant and reads it back",
      updated.result.errors.length === 0 &&
        updated.unverified.length === 0 &&
        updated.changes.filter((change) => change.status === "update").length === variantCount,
      describe(updated.unverified, updated.result.errors),
    );
    step(
      "Keeps every Figma node through the update",
      JSON.stringify(figmaIds(updated.after.handles)) === JSON.stringify(idsBefore),
      "Some nodes were recreated.",
    );
    const linked = (await instance.getMainComponentAsync())?.id === main.id;
    const override = instance.componentProperties[textProperty]?.value;
    step(
      "The placed instance stays linked, keeps its override and picks up the change",
      !instance.removed && linked && override === OVERRIDE && instance.topLeftRadius === 7,
      `linked: ${linked}, text: ${String(override)}, radius: ${instance.topLeftRadius}`,
    );
    step(
      "Overrides on nested instances survive a change to the parent and the child",
      nestedOverrides().length === 0 &&
        nestedPlacements.every(({ placed }) => placed.topLeftRadius === 7),
      nestedOverrides().join("\n"),
    );

    // Manual edit
    main.cornerRadius = 13;
    const edited = await sync(changed, { overwriteConflicts: false });
    const conflicts = edited.changes.filter((change) => change.status === "conflict");
    step(
      "A manual edit is reported as a conflict with its field",
      conflicts.length === 1 &&
        conflicts[0]?.id === firstVariant.root.id &&
        conflicts[0]?.fields.join() === "radius",
      describe(conflicts),
    );
    step(
      "A normal sync keeps the edit",
      edited.result.skippedConflicts === 1 &&
        main.topLeftRadius === 13 &&
        edited.unverified.length === 0,
      `radius: ${main.topLeftRadius}\n${describe(edited.unverified)}`,
    );

    // Overwrite
    const overwritten = await sync(changed, { overwriteConflicts: true });
    step(
      "Overwrite restores the design",
      main.topLeftRadius === 7 && pending(overwritten.afterChanges).length === 0,
      `radius: ${main.topLeftRadius}\n${describe(pending(overwritten.afterChanges))}`,
    );

    // Removal is opt-in
    const lastVariant = firstSet.variants[firstSet.variants.length - 1];
    const reduced = withoutLastVariant(changed, changed.componentSets[0] ?? firstSet);
    const kept = await sync(reduced, { overwriteConflicts: false });
    step(
      "A variant that left the manifest is listed as obsolete and kept by default",
      kept.obsolete.includes(lastVariant?.root.id ?? "") &&
        kept.after.handles.nodes.has(lastVariant?.root.id ?? ""),
      `obsolete: ${kept.obsolete.join(", ")}`,
    );
    const removed = await sync(reduced, { overwriteConflicts: false, removeObsolete: true });
    const leftovers = summarize(removed.afterChanges, removed.after.snapshot).obsolete.filter(
      isFixture,
    );
    step(
      "Opt-in removal deletes it",
      removed.removal.errors.length === 0 &&
        leftovers.length === 0 &&
        pending(removed.afterChanges).length === 0,
      [
        ...removed.removal.errors,
        ...(leftovers.length ? [`Still present: ${leftovers.join(", ")}`] : []),
      ].join("\n"),
    );

    // Added later
    const readded = await sync(changed, { overwriteConflicts: false });
    const variants = readded.after.handles.componentSets.get(firstSet.id)?.children ?? [];
    step(
      "A variant added later reads back as applied and gets its own place in the grid",
      readded.unverified.length === 0 &&
        variants.length === firstSet.variants.length &&
        !anyOverlap(variants),
      describe(readded.unverified),
    );

    // Renames
    const textPlan = flattenNodes(firstVariant.root).find((node) => node.props.kind === "text");
    const textNode = textPlan ? readded.after.handles.nodes.get(textPlan.id) : undefined;
    if (!textPlan || !textNode) throw new Error(`${firstSet.name} has no text part.`);
    textNode.name = "Renamed by hand";
    const beforeRename = figmaIds(readded.after.handles);
    const renamed = await sync(second, { overwriteConflicts: false });
    const renameConflicts = renamed.changes.filter((change) => change.status === "conflict");
    step(
      "A manual edit made before a rename stays a conflict",
      renameConflicts.length === 1 &&
        renameConflicts[0]?.id === textPlan.id &&
        renameConflicts[0]?.fields.join() === "name" &&
        textNode.name === "Renamed by hand",
      describe(renameConflicts),
    );
    step(
      "Renames edit in place: nothing is created and every node, set and variable is kept",
      renamed.result.errors.length === 0 &&
        renamed.unverified.length === 0 &&
        renamed.changes.every((change) => change.status !== "create") &&
        JSON.stringify(figmaIds(renamed.after.handles)) === JSON.stringify(beforeRename),
      describe(renamed.unverified, renamed.result.errors),
    );
    const textKey = propertyBaseName(textProperty);
    const renamedProperty = second.componentSets
      .find((set) => set.id === firstSet.id)
      ?.properties.find((property) => propertyKey(property) === textKey)?.name;
    const overridden = () =>
      Object.entries(instance.componentProperties).find(
        ([, property]) => property.type === "TEXT" && property.value === OVERRIDE,
      )?.[0];
    step(
      "The placed instance keeps its override under the renamed property",
      (await instance.getMainComponentAsync())?.id === main.id &&
        renamedProperty !== undefined &&
        renamedProperty !== textKey &&
        propertyBaseName(overridden() ?? "") === renamedProperty,
      `expected "${renamedProperty}", overridden: ${overridden() ?? "none"}`,
    );
    const listItem = second.componentSets.find((set) => set.id === "fixture.list-item");
    const listItemRoot = listItem?.variants[0]?.root.props;
    const listPadding =
      listItemRoot?.kind === "frame" && "variable" in listItemRoot.paddingY
        ? renamed.after.handles.variables.get(listItemRoot.paddingY.variable)?.id
        : undefined;
    const nestedItem =
      nestedPlacements[1] && nestedInstance(nestedPlacements[1].placed, "ListItem");
    step(
      "Nested overrides survive the next revision's changes to the card and the list item",
      nestedOverrides().length === 0 &&
        listPadding !== undefined &&
        nestedItem?.boundVariables?.paddingTop?.id === listPadding,
      [
        ...nestedOverrides(),
        `list item padding: ${nestedItem?.boundVariables?.paddingTop?.id ?? "unbound"}, expected ${listPadding}`,
      ].join("\n"),
    );
    const titlePlan = second.componentSets
      .find((set) => set.id === block)
      ?.properties.find((property) => property.name === "title");
    const blockTitle = titlePlan?.type === "TEXT" ? titlePlan.default : undefined;
    const textGap = renamed.after.handles.variables.get("control.gap.md")?.id;
    const blockText = placedBlock.findOne((node) => node.type === "FRAME" && node.name === "text");
    const mainTitle = blockMain.findOne((node) => node.type === "TEXT" && node.name === "title");
    const unboundTexts = blockMain
      .findAllWithCriteria({ types: ["TEXT"] })
      .filter((text) => {
        const [fill] = text.fills === figma.mixed ? [] : text.fills;
        return fill?.type !== "SOLID" || !fill.boundVariables?.color;
      })
      .map((text) => text.name);
    const linkedBlock = (await placedBlock.getMainComponentAsync())?.id === blockMain.id;
    step(
      "The block follows its revision in place: its placed instance stays linked and keeps its title, and the component takes the new placeholder and gap with every text color bound",
      linkedBlock &&
        placedBlock.componentProperties[titleProperty]?.value === BLOCK_OVERRIDE &&
        mainTitle?.type === "TEXT" &&
        mainTitle.characters === blockTitle &&
        blockText !== null &&
        "boundVariables" in blockText &&
        blockText.boundVariables?.itemSpacing?.id === textGap &&
        unboundTexts.length === 0,
      [
        `linked: ${linkedBlock}, title: ${String(placedBlock.componentProperties[titleProperty]?.value)}`,
        `main title: ${mainTitle?.type === "TEXT" ? mainTitle.characters : "missing"}, expected ${String(blockTitle)}`,
        `text gap: ${blockText && "boundVariables" in blockText ? blockText.boundVariables?.itemSpacing?.id : "missing"}, expected ${textGap}`,
        `unbound text colors: ${unboundTexts.join(", ") || "none"}`,
      ].join("\n"),
    );
    const blockButton = nestedInstance(placedBlock, "Button");
    const focus =
      blockButton &&
      Object.keys(blockButton.componentProperties).find(
        (name) => propertyBaseName(name) === "focus",
      );
    if (!blockButton || !focus) throw new Error(`${block}'s action shows no Button.`);
    blockButton.setProperties({ [focus]: true });
    const blockRing = blockButton.children.find((node) => node.name === "focus-ring");
    const [ringStroke] = blockRing && "strokes" in blockRing ? blockRing.strokes : [];
    const ringColor = renamed.after.handles.variables.get("color.focus.ring")?.id;
    const ringBound =
      ringStroke?.type === "SOLID" && ringStroke.boundVariables?.color?.id === ringColor;
    blockButton.setProperties({ [focus]: false });
    step(
      "The block's Button shows its focus ring, bound to the ring color, and keeps its label",
      ringBound && nestedOverrides().length === 0,
      [
        `ring: ${blockRing ? "present" : "missing"}, bound: ${ringBound}`,
        ...nestedOverrides(),
      ].join("\n"),
    );
    const resolved = await sync(second, { overwriteConflicts: true });
    const textName = second.componentSets
      .flatMap((set) => set.variants)
      .flatMap((variant) => flattenNodes(variant.root))
      .find((node) => node.id === textPlan.id)?.props.name;
    step(
      "Overwrite resolves it and a re-check reports nothing to do",
      textNode.name === textName && pending(resolved.afterChanges).length === 0,
      `name: ${textNode.name}\n${describe(pending(resolved.afterChanges))}`,
    );

    const previous = engineIds(second);
    const chained = await sync(third, { overwriteConflicts: false });
    const additions = chained.changes.filter((change) => change.status === "create");
    const before = figmaIds(resolved.after.handles);
    const after = figmaIds(chained.after.handles);
    step(
      "A chained rename, swapped names and a reused former name apply in place",
      chained.result.errors.length === 0 &&
        chained.unverified.length === 0 &&
        additions.every((change) => !previous.has(change.id)) &&
        before.every((id) => after.includes(id)),
      describe(chained.unverified, chained.result.errors),
    );
    step(
      "A second sync finds nothing to do",
      pending(chained.afterChanges).length === 0,
      describe(pending(chained.afterChanges)),
    );
    const state = (snapshot: typeof chained.after.snapshot) =>
      stableStringify(
        [
          ...Object.entries(snapshot.variables),
          ...Object.entries(snapshot.componentSets),
          ...Object.entries(snapshot.nodes),
        ]
          .filter(([id]) => isFixture(id))
          .map(([id, observed]) => [id, observed.actual]),
      );
    const stepwise = state(chained.after.snapshot);
    const back = await sync(plan, { overwriteConflicts: false, removeObsolete: true });
    step(
      "Renaming back to the first revision applies in place too",
      back.result.errors.length === 0 &&
        back.removal.errors.length === 0 &&
        pending(back.afterChanges).length === 0,
      describe(pending(back.afterChanges), [...back.result.errors, ...back.removal.errors]),
    );
    const direct = await sync(third, { overwriteConflicts: false });
    step(
      "A file two renames behind reaches the same state as one synced step by step",
      direct.unverified.length === 0 && state(direct.after.snapshot) === stepwise,
      describe(direct.unverified, direct.result.errors),
    );
    step(
      "The placed instance is still linked and keeps its override",
      (await instance.getMainComponentAsync())?.id === main.id && overridden() !== undefined,
      `overridden: ${overridden() ?? "none"}`,
    );

    // Token overrides (ADR 0039): Engine variables change in place and come back.
    const valuesOf = (target: SyncPlan) =>
      new Map(
        target.collections.flatMap((collection) =>
          collection.variables.map((variable) => [variable.path, stableStringify(variable.values)]),
        ),
      );
    const defaults = valuesOf(third);
    const changedPaths = [...valuesOf(overriddenTokens)]
      .filter(([path, values]) => defaults.has(path) && defaults.get(path) !== values)
      .map(([path]) => path);
    const variableIds = (handles: Awaited<ReturnType<typeof read>>["handles"]) =>
      changedPaths.map((path) => `${path}=${handles.variables.get(path)?.id ?? "missing"}`);
    const variablesBefore = variableIds(direct.after.handles);
    const saved = changedPaths.flatMap((path) => {
      const variable = direct.after.handles.variables.get(path);
      if (!variable) return [];
      const applied = variable.getSharedPluginData(NAMESPACE, "applied");
      return [{ variable, values: { ...variable.valuesByMode }, applied }];
    });
    restoreEngine = () => {
      for (const { variable, values, applied } of saved) {
        for (const [mode, value] of Object.entries(values)) variable.setValueForMode(mode, value);
        variable.setSharedPluginData(NAMESPACE, "applied", applied);
      }
    };
    const tokens = await sync(overriddenTokens, { overwriteConflicts: false });
    const unexpected = pending(tokens.changes).filter((change) =>
      change.status === "update"
        ? change.kind !== "variable" || !changedPaths.includes(change.id)
        : change.status !== "create" || !(isScratch(change.id) || scratchVariables.has(change.id)),
    );
    step(
      "Token overrides update only the overridden variables and add the project's primitives",
      changedPaths.length > 0 &&
        unexpected.length === 0 &&
        tokens.result.errors.length === 0 &&
        tokens.unverified.length === 0,
      describe([...unexpected, ...tokens.unverified], tokens.result.errors),
    );
    step(
      "Overridden variables keep their Figma ids, and a re-check reports nothing to do",
      stableStringify(variableIds(tokens.after.handles)) === stableStringify(variablesBefore) &&
        pending(tokens.afterChanges).length === 0,
      [...variableIds(tokens.after.handles), describe(pending(tokens.afterChanges))].join("\n"),
    );
    const projectPrimitives = overriddenTokens.collections
      .filter(({ id }) => isScratch(id) && !third.collections.some((other) => other.id === id))
      .flatMap(({ variables }) => variables.map(({ path }) => path));
    const restored = await sync(third, { overwriteConflicts: false, removeObsolete: true });
    const engineLeft = pending(diffSync(engine, restored.after.snapshot));
    step(
      "Removing the overrides restores the Engine's values and removes the project's primitives",
      restored.result.errors.length === 0 &&
        restored.removal.errors.length === 0 &&
        pending(restored.afterChanges).length === 0 &&
        engineLeft.length === 0 &&
        projectPrimitives.length > 0 &&
        projectPrimitives.every((path) => !restored.after.handles.variables.has(path)),
      describe(
        [...pending(restored.afterChanges), ...engineLeft],
        [...restored.result.errors, ...restored.removal.errors],
      ),
    );
  } catch (error) {
    if (!(error instanceof StepFailed)) {
      steps.push({
        name: "Unexpected error",
        ok: false,
        detail: error instanceof Error ? error.message : String(error),
      });
    }
  } finally {
    restoreEngine();
    if (!page.removed) {
      await figma.setCurrentPageAsync(previousPage);
      page.remove();
    }
    const { handles } = await read();
    for (const id of scratchCollections) handles.collections.get(id)?.remove();
  }
  return steps;
}
