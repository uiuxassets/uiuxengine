import { createHash } from "node:crypto";
import {
  type ComponentContract,
  type DesignDefinition,
  stableStringify,
  walkDesign,
} from "@uiuxengine/core";

/** Format of registry items. Goes up when a reader of the previous format would misread one. */
export const ITEM_FORMAT = 3;

/** The published JSON Schema of an item in this format. Released schemas never change. */
export const ITEM_SCHEMA_URL = `https://uiuxengine.com/schema/v${ITEM_FORMAT}/registry-item.json`;

/** The published JSON Schema of a registry index in this format. */
export const INDEX_SCHEMA_URL = `https://uiuxengine.com/schema/v${ITEM_FORMAT}/registry.json`;

/**
 * Who may download an item. Distribution metadata only: definitions, the manifest, CSS classes
 * and Figma ids never see it, and neither does the item's hash (ADR 0017).
 */
export type Access = "free" | "pro";

/** What an item installs. Blocks are the only kind so far. */
export type ItemKind = "block";

/** A file the CLI copies into the project, under the blocks folder in the item's own folder. */
export interface RegistryFile {
  /** Relative to the item's folder, with `/` separators. */
  path: string;
  content: string;
}

/** One installable item (ADR 0022). */
export interface RegistryItem {
  $schema?: typeof ITEM_SCHEMA_URL;
  itemFormat: typeof ITEM_FORMAT;
  kind: ItemKind;
  /** The item's folder name, kebab-case. */
  name: string;
  /** The definition's full id, as in the manifest. */
  id: string;
  /** The contract's version, which goes up when the content does. */
  version: string;
  title: string;
  description: string;
  /** Engine versions the content was made and checked for, as a range. */
  engineRange: string;
  /** The license the files are under. */
  license: string;
  access: Access;
  /** SHA-256 of the installable content, as `itemHash` computes it. */
  hash: string;
  /** npm packages the files import. The CLI reports missing ones and installs nothing. */
  dependencies: string[];
  /** Other items this one needs installed first, by name. */
  requires: string[];
  /** Icon ids the design uses directly or as placeholders. */
  icons: string[];
  /** The files, relative to the item's folder, that export the contract and the design. */
  definition: { contract: string; design: string };
  files: RegistryFile[];
}

/** The fields the hash covers: what a project receives, not how a registry presents or gates it. */
export type ItemContent = Pick<
  RegistryItem,
  | "kind"
  | "name"
  | "id"
  | "version"
  | "license"
  | "dependencies"
  | "requires"
  | "icons"
  | "definition"
  | "files"
>;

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
  engineRange: string;
}

/** The SHA-256 of a file's content, as the lockfile records it. */
export function fileHash(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

/** Orders strings by UTF-16 code unit, as the hash specification requires. */
function byCodeUnit(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * The hash of an item's content: SHA-256, as lowercase hex, of the UTF-8 bytes of the covered
 * fields serialized as JSON with object keys sorted, no whitespace, and `dependencies`, `requires`,
 * `icons` and `files` (by path) sorted by UTF-16 code unit. File content is hashed as given.
 */
export function itemHash(item: ItemContent): string {
  const sorted = (values: readonly string[]) => [...values].sort(byCodeUnit);
  const content = {
    kind: item.kind,
    name: item.name,
    id: item.id,
    version: item.version,
    license: item.license,
    dependencies: sorted(item.dependencies),
    requires: sorted(item.requires),
    icons: sorted(item.icons),
    definition: { contract: item.definition.contract, design: item.definition.design },
    files: item.files
      .map(({ path, content }) => ({ path, content }))
      .sort((a, b) => byCodeUnit(a.path, b.path)),
  };
  return fileHash(stableStringify(content));
}

/** The npm package of a bare import specifier, or undefined for relative and builtin ones. */
function packageOf(specifier: string): string | undefined {
  if (specifier.startsWith(".") || specifier.startsWith("/") || specifier.startsWith("node:")) {
    return undefined;
  }
  const segments = specifier.split("/");
  return specifier.startsWith("@") ? segments.slice(0, 2).join("/") : segments[0];
}

/**
 * The packages a block's files import: `from "…"` in imports and re-exports, side-effect imports
 * and `import("…")`, with either quote. Specifiers in comments count too.
 */
function importedPackages(files: Readonly<Record<string, string>>): string[] {
  const packages = new Set<string>();
  for (const content of Object.values(files)) {
    for (const match of content.matchAll(/\b(?:from|import)\s*(?:\(\s*)?(["'])([^"'\n]+)\1/g)) {
      const name = packageOf(match[2] ?? "");
      if (name) packages.add(name);
    }
  }
  return [...packages].sort(byCodeUnit);
}

function definitionFile(files: Readonly<Record<string, string>>, folder: string, kind: string) {
  const file = `${folder}.${kind}.ts`;
  if (!(file in files)) throw new Error(`The ${folder} block has no ${file}.`);
  return file;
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
  const item: RegistryItem = {
    $schema: ITEM_SCHEMA_URL,
    itemFormat: ITEM_FORMAT,
    kind: "block",
    name: folder,
    id: contract.id,
    version: contract.version,
    title: entry.title,
    description: contract.description ?? "",
    engineRange: options.engineRange,
    license: entry.license,
    access: entry.access,
    hash: "",
    dependencies: importedPackages(options.files),
    requires: [],
    icons: [...icons].sort(byCodeUnit),
    definition: {
      contract: definitionFile(options.files, folder, "contract"),
      design: definitionFile(options.files, folder, "design"),
    },
    files: Object.keys(options.files)
      .sort(byCodeUnit)
      .map((path) => ({ path, content: options.files[path] ?? "" })),
  };
  item.hash = itemHash(item);
  return item;
}

/** An index entry: an item without `$schema` and without file contents. */
export type IndexEntry = Omit<RegistryItem, "$schema" | "files"> & {
  files: Omit<RegistryFile, "content">[];
};

/** A registry's index: every item without file contents. */
export interface RegistryIndex {
  $schema?: typeof INDEX_SCHEMA_URL;
  name: string;
  homepage?: string;
  items: IndexEntry[];
}

export function registryIndex(
  name: string,
  homepage: string,
  items: readonly RegistryItem[],
): RegistryIndex {
  return {
    $schema: INDEX_SCHEMA_URL,
    name,
    homepage,
    items: items.map(({ $schema: _schema, files, ...item }) => ({
      ...item,
      files: files.map(({ path }) => ({ path })),
    })),
  };
}
