import type { TokenCollection } from "./types.ts";

/**
 * One DTCG token file per collection mode, keyed by file name (`color-mode.dark.json`). Aliases may
 * point into other files, so consumers load the primitives file together with each mode.
 */
export function emitDtcgFiles(collections: readonly TokenCollection[]): Record<string, string> {
  const files: Record<string, string> = {};
  for (const collection of collections) {
    for (const mode of collection.modes) {
      const name = collection.modes.length === 1 ? collection.id : `${collection.id}.${mode}`;
      files[`${name}.json`] = `${JSON.stringify(collection.tokens[mode], null, 2)}\n`;
    }
  }
  return files;
}
