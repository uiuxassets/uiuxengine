import { type PrimaryPane, splitterDelta } from "./bounds.ts";
import type { ActivationPolicy } from "./composite.ts";
import { arrowMove, type Direction, type Move, type Orientation } from "./navigation.ts";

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

/** Where a key moves in a horizontal or vertical composite: by arrow, or to an end. */
function compositeMove(
  orientation: Orientation,
  direction: Direction,
  key: string,
): Move | undefined {
  if (key === "Home") return "first";
  if (key === "End") return "last";
  return arrowMove(orientation, direction, key);
}

/**
 * What a key does to the focused tab (ADR 0048). A renderer prevents the default of every action
 * but `none`. With automatic activation a move also selects; Enter and Space select only when
 * activation is manual.
 */
export type TabsKeyAction = { type: "move"; move: Move } | { type: "select" } | { type: "none" };

/** The tabs keyboard contract, from the WAI-ARIA tabs pattern. */
export function tabsKeyAction(
  state: { orientation: Orientation; direction: Direction; activation: ActivationPolicy },
  input: KeyInput,
): TabsKeyAction {
  const { key } = input;
  if (input.altKey || input.ctrlKey || input.metaKey) return { type: "none" };
  const move = compositeMove(state.orientation, state.direction, key);
  if (move) return { type: "move", move };
  if ((key === "Enter" || key === " ") && state.activation === "manual") return { type: "select" };
  return { type: "none" };
}

/**
 * What a key does in a toolbar (ADR 0048). A renderer prevents the default of a `move`, and acts
 * only on a key the focused item didn't handle, so a closed Select keeps the arrows that open it.
 */
export type ToolbarKeyAction = { type: "move"; move: Move } | { type: "none" };

/** The toolbar keyboard contract, from the WAI-ARIA toolbar pattern. */
export function toolbarKeyAction(
  state: { orientation: Orientation; direction: Direction },
  input: KeyInput,
): ToolbarKeyAction {
  if (input.altKey || input.ctrlKey || input.metaKey) return { type: "none" };
  const move = compositeMove(state.orientation, state.direction, input.key);
  return move ? { type: "move", move } : { type: "none" };
}

/**
 * What a key does to a focused splitter (ADR 0049): move by whole steps, or go to a bound. A
 * renderer prevents the default of every action but `none`.
 */
export type SplitterKeyAction =
  | { type: "step"; steps: number }
  | { type: "bound"; bound: "min" | "max" }
  | { type: "none" };

/**
 * The window splitter keyboard contract, from the WAI-ARIA pattern. A vertical separator takes
 * ArrowLeft and ArrowRight, a horizontal one ArrowUp and ArrowDown. Enter doesn't collapse.
 */
export function splitterKeyAction(
  state: { orientation: Orientation; direction: Direction; primary: PrimaryPane },
  input: KeyInput,
): SplitterKeyAction {
  const { key } = input;
  if (input.altKey || input.ctrlKey || input.metaKey) return { type: "none" };
  if (key === "Home") return { type: "bound", bound: "min" };
  if (key === "End") return { type: "bound", bound: "max" };
  const vertical = state.orientation === "vertical";
  const moves: Readonly<Record<string, readonly [number, number]>> = vertical
    ? { ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
    : { ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const move = moves[key];
  if (!move) return { type: "none" };
  return { type: "step", steps: splitterDelta(state, move[0], move[1]) };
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

/**
 * What a key does to a search field with a list (ADR 0070). Focus stays in the field, so the keys
 * that edit or move the caret, such as Home and End, stay the field's. A renderer prevents the
 * default of every action but `none`.
 */
export type SearchKeyAction =
  | { type: "move"; move: Move }
  | { type: "open" }
  | { type: "clear" }
  | { type: "none" };

/** The search field's keyboard contract. Enter with a modifier opens a link as a click with it does. */
export function searchKeyAction(state: { filled: boolean }, input: KeyInput): SearchKeyAction {
  const { key } = input;
  if (key === "Enter") return { type: "open" };
  if (input.altKey || input.ctrlKey || input.metaKey) return { type: "none" };
  if (key === "ArrowDown") return { type: "move", move: "next" };
  if (key === "ArrowUp") return { type: "move", move: "previous" };
  if (key === "PageDown") return { type: "move", move: "pageNext" };
  if (key === "PageUp") return { type: "move", move: "pagePrevious" };
  // An empty field leaves Escape to what it is in, such as a popover.
  if (key === "Escape" && state.filled) return { type: "clear" };
  return { type: "none" };
}
