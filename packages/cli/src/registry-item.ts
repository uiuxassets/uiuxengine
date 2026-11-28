import { createHash } from "node:crypto";
import {
  type ComponentContract,
  type DesignDefinition,
  stableStringify,
  walkDesign,
} from "@uiuxengine/core";

/** Format of registry items. Goes up when a reader of the previous format would misread one. */
export const ITEM_FORMAT = 1;

/**
 * Who may download an item. Distribution metadata only: definitions, the manifest, CSS classes
 * and Figma ids never see it (ADR 0017).
 */
export type Access = "free" | "pro";

/** A file the CLI copies into a project, at its path under the project's blocks folder. */
export interface RegistryFile {
  /** Relative to the registry root: `blocks/<name>/<file>`. */
  path: string;
  type: "registry:file";
  /** Where `shadcn add` writes the file, relative to the project root. */
  target: string;
  content: string;
}

/**
 * One installable block. The top level follows the shadcn registry item schema, so `shadcn add`
 * can read it, and everything the Engine adds is in `meta`.
 */
export interface RegistryItem {
  $schema: "https://ui.shadcn.com/schema/registry-item.json";
  name: string;
  type: "registry:block";
  title: string;
  description: string;
  /** npm packages the files import. The CLI reports missing ones and installs nothing. */
  dependencies: string[];
  /** Other items this one needs. */
  registryDependencies: string[];
  files: RegistryFile[];
  meta: {
    itemFormat: typeof ITEM_FORMAT;
    /** The definition's full id, as in the manifest. */
    id: string;
    /** The contract's version. */
    version: string;
    /** SHA-256 of everything in the item except `access` and the hash itself. */
    hash: string;
    /** Engine versions the files work with, as a range. */
    engine: string;
    /** Icon ids the design uses directly or as placeholders. */
    icons: string[];
    /** Files, relative to the block folder, that export the contract and the design. */
    contract: string;
    design: string;
    license: string;
    access: Access;
  };
}

/** What a registry knows about a block besides its definition and files. */
export interface RegistryEntry {
  /** The block's folder under `blocks/`, also the item's name. */
  folder: string;
  title: string;
  license: string;
  access: Access;
  contract: ComponentContract;
  design: DesignDefinition;
}

export interface BuildItemOptions {
  /** The block folder's files, relative to it, tests excluded. */
  files: Readonly<Record<string, string>>;
  /** Engine versions the files work with, usually `^` and the current version. */
  engine: string;
}

/** The SHA-256 of a file's content, as the lockfile records it. */
export function fileHash(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

/** The npm package of a bare import specifier, or undefined for relative and builtin ones. */
function packageOf(specifier: string): string | undefined {
  if (specifier.startsWith(".") || specifier.startsWith("/") || specifier.startsWith("node:")) {
    return undefined;
  }
  const segments = specifier.split("/");
  return specifier.startsWith("@") ? segments.slice(0, 2).join("/") : segments[0];
}

function importedPackages(files: Readonly<Record<string, string>>): string[] {
  const packages = new Set<string>();
  for (const content of Object.values(files)) {
    for (const match of content.matchAll(/\b(?:from|import)\s+"([^"]+)"/g)) {
      const name = packageOf(match[1] ?? "");
      if (name) packages.add(name);
    }
  }
  return [...packages].sort();
}

function definitionFile(files: Readonly<Record<string, string>>, folder: string, kind: string) {
  const file = `${folder}.${kind}.ts`;
  if (!(file in files)) throw new Error(`The ${folder} block has no ${file}.`);
  return file;
}

/** The hash of an item, which `access` and the hash itself don't affect. */
export function itemHash(item: Omit<RegistryItem, "meta"> & { meta: object }): string {
  const { hash: _hash, access: _access, ...meta } = item.meta as Record<string, unknown>;
  return createHash("sha256")
    .update(stableStringify({ ...item, meta }))
    .digest("hex");
}

/** Builds the registry item of one block from its definition and files. */
export function buildRegistryItem(entry: RegistryEntry, options: BuildItemOptions): RegistryItem {
  const { contract, design, folder } = entry;
  if (design.component !== contract.id) {
    throw new Error(`The ${folder} design is for ${design.component}, not ${contract.id}.`);
  }
  const icons = new Set<string>();
  walkDesign(design.root, (node) => {
    if (node.kind !== "icon") return;
    if ("icon" in node.source) icons.add(node.source.icon.id);
    if (node.placeholder) icons.add(node.placeholder.id);
  });
  const paths = Object.keys(options.files).sort();
  const item: RegistryItem = {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name: folder,
    type: "registry:block",
    title: entry.title,
    description: contract.description ?? "",
    dependencies: importedPackages(options.files),
    registryDependencies: [],
    files: paths.map((path) => ({
      path: `blocks/${folder}/${path}`,
      type: "registry:file",
      target: `src/blocks/${folder}/${path}`,
      content: options.files[path] ?? "",
    })),
    meta: {
      itemFormat: ITEM_FORMAT,
      id: contract.id,
      version: contract.version,
      hash: "",
      engine: options.engine,
      icons: [...icons].sort(),
      contract: definitionFile(options.files, folder, "contract"),
      design: definitionFile(options.files, folder, "design"),
      license: entry.license,
      access: entry.access,
    },
  };
  item.meta.hash = itemHash(item);
  return item;
}

/** A registry's index: every item without file contents, in the shadcn `registry.json` shape. */
export interface RegistryIndex {
  $schema: "https://ui.shadcn.com/schema/registry.json";
  name: string;
  homepage: string;
  items: (Omit<RegistryItem, "$schema" | "files"> & {
    files: Omit<RegistryFile, "content">[];
  })[];
}

export function registryIndex(
  name: string,
  homepage: string,
  items: readonly RegistryItem[],
): RegistryIndex {
  return {
    $schema: "https://ui.shadcn.com/schema/registry.json",
    name,
    homepage,
    items: items.map(({ $schema: _schema, files, ...item }) => ({
      ...item,
      files: files.map(({ content: _content, ...file }) => file),
    })),
  };
}
