import { collections } from "./collections.ts";
import { createTokenResolver, type ModeSelection } from "./resolve.ts";

export interface IconDefaults {
  variant: string;
  weight: string;
}

const resolver = createTokenResolver(collections);

/** The icon variant and weight used when an icon reference doesn't set them. */
export function iconDefaults(modes: ModeSelection = {}): IconDefaults {
  return {
    variant: resolver.resolve("icon.variant", modes).value as string,
    weight: resolver.resolve("icon.weight", modes).value as string,
  };
}
