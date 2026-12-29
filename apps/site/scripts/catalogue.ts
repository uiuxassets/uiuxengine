/**
 * Reads the catalogue of Pro items the build may be given (ADR 0059): a folder with
 * `pro-catalogue.json`, and a light and a dark PNG of each item, named after it. Anything the site
 * doesn't show stops the build, so that nothing else of an item can reach it.
 */
import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ITEM_NAME_PATTERN, satisfies } from "@uiuxengine/cli";
import type { ProItem } from "../src/site.ts";

const FIELDS = ["name", "title", "description", "kind", "engineRange"] as const;
const MAX_IMAGE_BYTES = 1_000_000;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Fails unless the object has exactly these fields. */
function checkFields(value: unknown, fields: readonly string[], label: string) {
  if (!isObject(value)) throw new Error(`${label} isn't an object.`);
  const extra = Object.keys(value).filter((key) => !fields.includes(key));
  if (extra.length > 0) throw new Error(`${label} has a field it can't have: ${extra.join(", ")}.`);
  const missing = fields.filter((key) => value[key] === undefined);
  if (missing.length > 0) throw new Error(`${label} is missing ${missing.join(", ")}.`);
  return value;
}

/** A PNG's size in pixels, once the file is known to be a regular PNG of a sensible size. */
function pngSize(file: string): { width: number; height: number } {
  const stats = lstatSync(file, { throwIfNoEntry: false });
  if (!stats?.isFile()) throw new Error(`${file} isn't a regular file.`);
  if (stats.size > MAX_IMAGE_BYTES) throw new Error(`${file} is over ${MAX_IMAGE_BYTES} bytes.`);
  const png = readFileSync(file);
  if (png.length < 24 || !png.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error(`${file} isn't a PNG.`);
  }
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

/** An item's image in the catalogue, and in the site's `images/pro/`. */
export const imageFile = (name: string, mode: "light" | "dark") => `${name}-${mode}.png`;

/** The items of a catalogue folder. `taken` are the names of the site's own blocks. */
export function readCatalogue(folder: string, taken: readonly string[]): ProItem[] {
  const file = join(folder, "pro-catalogue.json");
  const { items } = checkFields(JSON.parse(readFileSync(file, "utf8")), ["items"], file);
  if (!Array.isArray(items)) throw new Error(`${file} has no list of items.`);
  const names = new Set(taken);
  return items.map((value: unknown, index) => {
    const label = `Item ${index + 1} of ${file}`;
    const entry = checkFields(value, FIELDS, label);
    const [name = "", title = "", description = "", kind, engineRange = ""] = FIELDS.map((key) => {
      const text = entry[key];
      if (typeof text !== "string" || text.trim() === "")
        throw new Error(`${label} has no ${key}.`);
      return text;
    });
    if (!ITEM_NAME_PATTERN.test(name)) throw new Error(`${label} has no valid name.`);
    if (names.has(name)) throw new Error(`${label}: there is a block named ${name} already.`);
    names.add(name);
    if (kind !== "block") throw new Error(`${label} isn't a block.`);
    satisfies("0.0.0", engineRange);
    const light = pngSize(join(folder, imageFile(name, "light")));
    const dark = pngSize(join(folder, imageFile(name, "dark")));
    if (light.width !== dark.width || light.height !== dark.height) {
      throw new Error(`${label}: its images differ in size.`);
    }
    return { name, title, description, kind, engineRange, image: light };
  });
}
