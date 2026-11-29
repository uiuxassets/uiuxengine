import { applySync, removeObjects } from "./figma/apply.ts";
import {
  captureIconKeys,
  createIconIdentifier,
  missingIconKeys,
  prepareIcons,
} from "./figma/icons.ts";
import { finishMigration, runMigration } from "./figma/migrate.ts";
import { readDocument } from "./figma/read.ts";
import { runSelfTest } from "./figma/selftest.ts";
import type { PluginMessage, Preview, UiMessage } from "./messages.ts";
import {
  type Change,
  describeMigration,
  diffSync,
  emptyIconKeys,
  type IconKeyMap,
  isIconKeyMap,
  migrateSnapshot,
  parseManifest,
  planMigration,
  planSync,
  type SyncPlan,
  summarize,
  unverifiedChanges,
} from "./plan/index.ts";

figma.showUI(__html__, { width: 440, height: 600, themeColors: true });

/** clientStorage is per user and machine, so the server's secret never enters the file. */
const SERVER_KEY = "server";
void figma.clientStorage.getAsync(SERVER_KEY).then((url: unknown) => {
  if (typeof url === "string") post({ type: "server", url });
});

let current: { plan: SyncPlan; keys: IconKeyMap; changes: Change[] } | undefined;

function post(message: PluginMessage) {
  figma.ui.postMessage(message);
}

async function preview(plan: SyncPlan, keys: IconKeyMap): Promise<Preview> {
  const read = await readDocument(createIconIdentifier(keys));
  const migration = planMigration(plan, Object.keys(read.snapshot.nodes));
  const snapshot = migrateSnapshot(read.snapshot, migration);
  const changes = diffSync(plan, snapshot);
  current = { plan, keys, changes };
  return {
    engineVersion: plan.engineVersion,
    summary: summarize(changes, snapshot),
    migration: describeMigration(plan, migration),
    changes: changes.filter((change) => change.status !== "unchanged"),
    unsupported: plan.unsupported,
    missingIconKeys: missingIconKeys(plan.icons, keys),
  };
}

async function apply(options: {
  overwriteConflicts: boolean;
  removeObsolete: boolean;
  svgs: Record<string, string>;
}) {
  if (!current) throw new Error("Check for changes before applying.");
  const { plan, keys } = current;
  const { overwriteConflicts } = options;
  const read = await readDocument(createIconIdentifier(keys));
  const { handles } = read;
  const migration = planMigration(plan, Object.keys(read.snapshot.nodes));
  const snapshot = migrateSnapshot(read.snapshot, migration);
  const changes = diffSync(plan, snapshot);
  const page = figma.root.children.find((p) => p.name === "Components") ?? figma.currentPage;
  const icons = await prepareIcons(plan.icons, keys, options.svgs, page);
  if (icons.errors.length > 0 && icons.components.size < plan.icons.length) {
    throw new Error(icons.errors.join("\n"));
  }
  const migrated = await runMigration(migration, handles);
  const result = await applySync(plan, changes, handles, {
    overwriteConflicts,
    icons: icons.components,
    relayout: new Set(Object.values(migration.replaced).map((replaced) => replaced.set)),
  });
  const migrationErrors = [...migrated.errors, ...finishMigration(migrated, handles)];
  const removal = options.removeObsolete
    ? removeObjects(summarize(changes, snapshot).obsolete, handles)
    : { removed: 0, errors: [] };
  const after = await preview(plan, keys);
  const unverified = unverifiedChanges(changes, after.changes, { overwriteConflicts });
  const leftovers = options.removeObsolete ? after.summary.obsolete : [];
  post({
    type: "applied",
    report: {
      applied: result.applied,
      skippedConflicts: result.skippedConflicts,
      removed: removal.removed,
      fallbackIcons: icons.fallback,
      errors: [
        ...icons.errors,
        ...migrationErrors,
        ...result.errors,
        ...removal.errors,
        ...(removal.errors.length === 0 ? leftovers.map((id) => `Couldn't remove ${id}.`) : []),
      ],
      unverified,
    },
    preview: after,
  });
  figma.notify(
    unverified.length > 0
      ? `Engine sync applied, but ${unverified.length} items did not read back as applied.`
      : result.skippedConflicts > 0
        ? `Engine sync applied and verified. ${result.skippedConflicts} edited items were kept.`
        : "Engine sync applied and verified.",
    unverified.length > 0 ? { error: true } : undefined,
  );
}

figma.ui.onmessage = async (message: UiMessage) => {
  try {
    switch (message.type) {
      case "preview": {
        const plan = planSync(parseManifest(message.manifest));
        const keys = isIconKeyMap(message.iconKeys) ? message.iconKeys : emptyIconKeys();
        post({ type: "preview", preview: await preview(plan, keys) });
        break;
      }
      case "apply":
        await apply(message);
        break;
      case "self-test": {
        const revisions = message.fixtures.revisions.map((manifest) =>
          planSync(parseManifest(manifest)),
        );
        const keys = isIconKeyMap(message.iconKeys) ? message.iconKeys : emptyIconKeys();
        const steps = await runSelfTest(
          revisions,
          planSync(parseManifest(message.fixtures.legacy)),
          message.fixtures.scratchCollections,
          message.fixtures.engineSets,
          message.fixtures.block,
          keys,
          message.svgs,
        );
        post({ type: "self-test", steps });
        figma.notify(
          steps.every((step) => step.ok) ? "Engine self-test passed." : "Engine self-test failed.",
          steps.every((step) => step.ok) ? undefined : { error: true },
        );
        break;
      }
      case "save-server":
        await figma.clientStorage.setAsync(SERVER_KEY, message.url);
        break;
      case "capture-icon-keys": {
        const keys = await captureIconKeys();
        post({ type: "icon-keys", keys, count: Object.keys(keys.icons).length });
        break;
      }
    }
  } catch (error) {
    post({ type: "error", message: error instanceof Error ? error.message : String(error) });
  }
};
