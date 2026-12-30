import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { ResolvedConfig } from "./config.ts";
import { findCredential } from "./credentials.ts";
import { type LockedItem, readLockfile, writeLockfile } from "./lockfile.ts";
import { isInside } from "./paths.ts";
import { fileHash, type RegistryItem } from "./registry-item.ts";
import { isOlder, satisfies } from "./semver.ts";
import {
  checkSource,
  ENGINE_REGISTRY,
  itemLocation,
  readOffer,
  releaseRegistry,
  sourceOf,
} from "./source.ts";

/**
 * What happened to one file:
 *
 * - `added`, `updated`, `removed`: the CLI wrote or deleted it.
 * - `unchanged`: it already had the new content.
 * - `kept`: you edited it and the item didn't change it, so your edit stays.
 * - `conflict`: you edited it and the item changed it too. Left alone unless overwritten.
 * - `overwritten`: a conflict you chose to resolve with the item's version.
 */
export type FileStatus =
  | "added"
  | "updated"
  | "removed"
  | "unchanged"
  | "kept"
  | "conflict"
  | "overwritten";

export interface FileChange {
  /** Relative to the project. */
  path: string;
  status: FileStatus;
}

export interface InstallReport {
  id: string;
  name: string;
  version: string;
  /** The version that was installed before an upgrade. */
  from?: string;
  files: FileChange[];
  /** Packages the item imports that the project's `package.json` doesn't list. */
  missingDependencies: string[];
  /** When the registry withdrew this version, as it says it. The files were installed. */
  withdrawn?: string;
  /** An older version the registry offers instead. The upgrade then changed nothing. */
  offered?: string;
}

export interface InstallOptions {
  /** A registry folder or URL. Overrides the config's. */
  registry?: string;
  /** Files, relative to the project, whose conflicts the item's version resolves. */
  overwrite?: readonly string[];
  /** Lets an upgrade go back to an older version, when that is what the registry offers. */
  allowOlder?: boolean;
}

/** The version of `@uiuxengine/core` the project has installed. */
export function installedEngine(root: string): string {
  let directory = root;
  for (;;) {
    const file = join(directory, "node_modules/@uiuxengine/core/package.json");
    if (existsSync(file))
      return (JSON.parse(readFileSync(file, "utf8")) as { version: string }).version;
    const parent = dirname(directory);
    if (parent === directory) {
      throw new Error(`@uiuxengine/core isn't installed in ${root}. Install the Engine first.`);
    }
    directory = parent;
  }
}

function checkEngine(item: RegistryItem, engine: string): void {
  if (!satisfies(engine, item.engineRange)) {
    throw new Error(
      `${item.id} ${item.version} needs Engine ${item.engineRange}; this project has ${engine}.`,
    );
  }
}

/** Where a file of the item goes in the project, relative to it: `<blocks>/<name>/<path>`. */
function targetOf(config: ResolvedConfig, item: RegistryItem, path: string): string {
  return `${config.blocks.replace(/\/$/, "")}/${item.name}/${path}`;
}

/** The item's files and where they go, all inside the item's folder in the blocks folder. */
function targetsOf(root: string, config: ResolvedConfig, item: RegistryItem) {
  const folder = resolve(root, config.blocks, item.name);
  return item.files.map((file) => {
    const path = targetOf(config, item, file.path);
    if (!isInside(folder, resolve(root, path))) {
      throw new Error(`${item.id} has a file outside its folder: ${file.path}.`);
    }
    return { path, file };
  });
}

function missingDependencies(root: string, item: RegistryItem): string[] {
  const file = join(root, "package.json");
  if (!existsSync(file)) return [...item.dependencies];
  const manifest = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  const listed = new Set(
    ["dependencies", "devDependencies", "peerDependencies"].flatMap((field) =>
      Object.keys((manifest[field] as Record<string, string> | undefined) ?? {}),
    ),
  );
  return item.dependencies.filter((name) => !listed.has(name));
}

function read(root: string, path: string): string | undefined {
  const file = join(root, path);
  return existsSync(file) ? readFileSync(file, "utf8") : undefined;
}

