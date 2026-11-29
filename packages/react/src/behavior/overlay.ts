import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";

const useIsomorphicLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;

function isShown(element: HTMLElement): boolean {
  return element.matches(":popover-open");
}

function show(element: HTMLElement, source: HTMLElement | null) {
  if (isShown(element) || !element.isConnected) return;
  if (source) element.showPopover({ source });
  else element.showPopover();
}

/**
 * Binds an overlay part to the Popover API (ADR 0027). The list is a `popover="auto"` in the top
 * layer and the trigger is its `popovertarget`, so the browser handles a click on the trigger,
 * Escape and clicks outside. A native open or close is a request; when the host keeps `open` as it
 * was, the overlay follows the host again. A forced preview renders in place without `popover`.
 */
export function usePopover(options: {
  id: string;
  open: boolean;
  forced: boolean;
  request: (open: boolean) => void;
  trigger: RefObject<HTMLElement | null>;
}) {
  const { id, open, forced, request, trigger } = options;
  const list = useRef<HTMLElement | null>(null);
  const latest = useRef({ open, request });
  latest.current = { open, request };

  useIsomorphicLayoutEffect(() => {
    const element = list.current;
    if (forced || !element) return;
    if (open) show(element, trigger.current);
    else if (isShown(element)) element.hidePopover();
  }, [open, forced, trigger]);

  useEffect(() => {
    const element = list.current;
    if (forced || !element) return;
    let frame = 0;
    const onToggle = (event: Event) => {
      const opened = (event as ToggleEvent).newState === "open";
      if (opened === latest.current.open) return;
      latest.current.request(opened);
      cancelAnimationFrame(frame);
      // A native change since this one has a toggle event of its own, which may not have come yet.
      frame = requestAnimationFrame(() => {
        if (isShown(element) !== opened || latest.current.open === opened) return;
        if (latest.current.open) show(element, trigger.current);
        else element.hidePopover();
      });
    };
    element.addEventListener("toggle", onToggle);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener("toggle", onToggle);
    };
  }, [forced, trigger]);

  return {
    listProps: forced ? { id } : { id, ref: list, popover: "auto" as const },
    triggerProps: forced ? {} : { popoverTarget: id },
  };
}
