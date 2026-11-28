import { type IconKeyMap, isIconKeyMap } from "./icons.ts";

/** The bundle format `engine figma` writes (`FIGMA_BUNDLE_VERSION` in `@uiuxengine/cli`). */
export const FIGMA_BUNDLE_VERSION = 1;

/** What an imported file gives the plugin. A bare manifest has no SVGs and no keys. */
export interface ImportedFile {
  manifest: unknown;
  /** Fallback icon SVGs by `<id>/<style>/<weight>`, or undefined to fetch them from the server. */
  svgs?: Record<string, string>;
  iconKeys?: IconKeyMap;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Reads an imported JSON file: a bundle from `engine figma`, which needs no network, or a bare
 * `engine.manifest.json`. The manifest itself is checked when it is planned.
 */
export function readImportedFile(value: unknown): ImportedFile {
  if (!isRecord(value) || !("figmaBundleVersion" in value)) return { manifest: value };
  if (value.figmaBundleVersion !== FIGMA_BUNDLE_VERSION) {
    throw new Error(
      `This bundle has version ${String(value.figmaBundleVersion)}; this plugin reads version ${FIGMA_BUNDLE_VERSION}. Update the plugin or the CLI.`,
    );
  }
  const svgs = isRecord(value.svgs) ? value.svgs : {};
  if (!Object.values(svgs).every((svg) => typeof svg === "string")) {
    throw new Error("The bundle's svgs must be SVG strings.");
  }
  if (value.iconKeys !== undefined && !isIconKeyMap(value.iconKeys)) {
    throw new Error("The bundle's iconKeys aren't icon keys.");
  }
  return {
    manifest: value.manifest,
    svgs: svgs as Record<string, string>,
    ...(value.iconKeys ? { iconKeys: value.iconKeys as IconKeyMap } : {}),
  };
}
