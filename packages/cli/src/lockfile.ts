import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isInside } from "./paths.ts";

/** Format of `uiuxengine.lock.json`. Goes up when a reader of the previous format would misread one. */
export const LOCK_VERSION = 1;

export const LOCK_FILE = "uiuxengine.lock.json";

/** One installed item, as it was when the CLI last wrote its files. */
export interface LockedItem {
  name: string;
  version: string;
  /** The item hash, as the registry published it. */
  hash: string;
  /** Where the item came from: a path relative to the project, or a URL. */
  source: string;
  /** The Engine version the project had when the item was installed or upgraded. */
  engine: string;
  /** The files that export the definition, relative to the project. */
  contract: string;
  design: string;
  /**
   * The SHA-256 of each file as the CLI wrote it, by path relative to the project. A file that
   * differs from its hash has been edited. Upgrades compare against these.
   */
  files: Record<string, string>;
}

export interface Lockfile {
  lockVersion: typeof LOCK_VERSION;
  /** By definition id. */
  items: Record<string, LockedItem>;
}

export function readLockfile(root: string): Lockfile {
  const file = join(root, LOCK_FILE);
  if (!existsSync(file)) return { lockVersion: LOCK_VERSION, items: {} };
  const lock = JSON.parse(readFileSync(file, "utf8")) as Partial<Lockfile>;
  if (lock.lockVersion !== LOCK_VERSION) {
    throw new Error(
      `${LOCK_FILE} has lockVersion ${String(lock.lockVersion)}; this CLI reads ${LOCK_VERSION}.`,
    );
  }
  const items = lock.items ?? {};
  for (const item of Object.values(items)) {
    for (const path of [item.contract, item.design, ...Object.keys(item.files ?? {})]) {
      if (typeof path !== "string" || !isInside(root, resolve(root, path))) {
        throw new Error(`${LOCK_FILE} lists ${String(path)}, which is outside the project.`);
      }
    }
  }
  return { lockVersion: LOCK_VERSION, items };
}

export function writeLockfile(root: string, lock: Lockfile): void {
  const items = Object.fromEntries(
    Object.entries(lock.items)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([id, item]) => [
        id,
        {
          ...item,
          files: Object.fromEntries(
            Object.entries(item.files).sort(([a], [b]) => (a < b ? -1 : 1)),
          ),
        },
      ]),
  );
  writeFileSync(
    join(root, LOCK_FILE),
    `${JSON.stringify({ lockVersion: lock.lockVersion, items }, null, 2)}\n`,
  );
}
