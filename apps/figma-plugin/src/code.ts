import { applySync } from "./figma/apply.ts";
import {
  captureIconKeys,
  createIconIdentifier,
  missingIconKeys,
  prepareIcons,
} from "./figma/icons.ts";
import { readDocument } from "./figma/read.ts";
import type { PluginMessage, Preview, UiMessage } from "./messages.ts";
import {
  type Change,
  diffSync,
  emptyIconKeys,
  type IconKeyMap,
  isIconKeyMap,
  parseManifest,
  planSync,
  type SyncPlan,
  summarize,
} from "./plan/index.ts";

figma.showUI(__html__, { width: 440, height: 600, themeColors: true });

let current: { plan: SyncPlan; keys: IconKeyMap; changes: Change[] } | undefined;

function post(message: PluginMessage) {
  figma.ui.postMessage(message);
}

async function preview(plan: SyncPlan, keys: IconKeyMap): Promise<Preview> {
  const { snapshot } = await readDocument(createIconIdentifier(keys));
  const changes = diffSync(plan, snapshot);
  current = { plan, keys, changes };
  return {
    engineVersion: plan.engineVersion,
    summary: summarize(changes, snapshot),
    changes: changes.filter((change) => change.status !== "unchanged"),
    unsupported: plan.unsupported,
    missingIconKeys: missingIconKeys(plan.icons, keys),
  };
}

async function apply(overwriteConflicts: boolean, svgs: Record<string, string>) {
  if (!current) throw new Error("Check for changes before applying.");
  const { plan, keys } = current;
  const { snapshot, handles } = await readDocument(createIconIdentifier(keys));
  const changes = diffSync(plan, snapshot);
  const page = figma.root.children.find((p) => p.name === "Components") ?? figma.currentPage;
  const icons = await prepareIcons(plan.icons, keys, svgs, page);
  if (icons.errors.length > 0 && icons.components.size < plan.icons.length) {
    throw new Error(icons.errors.join("\n"));
  }
  const result = await applySync(plan, changes, handles, {
    overwriteConflicts,
    icons: icons.components,
  });
  const after = await preview(plan, keys);
  post({
    type: "applied",
    report: {
      applied: result.applied,
      skippedConflicts: result.skippedConflicts,
      fallbackIcons: icons.fallback,
      errors: [...icons.errors, ...result.errors],
    },
    preview: after,
  });
  figma.notify(
    result.skippedConflicts > 0
      ? `Engine sync applied. ${result.skippedConflicts} edited items were kept.`
      : "Engine sync applied.",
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
        await apply(message.overwriteConflicts, message.svgs);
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
