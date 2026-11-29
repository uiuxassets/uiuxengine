import { useCallback, useEffect, useRef, useState } from "react";
import { isDev } from "../dev.ts";

type Value = boolean | string | null | readonly string[];

function sameValue(a: Value, b: Value): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => item === b[index]);
  }
  return a === b;
}

export interface Controllable<T extends Value> {
  /** The current value: the host's when controlled, else the component's own. */
  value: T;
  /** The value reset returns to. */
  initial: T;
  /**
   * Requests a change from a person, an agent or a reset. Commits it when uncontrolled, then
   * reports it. Returns whether the value changes; an unchanged value reports nothing.
   */
  request: (next: T) => boolean;
}

/**
 * A controllable state (ADR 0024). The component is controlled when the host passes a value on
 * the first render, `null` included, and the mode is fixed at mount. Changes the host makes are
 * never reported back.
 */
export function useControllableState<T extends Value>(options: {
  name: string;
  controlled: T | undefined;
  defaultValue: T | undefined;
  fallback: T;
  onChange: ((value: T) => void) | undefined;
}): Controllable<T> {
  const { controlled, onChange } = options;
  const isControlled = useRef(controlled !== undefined).current;
  const initial = useRef(controlled ?? options.defaultValue ?? options.fallback).current;
  const [own, setOwn] = useState<T>(initial);
  const value = isControlled && controlled !== undefined ? controlled : own;

  const switched = isControlled !== (controlled !== undefined);
  useEffect(() => {
    if (isDev && switched) {
      console.error(
        `[uiuxengine] "${options.name}" switched between controlled and uncontrolled. It keeps the mode it had when it mounted.`,
      );
    }
  }, [switched, options.name]);

  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  const request = useCallback(
    (next: T) => {
      if (sameValue(latest.current.value, next)) return false;
      latest.current.value = next;
      if (!isControlled) setOwn(next);
      latest.current.onChange?.(next);
      return true;
    },
    [isControlled],
  );
  return { value, initial, request };
}
