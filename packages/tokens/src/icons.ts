import { collections } from "./collections.ts";
import { createTokenResolver, type ModeSelection } from "./resolve.ts";

export interface IconDefaults {
  style: string;
  weight: string;
}

const resolver = createTokenResolver(collections);

/** The icon style and weight used when an icon reference doesn't set them. */
export function iconDefaults(modes: ModeSelection = {}): IconDefaults {
  return {
    style: resolver.resolve("icon.style", modes).value as string,
    weight: resolver.resolve("icon.weight", modes).value as string,
  };
}
