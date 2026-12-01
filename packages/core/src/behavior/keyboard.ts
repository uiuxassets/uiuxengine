import type { Move } from "./navigation.ts";

/** The parts of a keyboard event the keyboard contracts read. */
export interface KeyInput {
  key: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
}

/** A single character typed without a modifier that commands rather than types. */
export function printableCharacter(input: KeyInput): string | undefined {
  if (input.ctrlKey || input.metaKey || input.altKey) return undefined;
  return [...input.key].length === 1 ? input.key : undefined;
}

/**
 * What a key does to a select-only combobox. A renderer prevents the key's default for every
 * action but `none` and a Tab `close`, and stops Escape from propagating when it closes.
 */
export type SelectKeyAction =
  | { type: "open"; active: "selected" | "first" | "last" }
  | { type: "open"; active: "match"; character: string }
  | { type: "move"; move: Move }
  | { type: "choose" }
  | { type: "close"; by: "escape" | "tab" }
  | { type: "typeahead"; character: string }
  | { type: "none" };

/** The Select keyboard contract (ADR 0026), as a pure function of the key and the state. */
export function selectKeyAction(
  state: { open: boolean; typing: boolean },
  input: KeyInput,
): SelectKeyAction {
  const { key, altKey = false } = input;
  if (!state.open) {
    if (key === "Enter" || key === " ") return { type: "open", active: "selected" };
    if (key === "ArrowDown" || (key === "ArrowUp" && !altKey)) {
      return { type: "open", active: "selected" };
    }
    if (key === "Home") return { type: "open", active: "first" };
    if (key === "End") return { type: "open", active: "last" };
    const character = key === " " ? undefined : printableCharacter(input);
    if (character !== undefined) return { type: "open", active: "match", character };
    return { type: "none" };
  }
  if (key === " " && state.typing) return { type: "typeahead", character: " " };
  if (key === "Enter" || key === " ") return { type: "choose" };
  if (key === "ArrowDown") return altKey ? { type: "none" } : { type: "move", move: "next" };
  if (key === "ArrowUp") return altKey ? { type: "choose" } : { type: "move", move: "previous" };
  if (key === "Home") return { type: "move", move: "first" };
  if (key === "End") return { type: "move", move: "last" };
  if (key === "PageDown") return { type: "move", move: "pageNext" };
  if (key === "PageUp") return { type: "move", move: "pagePrevious" };
  if (key === "Escape") return { type: "close", by: "escape" };
  if (key === "Tab") return { type: "close", by: "tab" };
  const character = printableCharacter(input);
  if (character !== undefined) return { type: "typeahead", character };
  return { type: "none" };
}

/**
 * What a key does to a menu button's trigger (ADR 0032). A renderer prevents the default of every
 * action but `none`, so the button's own activation doesn't toggle the menu a second time.
 */
export type MenuTriggerKeyAction =
  | { type: "open"; focus: "first" | "last" }
  | { type: "close" }
  | { type: "none" };

/** The menu button trigger's keyboard contract. The menu may be open with focus on the trigger. */
export function menuTriggerKeyAction(
  state: { open: boolean },
  input: KeyInput,
): MenuTriggerKeyAction {
  const { key } = input;
  if (input.altKey || input.ctrlKey || input.metaKey) return { type: "none" };
  if (key === "Enter" || key === " " || key === "ArrowDown")
    return { type: "open", focus: "first" };
  if (key === "ArrowUp") return { type: "open", focus: "last" };
  if (key === "Escape" && state.open) return { type: "close" };
  return { type: "none" };
}

/**
 * What a key does to the focused item of an open menu. A renderer prevents the default for every
 * action but `none` and a Tab `close`, so Tab still moves focus on.
 */
export type MenuKeyAction =
  | { type: "move"; move: Move }
  | { type: "activate" }
  | { type: "close"; by: "escape" | "tab" }
  | { type: "typeahead"; character: string }
  | { type: "none" };

/** The menu keyboard contract (ADR 0032), for focus on one of its items. */
export function menuKeyAction(state: { typing: boolean }, input: KeyInput): MenuKeyAction {
  const { key } = input;
  if (input.altKey || input.ctrlKey || input.metaKey) return { type: "none" };
  if (key === "ArrowDown") return { type: "move", move: "next" };
  if (key === "ArrowUp") return { type: "move", move: "previous" };
  if (key === "Home") return { type: "move", move: "first" };
  if (key === "End") return { type: "move", move: "last" };
  if (key === " " && state.typing) return { type: "typeahead", character: " " };
  if (key === "Enter" || key === " ") return { type: "activate" };
  if (key === "Escape") return { type: "close", by: "escape" };
  if (key === "Tab") return { type: "close", by: "tab" };
  const character = printableCharacter(input);
  if (character !== undefined) return { type: "typeahead", character };
  return { type: "none" };
}

/** What a key does to a listbox with multiple selection. */
export type ListboxKeyAction =
  | { type: "move"; move: Move }
  | { type: "toggle" }
  | { type: "typeahead"; character: string }
  | { type: "none" };

/** The multi-select listbox keyboard contract (ADR 0026). */
export function listboxKeyAction(state: { typing: boolean }, input: KeyInput): ListboxKeyAction {
  const { key } = input;
  if (input.altKey || input.ctrlKey || input.metaKey) return { type: "none" };
  if (key === "ArrowDown") return { type: "move", move: "next" };
  if (key === "ArrowUp") return { type: "move", move: "previous" };
  if (key === "Home") return { type: "move", move: "first" };
  if (key === "End") return { type: "move", move: "last" };
  if (key === " ") return state.typing ? { type: "typeahead", character: " " } : { type: "toggle" };
  const character = printableCharacter(input);
  if (character !== undefined) return { type: "typeahead", character };
  return { type: "none" };
}
