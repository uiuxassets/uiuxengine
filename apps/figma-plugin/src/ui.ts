import type { EngineManifest } from "@uiuxengine/core";
import type { PluginMessage, Preview, UiMessage } from "./messages.ts";
import { type ImportedFile, readImportedFile } from "./plan/bundle.ts";
import {
  emptyIconKeys,
  type IconIdentity,
  type IconKeyMap,
  iconVariantId,
  isIconKeyMap,
} from "./plan/icons.ts";

const MAX_LISTED = 40;

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}

const ui = {
  server: element<HTMLInputElement>("server"),
  check: element<HTMLButtonElement>("check"),
  file: element<HTMLInputElement>("file"),
  error: element<HTMLDivElement>("error"),
  result: element<HTMLElement>("result"),
  applied: element<HTMLDivElement>("applied"),
  changesSection: element<HTMLDivElement>("changes-section"),
  changes: element<HTMLUListElement>("changes"),
  overwriteLabel: element<HTMLLabelElement>("overwrite-label"),
  overwrite: element<HTMLInputElement>("overwrite"),
  removeLabel: element<HTMLLabelElement>("remove-label"),
  remove: element<HTMLInputElement>("remove"),
  apply: element<HTMLButtonElement>("apply"),
  applyNote: element<HTMLSpanElement>("apply-note"),
  warningsSection: element<HTMLDivElement>("warnings-section"),
  warnings: element<HTMLUListElement>("warnings"),
  limitations: element<HTMLUListElement>("limitations"),
  capture: element<HTMLButtonElement>("capture"),
  captureResult: element<HTMLDivElement>("capture-result"),
  selfTest: element<HTMLButtonElement>("self-test"),
  selfTestResult: element<HTMLUListElement>("self-test-result"),
};

let preview: Preview | undefined;
/** The imported bundle or manifest file, until the next check against the server. */
let imported: ImportedFile | undefined;

function send(message: UiMessage) {
  parent.postMessage({ pluginMessage: message }, "*");
}

function showError(message: string | undefined) {
  ui.error.hidden = !message;
  ui.error.textContent = message ?? "";
}

function serverUrl(path: string): string {
  return new URL(
    path,
    ui.server.value.endsWith("/") ? ui.server.value : `${ui.server.value}/`,
  ).toString();
}

async function fetchJson(path: string): Promise<unknown> {
  const response = await fetch(serverUrl(path));
  if (response.status === 404 && !/\/[0-9a-f]{32}\/?$/.test(ui.server.value)) {
    throw new Error("The server URL needs the secret path the server printed when it started.");
  }
  if (!response.ok) throw new Error(`${path}: ${response.status} ${response.statusText}`);
  return response.json();
}

async function loadIconKeys(): Promise<IconKeyMap> {
  try {
    const keys = await fetchJson("icon-keys.json");
    return isIconKeyMap(keys) ? keys : emptyIconKeys();
  } catch {
    return emptyIconKeys();
  }
}

function item(text: string, className?: string): HTMLLIElement {
  const li = document.createElement("li");
  li.textContent = text;
  if (className) li.className = className;
  return li;
}

function render(next: Preview) {
  preview = next;
  ui.result.hidden = false;
  for (const key of ["create", "update", "conflict", "unchanged"] as const) {
    element(key).textContent = String(next.summary[key]);
  }
  const changes = [...next.changes].sort((a, b) =>
    a.status === b.status ? 0 : a.status === "conflict" ? -1 : b.status === "conflict" ? 1 : 0,
  );
  ui.changesSection.hidden = changes.length === 0 && next.summary.obsolete.length === 0;
  ui.changes.replaceChildren(
    ...changes
      .slice(0, MAX_LISTED)
      .map((change) =>
        item(
          `${change.status}: ${change.label}${change.fields.length ? ` (${change.fields.join(", ")})` : ""}`,
          change.status === "conflict" ? "conflict" : undefined,
        ),
      ),
    ...(changes.length > MAX_LISTED ? [item(`and ${changes.length - MAX_LISTED} more`)] : []),
    ...next.summary.obsolete.map((id) => item(`no longer in the manifest: ${id}`)),
  );
  ui.overwriteLabel.hidden = next.summary.conflict === 0;
  ui.removeLabel.hidden = next.summary.obsolete.length === 0;
  if (ui.removeLabel.hidden) ui.remove.checked = false;
  const pending =
    next.summary.create +
    next.summary.update +
    next.summary.conflict +
    (ui.remove.checked ? next.summary.obsolete.length : 0);
  ui.apply.disabled = pending === 0;
  ui.applyNote.textContent =
    pending === 0
      ? "Nothing to do. Figma matches the manifest."
      : next.missingIconKeys.length > 0
        ? `${next.missingIconKeys.length} icons have no library key and will use SVG fallbacks.`
        : "";
  ui.warningsSection.hidden = next.warnings.length === 0;
  ui.warnings.replaceChildren(...next.warnings.map((text) => item(text, "conflict")));
  ui.limitations.replaceChildren(...next.limitations.map((text) => item(text)));
}

async function check(file?: ImportedFile) {
  showError(undefined);
  ui.applied.hidden = true;
  ui.check.disabled = true;
  imported = file;
  try {
    if (file?.svgs) {
      send({
        type: "preview",
        manifest: file.manifest,
        iconKeys: file.iconKeys ?? emptyIconKeys(),
      });
      return;
    }
    if (!file) send({ type: "save-server", url: ui.server.value });
    const source = file?.manifest ?? (await fetchJson("manifest.json"));
    send({ type: "preview", manifest: source, iconKeys: await loadIconKeys() });
  } catch (error) {
    showError(
      `Couldn't load the manifest. Is "engine figma --serve" or "pnpm figma:dev" running? Or import a bundle.\n${String(error)}`,
    );
    ui.check.disabled = false;
  }
}

