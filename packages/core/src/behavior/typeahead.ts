import type { Collection } from "./collection.ts";
import { isReachable, LISTBOX_NAVIGATION, type NavigationPolicy } from "./navigation.ts";

/** How long typed characters are kept, in milliseconds. */
export const TYPEAHEAD_TIMEOUT = 500;

/** The typed characters and when the last one was typed. */
export interface TypeaheadState {
  buffer: string;
  at: number;
}

export const emptyTypeahead: TypeaheadState = { buffer: "", at: 0 };

/** Whether characters are still being typed, so that Space belongs to the text. */
export function isTyping(state: TypeaheadState, now: number): boolean {
  return state.buffer !== "" && now - state.at < TYPEAHEAD_TIMEOUT;
}

/**
 * Adds a typed character and finds the item whose text starts with the buffer, ignoring case:
 * an enabled one, or any one when the policy reaches disabled items. A first character, or the
 * same character typed again, searches from the item after the active one, so repeating a
 * character cycles through the items it starts. A longer buffer searches from the active item
 * itself, so it stays while it still matches. `match` is null when nothing matches. Time is an
 * argument, so there are no timers.
 */
export function typeahead(
  collection: Collection,
  active: string | null,
  state: TypeaheadState,
  character: string,
  now: number,
  policy: NavigationPolicy = LISTBOX_NAVIGATION,
): { state: TypeaheadState; match: string | null } {
  const buffer = (isTyping(state, now) ? state.buffer : "") + character.toLowerCase();
  const next = { buffer, at: now };
  const repeated = [...buffer].every((char) => char === buffer[0]);
  const search = repeated ? (buffer[0] ?? "") : buffer;
  const { keys } = collection;
  const index = active === null ? -1 : (collection.items.get(active)?.index ?? -1);
  const start = repeated || index === -1 ? index + 1 : index;
  for (let offset = 0; offset < keys.length; offset++) {
    const key = keys[(start + offset) % keys.length] ?? null;
    if (!isReachable(collection, key, policy)) continue;
    const text = collection.items.get(key)?.text.trimStart().toLowerCase() ?? "";
    if (text.startsWith(search)) return { state: next, match: key };
  }
  return { state: next, match: null };
}
