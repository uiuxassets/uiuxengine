import type { ComponentContract } from "@uiuxengine/core";

/** The places the site's specs may link to, by name, each a path from the site's root. */
export const destinations: Readonly<
  Record<string, { path: string; description: string; allowAgent: true }>
> = {
  home: { path: "/", description: "The site's home page.", allowAgent: true },
};

/** A destination's URL from a page whose root is `root`, as `href` gives it; none if unknown. */
export function destinationURL(root: string, name: string): string | undefined {
  const found = Object.hasOwn(destinations, name) ? destinations[name] : undefined;
  if (!found) return undefined;
  return `${root}${found.path.replace(/^\//, "")}` || "./";
}

/**
 * Props with each destination prop's name replaced by what `url` gives it, as React takes them. A
 * name `url` doesn't know is left out, as `SpecRenderer` leaves it out.
 */
export function withURLs(
  contract: ComponentContract,
  props: Readonly<Record<string, unknown>>,
  url: (name: string) => string | undefined,
): Record<string, unknown> {
  const result = { ...props };
  for (const [name, def] of Object.entries(contract.props)) {
    const value = props[name];
    if (def.kind !== "destination" || typeof value !== "string") continue;
    const resolved = url(value);
    if (resolved === undefined) delete result[name];
    else result[name] = resolved;
  }
  return result;
}