async function fetchSvgs(icons: readonly IconIdentity[]): Promise<Record<string, string>> {
  const svgs: Record<string, string> = {};
  const bundled = imported?.svgs;
  if (bundled) {
    for (const icon of icons) {
      const svg = bundled[iconVariantId(icon)];
      if (svg) svgs[iconVariantId(icon)] = svg;
    }
    return svgs;
  }
  for (const icon of icons) {
    try {
      const response = await fetch(serverUrl(`icons/${icon.style}-${icon.weight}/${icon.id}.svg`));
      if (response.ok) svgs[iconVariantId(icon)] = await response.text();
    } catch {
      // Reported by the plugin as a missing icon.
    }
  }
  return svgs;
}

ui.check.addEventListener("click", () => void check());

ui.file.addEventListener("change", async () => {
  const file = ui.file.files?.[0];
  if (!file) return;
  let parsed: ImportedFile;
  try {
    parsed = readImportedFile(JSON.parse(await file.text()));
  } catch (error) {
    showError(`That file isn't a bundle or manifest: ${String(error)}`);
    return;
  }
  await check(parsed);
});

ui.remove.addEventListener("change", () => {
  if (preview) render(preview);
});

ui.apply.addEventListener("click", async () => {
  ui.apply.disabled = true;
  ui.applyNote.textContent = "Applying…";
  send({
    type: "apply",
    overwriteConflicts: ui.overwrite.checked,
    removeObsolete: ui.remove.checked,
    svgs: await fetchSvgs(preview?.missingIconKeys ?? []),
  });
});

/** The icons a manifest references, in its default style and weight. */
function referencedIcons(manifest: unknown): IconIdentity[] {
  const icons = (manifest as Partial<EngineManifest> | null)?.icons;
  if (!icons) return [];
  const { style, weight } = icons.defaults;
  return icons.referenced.map((id) => ({ id, style, weight }));
}

ui.selfTest.addEventListener("click", async () => {
  ui.selfTest.disabled = true;
  ui.selfTestResult.replaceChildren(item("Running…"));
  try {
    const fixtures = (await fetchJson("fixtures.manifest.json")) as {
      revisions: unknown[];
      scratchCollections: string[];
      engineSets: string[];
      block: string;
    };
    const icons = new Map(
      fixtures.revisions.flatMap(referencedIcons).map((icon) => [iconVariantId(icon), icon]),
    );
    send({
      type: "self-test",
      fixtures,
      iconKeys: await loadIconKeys(),
      svgs: await fetchSvgs([...icons.values()]),
    });
  } catch (error) {
    ui.selfTest.disabled = false;
    ui.selfTestResult.replaceChildren(
      item(
        `Couldn't load the fixture manifest. Is "pnpm figma:dev" running?\n${String(error)}`,
        "conflict",
      ),
    );
  }
});

ui.capture.addEventListener("click", () => {
  ui.capture.disabled = true;
  ui.captureResult.textContent = "Capturing…";
  send({ type: "capture-icon-keys" });
});

async function saveIconKeys(keys: IconKeyMap, count: number) {
  try {
    const response = await fetch(serverUrl("icon-keys.json"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(keys),
    });
    if (!response.ok) throw new Error(`${response.status}`);
    ui.captureResult.textContent = `Saved keys for ${count} icons to apps/figma-plugin/icon-keys.json.`;
  } catch {
    ui.captureResult.textContent = `Captured ${count} icons, but the server didn't accept them. Start "pnpm figma:dev", or "engine figma --serve --icon-keys <file>", and try again.`;
  }
}

window.onmessage = (event: MessageEvent<{ pluginMessage?: PluginMessage }>) => {
  const message = event.data.pluginMessage;
  if (!message) return;
  ui.check.disabled = false;
  switch (message.type) {
    case "server":
      ui.server.value = message.url;
      break;
    case "preview":
      render(message.preview);
      break;
    case "applied": {
      render(message.preview);
      const { report } = message;
      ui.applied.hidden = false;
      ui.applied.textContent = [
        `Applied ${report.applied} changes.`,
        report.skippedConflicts ? `Kept ${report.skippedConflicts} items edited in Figma.` : "",
        report.fallbackIcons.length
          ? `SVG fallback icons: ${report.fallbackIcons.join(", ")}.`
          : "",
        report.unverified.length ? "" : "Verified: Figma reads back as applied.",
      ]
        .filter(Boolean)
        .join(" ");
      const problems = [
        ...report.errors,
        ...report.unverified.map(
          (change) => `Did not read back as applied: ${change.label} (${change.fields.join(", ")})`,
        ),
      ];
      showError(problems.length ? problems.join("\n") : undefined);
      break;
    }
    case "self-test":
      ui.selfTest.disabled = false;
      ui.selfTestResult.replaceChildren(
        ...message.steps.map((step) =>
          item(
            `${step.ok ? "passed" : "failed"}: ${step.name}${step.detail ? `\n${step.detail}` : ""}`,
            step.ok ? undefined : "conflict",
          ),
        ),
        ...(message.steps.every((step) => step.ok)
          ? [item("Self-test passed. The scratch page was removed.")]
          : []),
      );
      break;
    case "icon-keys":
      ui.capture.disabled = false;
      if (message.count === 0) {
        ui.captureResult.textContent = "No icon component sets found in this file.";
      } else {
        void saveIconKeys(message.keys, message.count);
      }
      break;
    case "error":
      ui.capture.disabled = false;
      ui.selfTest.disabled = false;
      ui.apply.disabled = false;
      ui.applyNote.textContent = "";
      showError(message.message);
      break;
  }
};
