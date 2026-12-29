/**
 * A serializable reference to an icon. The core doesn't know any icon library: renderers and
 * the Figma plugin resolve references through a catalog.
 */
export interface IconRef {
  type: "icon";
  /** The icon name in the catalog, for example `play` or `chevron-down`. */
  id: string;
  /** For UI/UX Icons: `line`, `duotone` or `solid`. Falls back to the theme's default. */
  variant?: string;
  /** For UI/UX Icons: `light`, `regular` or `bold`. Falls back to the theme's default. */
  weight?: string;
}

export interface ResolvedIconRef {
  type: "icon";
  id: string;
  variant: string;
  weight: string;
}

export const ICON_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ICON_KEYS = new Set(["type", "id", "variant", "weight"]);

export function icon(id: string, options: { variant?: string; weight?: string } = {}): IconRef {
  return { type: "icon", id, ...options };
}

/** Describes why a value isn't a valid icon reference, or returns undefined if it is one. */
export function iconRefProblem(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return "must be an icon reference object";
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!ICON_KEYS.has(key)) return `has unknown key "${key}"`;
  }
  if (record.type !== "icon") return 'must have type "icon"';
  if (typeof record.id !== "string" || !ICON_ID_PATTERN.test(record.id)) {
    return "must have an id made of lowercase letters, digits and dashes";
  }
  for (const key of ["variant", "weight"] as const) {
    const part = record[key];
    if (part !== undefined && (typeof part !== "string" || !ICON_ID_PATTERN.test(part))) {
      return `has an invalid ${key}`;
    }
  }
  return undefined;
}

export function isIconRef(value: unknown): value is IconRef {
  return iconRefProblem(value) === undefined;
}

export function resolveIconRef(
  ref: IconRef,
  defaults: { variant: string; weight: string },
): ResolvedIconRef {
  return {
    type: "icon",
    id: ref.id,
    variant: ref.variant ?? defaults.variant,
    weight: ref.weight ?? defaults.weight,
  };
}
