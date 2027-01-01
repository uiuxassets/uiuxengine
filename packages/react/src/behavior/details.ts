import { type Ref, type SyntheticEvent, useEffect, useLayoutEffect, useRef, useState } from "react";

const useIsomorphicLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;

/**
 * Keeps a native `<details>` and a component's open state in step (ADR 0061). A press on the
 * trigger is a request. What the browser changed by itself is reported, and undone when a
 * controlled host doesn't accept it.
 */
export function useDetails(options: {
  /** Whether it is shown open. */
  open: boolean;
  /** A preview holds it open, and nothing changes it. */
  forced: boolean;
  request: (open: boolean) => void;
  ref: Ref<HTMLDetailsElement> | undefined;
}) {
  const { open, forced, request, ref } = options;
  const details = useRef<HTMLDetailsElement | null>(null);
  const mounted = useRef(false);
  const [, renderAgain] = useState(0);
  const report = (element: HTMLDetailsElement) => {
    if (forced || element.open === open) return;
    request(element.open);
    renderAgain((count) => count + 1);
  };

  // A person may have opened it before it hydrated, which the first run reports. After that the
  // element follows the state.
  useIsomorphicLayoutEffect(() => {
    const element = details.current;
    if (!element) return;
    if (!mounted.current) {
      mounted.current = true;
      report(element);
    } else if (element.open !== open) element.open = open;
  });

  return {
    detailsProps: {
      open,
      ref: (element: HTMLDetailsElement | null) => {
        details.current = element;
        if (typeof ref === "function") ref(element);
        else if (ref) ref.current = element;
      },
      onToggle: (event: SyntheticEvent<HTMLDetailsElement>) => {
        if (event.target === event.currentTarget) report(event.currentTarget);
      },
    },
    onTriggerClick: (event: { preventDefault: () => void }) => {
      event.preventDefault();
      if (!forced) request(!open);
    },
  };
}
