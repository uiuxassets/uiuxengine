/**
 * Reads the catalogue of Pro the build may be given (ADR 0059): a folder with `pro-catalogue.json`,
 * and a light and a dark PNG of each item, named after it. Anything the site
 * doesn't show stops the build, so that nothing else of an item can reach it.
 */
import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ITEM_NAME_PATTERN, satisfies } from "@uiuxengine/cli";
import { components } from "@uiuxengine/components";
import {
  type ComponentContract,
  type SpecNode,
  specRegistry,
  validateContract,
  validateSpec,
} from "@uiuxengine/core";
import { destinations } from "../src/destinations.ts";
import type { Price, ProItem, ProOffer } from "../src/site.ts";

const TEXT_FIELDS = ["name", "title", "description", "kind", "engineRange"] as const;
const FIELDS = [...TEXT_FIELDS, "contract", "example"] as const;
/** Every field a contract may have, so that nothing else travels in one. */
const CONTRACT_FIELDS: Readonly<Record<keyof ComponentContract, true>> = {
  id: true,
  key: true,
  name: true,
  version: true,
  description: true,
  guidelines: true,
  props: true,
  slots: true,
  events: true,
  state: true,
  item: true,
  modal: true,
  semantics: true,
  constraints: true,
  specs: true,
};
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

/** A year's price: a whole amount in each currency the site shows. */
function readPrice(value: unknown, label: string): Price {
  const { eur, usd } = checkFields(value, ["eur", "usd"], label);
  if (![eur, usd].every((amount) => Number.isInteger(amount) && (amount as number) > 0)) {
    throw new Error(`${label} isn't a whole amount in each currency.`);
  }
  return { eur, usd } as Price;
}

/** An HTTPS origin, with nothing after it. Tests use one on this machine. */
function readOrigin(value: unknown, label: string): string {
  const url = typeof value === "string" ? URL.parse(value) : null;
  const allowed = url?.protocol === "https:" || url?.hostname === "127.0.0.1";
  if (!url || !allowed || url.origin !== value) throw new Error(`${label} isn't an address.`);
  return url.origin;
}

/** An item's contract, which is public: valid, for this item, and nothing but a contract. */
function readContract(value: unknown, name: string, label: string): ComponentContract {
  const of = `The contract of ${label}`;
  if (!isObject(value) || !isObject(value.props) || !isObject(value.semantics)) {
    throw new Error(`${of} isn't a contract.`);
  }
  const extra = Object.keys(value).filter((key) => !Object.hasOwn(CONTRACT_FIELDS, key));
  if (extra.length > 0) throw new Error(`${of} has a field it can't have: ${extra.join(", ")}.`);
  const contract = value as unknown as ComponentContract;
  const issues = validateContract(contract);
  if (issues.length > 0) {
    throw new Error(`${of}: ${issues.map(({ path, message }) => `${path}: ${message}`).join(" ")}`);
  }
  if (contract.id.split(".")[1] !== name) throw new Error(`${of} is of ${contract.id}.`);
  if (components.some((component) => component.contract.id === contract.id)) {
    throw new Error(`${of} has the id of a component, ${contract.id}.`);
  }
  return contract;
}

/** An item's example, as a spec that validates against its contract and the Engine's. */
function readExample(value: unknown, contract: ComponentContract, label: string): SpecNode {
  const registry = specRegistry({
    components: [...components.map((component) => component.contract), contract],
    // The page shows the example as code, so an icon needn't be one the site bundles.
    icons: () => true,
    actions: {},
    destinations,
  });
  const result = validateSpec(value, registry);
  if (!result.ok) {
    const issues = result.issues.map(({ path, message }) => `${path}: ${message}`).join(" ");
    throw new Error(`The example of ${label}: ${issues}`);
  }
  const example = value as SpecNode;
  if (example.component !== contract.id) {
    throw new Error(`The example of ${label} is of ${example.component}.`);
  }
  return example;
}

/** A catalogue folder. `taken` are the names of the site's own blocks. */
export function readCatalogue(
  folder: string,
  taken: readonly string[],
): { items: ProItem[]; offer: ProOffer } {
  const file = join(folder, "pro-catalogue.json");
  const read = checkFields(
    JSON.parse(readFileSync(file, "utf8")),
    ["items", "prices", "previews"],
    file,
  );
  const prices = checkFields(read.prices, ["solo", "team"], `The prices of ${file}`);
  const offer: ProOffer = {
    prices: {
      solo: readPrice(prices.solo, `The Solo price of ${file}`),
      team: readPrice(prices.team, `The Team price of ${file}`),
    },
    previews: readOrigin(read.previews, `The previews' address of ${file}`),
  };
  return { items: readItems(read.items, folder, file, taken), offer };
}

function readItems(
  items: unknown,
  folder: string,
  file: string,
  taken: readonly string[],
): ProItem[] {
  if (!Array.isArray(items)) throw new Error(`${file} has no list of items.`);
  const names = new Set(taken);
  return items.map((value: unknown, index) => {
    const label = `Item ${index + 1} of ${file}`;
    const entry = checkFields(value, FIELDS, label);
    const [name = "", title = "", description = "", kind, engineRange = ""] = TEXT_FIELDS.map(
      (key) => {
        const text = entry[key];
        if (typeof text !== "string" || text.trim() === "")
          throw new Error(`${label} has no ${key}.`);
        return text;
      },
    );
    if (!ITEM_NAME_PATTERN.test(name)) throw new Error(`${label} has no valid name.`);
    if (names.has(name)) throw new Error(`${label}: there is a block named ${name} already.`);
    names.add(name);
    if (kind !== "block") throw new Error(`${label} isn't a block.`);
    satisfies("0.0.0", engineRange);
    const contract = readContract(entry.contract, name, label);
    const example = readExample(entry.example, contract, label);
    const light = pngSize(join(folder, imageFile(name, "light")));
    const dark = pngSize(join(folder, imageFile(name, "dark")));
    if (light.width !== dark.width || light.height !== dark.height) {
      throw new Error(`${label}: its images differ in size.`);
    }
    return { name, title, description, kind, engineRange, contract, example, image: light };
  });
}
