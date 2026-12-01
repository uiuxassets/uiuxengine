import type { SelfTestStep } from "./figma/selftest.ts";
import type { Change, IconIdentity, IconKeyMap, SyncSummary } from "./plan/index.ts";

export type UiMessage =
  | { type: "preview"; manifest: unknown; iconKeys: IconKeyMap }
  | {
      type: "apply";
      overwriteConflicts: boolean;
      removeObsolete: boolean;
      svgs: Record<string, string>;
    }
  | {
      type: "self-test";
      fixtures: {
        revisions: unknown[];
        scratchCollections: string[];
        engineSets: string[];
        block: string;
      };
      iconKeys: IconKeyMap;
      svgs: Record<string, string>;
    }
  | { type: "capture-icon-keys" }
  | { type: "save-server"; url: string };

export interface Preview {
  engineVersion: string;
  summary: SyncSummary;
  /** Every change except unchanged ones. */
  changes: Change[];
  /** What Figma can't express, so the file differs from code. */
  limitations: string[];
  /** What the definitions could do differently to sync better. */
  warnings: string[];
  /** Icons without a library key. They need an SVG fallback component. */
  missingIconKeys: IconIdentity[];
}

export interface ApplyReport {
  applied: number;
  skippedConflicts: number;
  /** Obsolete objects removed, when removal was requested. */
  removed: number;
  fallbackIcons: string[];
  errors: string[];
  /** Changes that did not read back as applied. Empty when the sync verified. */
  unverified: Change[];
}

export type PluginMessage =
  | { type: "preview"; preview: Preview }
  | { type: "applied"; report: ApplyReport; preview: Preview }
  | { type: "self-test"; steps: SelfTestStep[] }
  | { type: "icon-keys"; keys: IconKeyMap; count: number }
  /** The server URL saved on this machine, with its secret. */
  | { type: "server"; url: string }
  | { type: "error"; message: string };
