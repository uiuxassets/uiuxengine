import { SYSTEM_TOKEN_ROOTS } from "./collections.ts";
import { isCompositeType } from "./composite.ts";
import { aliasTarget, isAlias } from "./helpers.ts";
import { flattenTokens } from "./resolve.ts";
import type { Token, TokenCollection, TokenRecord } from "./types.ts";

/** UI/UX's prefix, for classes, variables and data attributes (ADR 0053). */
export const CSS_PREFIX = "uiux";

/**
 * The CSS custom property for a token path. A system token gets the prefix: `color.fg.default`
 * becomes `--uiux-color-fg-default`. Any other root is the namespace that owns the token, which
 * definition sets and token override files are checked for, so `acme.brand.600` becomes
 * `--acme-brand-600`.
 */
export function cssVar(path: string): string {
  const name = path.replaceAll(".", "-");
  const root = path.split(".")[0] as string;
  return SYSTEM_TOKEN_ROOTS.includes(root) ? `--${CSS_PREFIX}-${name}` : `--${name}`;
}

/**
 * Why a namespace is taken, or undefined when it isn't: `uiux` is UI/UX's prefix, and a system
 * token root would give the namespace's tokens UI/UX's variables.
 */
export function namespaceProblem(namespace: string): string | undefined {
  if (namespace === CSS_PREFIX) {
    return `"${namespace}" is UI/UX's CSS prefix, so it can't be a namespace.`;
  }
  if (SYSTEM_TOKEN_ROOTS.includes(namespace)) {
    return `"${namespace}" is a system token root, so it can't be a namespace.`;
  }
  return undefined;
}

/** A data attribute of the shared vocabulary: `variant` becomes `data-uiux-variant`. */
export function dataAttribute(name: string): string {
  return `data-${CSS_PREFIX}-${name}`;
}

export function cssValue(token: Token): string {
  const value = token.$value;
  if (isAlias(value)) return `var(${cssVar(aliasTarget(value))})`;
  switch (token.$type) {
    case "color": {
      const color = value as { hex: string; alpha: number };
      if (color.alpha === 1) return color.hex;
      const alpha = Math.round(color.alpha * 255)
        .toString(16)
        .padStart(2, "0");
      return `${color.hex}${alpha}`;
    }
    case "dimension":
    case "duration": {
      const dimension = value as { value: number; unit: string };
      return `${dimension.value}${dimension.unit}`;
    }
    case "fontFamily":
      return (value as string[])
        .map((family) => (/\s/.test(family) ? `"${family}"` : family))
        .join(", ");
    case "number":
    case "fontWeight":
      return String(value);
    case "string": {
      const text = value as string;
      return /^[a-z][a-z0-9-]*$/i.test(text) ? text : JSON.stringify(text);
    }
    case "typography":
    case "shadow":
      throw new Error(`A ${token.$type} token has no single CSS value; it's expanded where used.`);
  }
}

export function block(selector: string, declarations: string[]): string {
  return `${selector} {\n${declarations.map((line) => `  ${line}`).join("\n")}\n}`;
}

/** The selector of a mode block. The default mode also applies on `:root`, with no specificity. */
export function modeSelector(collection: TokenCollection, mode: string): string {
  const attribute = collection.modeAttribute;
  if (!attribute) return ":root";
  return mode === collection.defaultMode
    ? `:where(:root), [${attribute}="${mode}"]`
    : `[${attribute}="${mode}"]`;
}

/** The dark theme for a root element with no `data-uiux-theme`, when the system prefers it. */
export function systemDarkBlock(collection: TokenCollection, declarations: string[]): string {
  const dark = block(`:root:not([${collection.modeAttribute}])`, declarations);
  return `@media (prefers-color-scheme: dark) {\n${indent(dark)}\n}`;
}

function modeDeclarations(
  collection: TokenCollection,
  mode: string,
  extra: string[] = [],
  aliases: ReadonlyMap<string, string> = new Map(),
): string[] {
  const tree = collection.tokens[mode];
  if (!tree) throw new Error(`Collection "${collection.id}" has no mode "${mode}".`);
  // Composites have no variable: they're expanded where they're used.
  const tokens = flattenTokens(tree).filter(({ token }) => !isCompositeType(token.$type));
  const paths = new Set(tokens.map(({ path }) => path));
  return [
    ...extra,
    ...tokens.map(({ path, token }) => `${cssVar(path)}: ${cssValue(token)};`),
    ...[...aliases]
      .filter(([, to]) => paths.has(to))
      .map(([from, to]) => `${cssVar(from)}: var(${cssVar(to)}); /* Deprecated: use ${to}. */`),
  ];
}

/** Old path to current path for every renamed token, following chains of renames. */
export function renamedTokens(records: readonly TokenRecord[]): Map<string, string> {
  const next = new Map<string, string>();
  for (const record of records) if ("to" in record) next.set(record.from, record.to);
  const result = new Map<string, string>();
  for (const from of next.keys()) {
    const seen = new Set([from]);
    let to = next.get(from) as string;
    while (next.has(to)) {
      if (seen.has(to)) throw new Error(`Token rename cycle through "${to}".`);
      seen.add(to);
      to = next.get(to) as string;
    }
    result.set(from, to);
  }
  return result;
}

export interface TokensCSSOptions {
  /**
   * Renamed tokens keep their old variable as an alias of the new one, in every mode block, so
   * that consumer CSS keeps working through the deprecation window.
   */
  records?: readonly TokenRecord[];
}

/**
 * Emits CSS variables for every collection. The default mode applies on `:root`; other modes
 * apply wherever the collection's attribute is set, for example `data-uiux-theme="dark"`. The
 * theme follows `prefers-color-scheme` when no `data-uiux-theme` is set. The default `:root`
 * selector has zero specificity so that a mode attribute on the root element wins regardless of
 * order.
 */
export function emitTokensCSS(
  collections: readonly TokenCollection[],
  options: TokensCSSOptions = {},
): string {
  const aliases = renamedTokens(options.records ?? []);
  const blocks: string[] = ["/* Generated by @uiuxengine/tokens. Do not edit. */"];
  for (const collection of collections) {
    const attribute = collection.modeAttribute;
    const declarations = (mode: string, extra: string[] = []) =>
      modeDeclarations(collection, mode, extra, aliases);
    if (!attribute) {
      for (const mode of collection.modes) {
        const lines = declarations(mode);
        if (lines.length > 0) blocks.push(block(":root", lines));
      }
      continue;
    }
    const scheme = (mode: string) =>
      collection.id === "theme" ? [`color-scheme: ${mode === "dark" ? "dark" : "light"};`] : [];
    for (const mode of collection.modes) {
      blocks.push(block(modeSelector(collection, mode), declarations(mode, scheme(mode))));
    }
    if (collection.id === "theme" && collection.modes.includes("dark")) {
      blocks.push(systemDarkBlock(collection, declarations("dark", scheme("dark"))));
    }
  }
  return `${blocks.join("\n\n")}\n`;
}

function indent(text: string): string {
  return text
    .split("\n")
    .map((line) => `  ${line}`)
    .join("\n");
}