function write(root: string, path: string, content: string): void {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

function locked(
  config: ResolvedConfig,
  item: RegistryItem,
  source: string,
  engine: string,
  files: Record<string, string>,
): LockedItem {
  return {
    name: item.name,
    version: item.version,
    hash: item.hash,
    source,
    engineVersion: engine,
    contract: targetOf(config, item, item.definition.contract),
    design: targetOf(config, item, item.definition.design),
    files,
  };
}

function find(root: string, ref: string): [string, LockedItem] | undefined {
  return Object.entries(readLockfile(root).items).find(
    ([id, item]) => id === ref || item.name === ref,
  );
}

/** Refuses an item whose required items the project hasn't installed. */
function checkRequires(root: string, item: RegistryItem) {
  const missing = item.requires.filter((name) => !find(root, name));
  if (missing.length > 0) {
    throw new Error(`${item.id} needs ${missing.join(", ")}. Add them first.`);
  }
}

/**
 * Copies an item's files into the project and records them in the lockfile. Refuses an item that
 * is installed already, one whose Engine range excludes the project's Engine, and files that
 * exist with other content.
 */
export async function add(
  root: string,
  config: ResolvedConfig,
  ref: string,
  options: InstallOptions = {},
): Promise<InstallReport> {
  const engine = installedEngine(root);
  const registry = options.registry ?? config.registry ?? releaseRegistry(engine);
  const location = itemLocation(root, ref, registry);
  checkSource(location);
  const { item, ...notice } = await readOffer(location, findCredential(location));
  checkEngine(item, engine);
  const lock = readLockfile(root);
  if (lock.items[item.id]) {
    throw new Error(
      `${item.id} is installed already. Run npx @uiuxengine/cli upgrade ${item.name}.`,
    );
  }
  checkRequires(root, item);

  const targets = targetsOf(root, config, item);
  const clashing = targets.filter(({ path, file }) => {
    const current = read(root, path);
    return current !== undefined && current !== file.content;
  });
  if (clashing.length > 0) {
    throw new Error(
      `These files exist with other content, so nothing was written:\n  ${clashing.map(({ path }) => path).join("\n  ")}`,
    );
  }

  const files: Record<string, string> = {};
  const changes: FileChange[] = [];
  for (const { path, file } of targets) {
    const unchanged = read(root, path) === file.content;
    if (!unchanged) write(root, path, file.content);
    files[path] = fileHash(file.content);
    changes.push({ path, status: unchanged ? "unchanged" : "added" });
  }
  lock.items[item.id] = locked(config, item, sourceOf(root, location), engine, files);
  writeLockfile(root, lock);
  return {
    id: item.id,
    name: item.name,
    version: item.version,
    files: changes,
    missingDependencies: missingDependencies(root, item),
    ...notice,
  };
}

/**
 * Updates an installed item by comparing three states of each file: its hash in the lockfile,
 * the file now, and the new item. Files you haven't edited follow the item, edits the item
 * doesn't touch stay, and files both changed are conflicts, left alone unless listed in
 * `overwrite`. The lockfile records new hashes only for files the upgrade wrote, so a conflict
 * stays a conflict until it is resolved.
 *
 * A registry can offer an older version than the installed one, for example after it withdrew
 * that one. The upgrade then changes nothing, unless `allowOlder` is set (ADR 0060).
 */
export async function upgrade(
  root: string,
  config: ResolvedConfig,
  ref: string,
  options: InstallOptions = {},
): Promise<InstallReport> {
  const found = find(root, ref);
  if (!found) throw new Error(`"${ref}" isn't installed. Run npx @uiuxengine/cli add ${ref}.`);
  const [id, installed] = found;
  const engine = installedEngine(root);
  const registry =
    options.registry ??
    config.registry ??
    (installed.source.startsWith(`${ENGINE_REGISTRY}/`) ? releaseRegistry(engine) : undefined);
  const location = registry
    ? itemLocation(root, installed.name, registry)
    : itemLocation(root, installed.source, undefined);
  checkSource(location);
  const { item, ...notice } = await readOffer(location, findCredential(location));
  if (item.id !== id) throw new Error(`${location} is ${item.id}, not ${id}.`);
  if (!options.allowOlder && isOlder(item.version, installed.version)) {
    return {
      id,
      name: item.name,
      version: installed.version,
      files: [],
      missingDependencies: [],
      offered: item.version,
    };
  }
  checkEngine(item, engine);
  checkRequires(root, item);

  const overwrite = new Set(options.overwrite ?? []);
  const files: Record<string, string> = {};
  const changes: FileChange[] = [];
  const next = new Map(targetsOf(root, config, item).map(({ path, file }) => [path, file.content]));

  for (const [path, content] of next) {
    const base = installed.files[path];
    const current = read(root, path);
    const currentHash = current === undefined ? undefined : fileHash(current);
    const nextHash = fileHash(content);
    if (currentHash === nextHash) {
      files[path] = nextHash;
      changes.push({ path, status: "unchanged" });
    } else if (base !== undefined && currentHash === base) {
      write(root, path, content);
      files[path] = nextHash;
      changes.push({ path, status: "updated" });
    } else if (base === undefined && current === undefined) {
      write(root, path, content);
      files[path] = nextHash;
      changes.push({ path, status: "added" });
    } else if (base === nextHash) {
      files[path] = base;
      changes.push({ path, status: "kept" });
    } else if (overwrite.has(path)) {
      write(root, path, content);
      files[path] = nextHash;
      changes.push({ path, status: "overwritten" });
    } else {
      if (base !== undefined) files[path] = base;
      changes.push({ path, status: "conflict" });
    }
  }
  for (const [path, base] of Object.entries(installed.files)) {
    if (next.has(path)) continue;
    const current = read(root, path);
    if (current !== undefined && fileHash(current) === base) {
      rmSync(join(root, path));
      changes.push({ path, status: "removed" });
    } else if (current !== undefined) {
      changes.push({ path, status: "kept" });
    }
  }

  const lock = readLockfile(root);
  lock.items[id] = locked(config, item, sourceOf(root, location), engine, files);
  writeLockfile(root, lock);
  return {
    id,
    name: item.name,
    version: item.version,
    from: installed.version,
    files: changes,
    missingDependencies: missingDependencies(root, item),
    ...notice,
  };
}
