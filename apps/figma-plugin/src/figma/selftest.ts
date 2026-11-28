import {
  type Change,
  type ComponentSetPlan,
  diffSync,
  type IconKeyMap,
  type SyncPlan,
  summarize,
  unverifiedChanges,
} from "../plan/index.ts";
import { applySync, removeObjects } from "./apply.ts";
import { createIconIdentifier, prepareIcons } from "./icons.ts";
import { NAMESPACE, readDocument } from "./read.ts";

export interface SelfTestStep {
  name: string;
  ok: boolean;
  detail: string;
}

const PAGE_NAME = "Engine self-test";
const PAGE_ROLE = "self-test";
const OVERRIDE = "Self-test override";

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

/**
 * Syncs a fixture plan onto a scratch page and checks the guarantees the sync makes against the
 * real Figma API: creation reads back as applied, updates keep nodes and instance overrides,
 * manual edits are kept as conflicts until overwritten, removal is opt-in, and added variants get
 * their own place. Removes the page afterwards. Writes no variables: they must already be synced.
 */
export async function runSelfTest(
  plan: SyncPlan,
  keys: IconKeyMap,
  svgs: Record<string, string>,
): Promise<SelfTestStep[]> {
  const steps: SelfTestStep[] = [];
  const step = (name: string, ok: boolean, detail = "") => {
    steps.push({ name, ok, detail: ok ? "" : detail });
    if (!ok) throw new StepFailed(name);
  };
  const identify = createIconIdentifier(keys);
  const read = () => readDocument(identify);
  const setIds = plan.componentSets.map((set) => set.id);
  const isFixture = (id: string) => setIds.some((set) => id === set || id.startsWith(`${set}/`));
  const firstSet = plan.componentSets[0];
  const firstVariant = firstSet?.variants[0];
  if (!firstSet || !firstVariant) throw new Error("The self-test manifest has no components.");

  await removeScratchPages();
  const start = await read();
  const variableChanges = pending(diffSync({ ...plan, componentSets: [] }, start.snapshot));
  step(
    "Engine variables are in sync, so the self-test writes none",
    variableChanges.length === 0,
    `Sync the Engine manifest first. ${describe(variableChanges)}`,
  );
  step(
    "The file has no fixture components outside the self-test",
    setIds.every((id) => !start.handles.componentSets.has(id)),
    `Remove these component sets: ${setIds.filter((id) => start.handles.componentSets.has(id)).join(", ")}`,
  );

  const previousPage = figma.currentPage;
  const page = figma.createPage();
  page.name = PAGE_NAME;
  page.setSharedPluginData(NAMESPACE, "role", PAGE_ROLE);
  await figma.setCurrentPageAsync(page);

  try {
    const icons = await prepareIcons(plan.icons, keys, svgs, page);
    step("Every icon is available", icons.errors.length === 0, icons.errors.join("\n"));

    const sync = async (
      target: SyncPlan,
      options: { overwriteConflicts: boolean; removeObsolete?: boolean },
    ) => {
      const { snapshot, handles } = await read();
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
      [...handles.nodes]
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
  } catch (error) {
    if (!(error instanceof StepFailed)) {
      steps.push({
        name: "Unexpected error",
        ok: false,
        detail: error instanceof Error ? error.message : String(error),
      });
    }
  } finally {
    if (!page.removed) {
      await figma.setCurrentPageAsync(previousPage);
      page.remove();
    }
  }
  return steps;
}
