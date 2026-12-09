import type { SpecAuthor, SpecDestination } from "@uiuxengine/core";

export interface DestinationDefinition {
  /** The URL a link to it goes to. */
  href: string;
  description?: string;
  /** Whether a spec an agent wrote may name it. Defaults to false. */
  allowAgent?: boolean;
}

export interface DestinationDescription {
  name: string;
  description?: string;
  allowAgent: boolean;
}

export interface DestinationRegistry {
  /** A registered destination, as specs see it, or undefined. */
  get(name: string): SpecDestination | undefined;
  /** Its URL, when a spec by this author may name it. Checked on every render (ADR 0050). */
  resolve(name: string, author: SpecAuthor): string | undefined;
  /** What a spec's author is told: names and descriptions, never URLs. */
  describe(): DestinationDescription[];
}

const DESTINATION_NAME = /^[a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*)*$/;

/** Schemes that run code instead of going somewhere. */
const SCRIPT_URL = /^\s*(?:javascript|vbscript|data):/i;

/**
 * Registers the places a spec's links may go, by name. A spec names a destination and never
 * gives a URL, so nothing an agent writes becomes one.
 */
export function createDestinationRegistry(
  destinations: Readonly<Record<string, DestinationDefinition>>,
): DestinationRegistry {
  const registered = new Map<string, DestinationDefinition>();
  for (const [name, definition] of Object.entries(destinations)) {
    if (!DESTINATION_NAME.test(name)) {
      throw new Error(
        `Invalid destination name "${name}". Use dot-separated camelCase, like "docs.installation".`,
      );
    }
    if (SCRIPT_URL.test(definition.href)) {
      throw new Error(`Destination "${name}" has a script URL, which a link can't go to.`);
    }
    registered.set(name, { ...definition });
  }
  return {
    get: (name) => {
      const definition = registered.get(name);
      return definition ? { allowAgent: definition.allowAgent === true } : undefined;
    },
    resolve: (name, author) => {
      const definition = registered.get(name);
      if (!definition || (author !== "host" && definition.allowAgent !== true)) return undefined;
      return definition.href;
    },
    describe: () =>
      [...registered].map(([name, definition]) => ({
        name,
        ...(definition.description ? { description: definition.description } : {}),
        allowAgent: definition.allowAgent === true,
      })),
  };
}
