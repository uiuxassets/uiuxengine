import type { Change, IconIdentity, IconKeyMap, SyncSummary } from "./plan/index.ts";

export type UiMessage =
  | { type: "preview"; manifest: unknown; iconKeys: IconKeyMap }
  | { type: "apply"; overwriteConflicts: boolean; svgs: Record<string, string> }
  | { type: "capture-icon-keys" };

export interface Preview {
  engineVersion: string;
  summary: SyncSummary;
  /** Every change except unchanged ones. */
  changes: Change[];
  unsupported: string[];
  /** Icons without a library key. They need an SVG fallback component. */
  missingIconKeys: IconIdentity[];
}

export interface ApplyReport {
  applied: number;
  skippedConflicts: number;
  fallbackIcons: string[];
  errors: string[];
}

export type PluginMessage =
  | { type: "preview"; preview: Preview }
  | { type: "applied"; report: ApplyReport; preview: Preview }
  | { type: "icon-keys"; keys: IconKeyMap; count: number }
  | { type: "error"; message: string };
