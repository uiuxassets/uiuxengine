import { ICON_ID_PATTERN } from "@uiuxengine/core";

/** Component keys of the UI/UX Icons Figma library, captured once from the library file. */
export interface IconKeyMap {
  source: string;
  capturedAt: string;
  /** By icon id: the component set key and a key per variant, `variant=line, weight=regular`. */
  icons: Record<string, { set: string; variants: Record<string, string> }>;
}

export interface IconIdentity {
  id: string;
  variant: string;
  weight: string;
}

/** `plus/line/regular`: identifies an icon variant within one sync. */
export function iconVariantId(icon: IconIdentity): string {
  return `${icon.id}/${icon.variant}/${icon.weight}`;
}

export function emptyIconKeys(): IconKeyMap {
  return { source: "", capturedAt: "", icons: {} };
}

export function variantLabel(variant: string, weight: string): string {
  return `variant=${variant}, weight=${weight}`;
}

/** `Variant=Line, Weight=Regular` becomes `variant=line, weight=regular`. */
export function normalizeVariantName(name: string): string {
  return name
    .split(",")
    .map((pair) => pair.split("=").map((part) => part.trim().toLowerCase()))
    .filter(
      (pair): pair is [string, string] => pair.length === 2 && pair[0] !== "" && pair[1] !== "",
    )
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join(", ");
}

/** `Icons / Chevron Down` becomes `chevron-down`. */
export function normalizeIconName(name: string): string {
  const last = name.split("/").pop() ?? name;
  return last.trim().toLowerCase().replace(/\s+/g, "-");
}

export function iconComponentKey(map: IconKeyMap, icon: IconIdentity): string | undefined {
  const entry = Object.hasOwn(map.icons, icon.id) ? map.icons[icon.id] : undefined;
  return entry?.variants[variantLabel(icon.variant, icon.weight)];
}

export function reverseIconKeys(map: IconKeyMap): Map<string, IconIdentity> {
  const reverse = new Map<string, IconIdentity>();
  for (const [id, entry] of Object.entries(map.icons)) {
    for (const [variant, key] of Object.entries(entry.variants)) {
      const pairs = Object.fromEntries(variant.split(", ").map((pair) => pair.split("=")));
      if (pairs.variant && pairs.weight)
        reverse.set(key, { id, variant: pairs.variant, weight: pairs.weight });
    }
  }
  return reverse;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isKeyEntry(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.set === "string" &&
    isRecord(value.variants) &&
    Object.values(value.variants).every((key) => typeof key === "string")
  );
}

/** Checks the whole shape, since icon keys arrive from the plugin UI and from disk. */
export function isIconKeyMap(value: unknown): value is IconKeyMap {
  return (
    isRecord(value) &&
    typeof value.source === "string" &&
    typeof value.capturedAt === "string" &&
    isRecord(value.icons) &&
    Object.entries(value.icons).every(
      ([id, entry]) => ICON_ID_PATTERN.test(id) && isKeyEntry(entry),
    )
  );
}
