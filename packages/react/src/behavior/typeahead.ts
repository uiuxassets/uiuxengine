import {
  type Collection,
  emptyTypeahead,
  isTyping,
  type TypeaheadState,
  typeahead,
} from "@uiuxengine/core";
import { useRef } from "react";

/** Typeahead over a collection, timed by the keyboard events that type it. */
export function useTypeahead() {
  const state = useRef<TypeaheadState>(emptyTypeahead);
  return {
    typing: (now: number) => isTyping(state.current, now),
    type(collection: Collection, active: string | null, character: string, now: number) {
      const result = typeahead(collection, active, state.current, character, now);
      state.current = result.state;
      return result.match;
    },
    reset() {
      state.current = emptyTypeahead;
    },
  };
}
