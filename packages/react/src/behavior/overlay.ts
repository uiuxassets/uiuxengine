import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";

const useIsomorphicLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;

function isShown(element: HTMLElement): boolean {
  return element.matches(":popover-open");
}

function show(element: HTMLElement, source: HTMLElement | null) {
  if (isShown(element) || !element.isConnected) return;
  // A trigger the platform disabled, such as one in a disabled fieldset, rules out open.
  if (source?.matches(":disabled")) return;
  if (source) element.showPopover({ source });
  else element.showPopover();
}

/** Whether another auto popover, other than one this one is inside, has taken this one's place. */
function isDisplaced(element: HTMLElement): boolean {
  for (const other of document.querySelectorAll<HTMLElement>(":popover-open")) {
    if (other !== element && other.popover === "auto" && !other.contains(element)) return true;
  }
  return false;
}

/**
 * Binds an overlay part to the Popover API (ADR 0027). The list is a `popover="auto"` in the top
 * layer and the trigger is its `popovertarget`, so the browser handles a click on the trigger,
 * Escape and clicks outside. A native open or close is a request; when the host keeps `open` as it
 * was, the overlay follows the host again. An overlay the platform closed to show another one is
 * displaced (ADR 0030): it is closed and asks to close once, until the host changes `open` or a
 * person opens it, so two overlays held open don't take turns. An overlay that closes with focus
 * inside returns focus to its trigger. A forced preview renders in place without `popover`.
 */
export function usePopover(options: {
  id: string;
  open: boolean;
  forced: boolean;
  request: (open: boolean) => void;
  trigger: RefObject<HTMLElement | null>;
}) {
  const { id, forced, request, trigger } = options;
  const [displaced, setDisplaced] = useState(false);
  const [wanted, setWanted] = useState(options.open);
  if (wanted !== options.open) {
    setWanted(options.open);
    setDisplaced(false);
  }
  const open = options.open && !displaced;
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
      if (opened) setDisplaced(false);
      if (opened === latest.current.open) return;
      cancelAnimationFrame(frame);
      if (!opened && isDisplaced(element)) {
        setDisplaced(true);
        latest.current.request(false);
        return;
      }
      latest.current.request(opened);
      // A native change since this one has a toggle event of its own, which may not have come yet.
      frame = requestAnimationFrame(() => {
        if (isShown(element) !== opened || latest.current.open === opened) return;
        if (latest.current.open) show(element, trigger.current);
        else element.hidePopover();
      });
    };
    // The platform restores focus only to a trigger that had it, which a click in WebKit doesn't give.
    const onBeforeToggle = (event: Event) => {
      if ((event as ToggleEvent).newState !== "closed") return;
      if (element.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true });
    };
    element.addEventListener("toggle", onToggle);
    element.addEventListener("beforetoggle", onBeforeToggle);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener("toggle", onToggle);
      element.removeEventListener("beforetoggle", onBeforeToggle);
    };
  }, [forced, trigger]);

  return {
    /** Whether the overlay is open: false while it is displaced, whatever the state says. */
    open: forced ? options.open : open,
    /** A person asked to open it without a native toggle, such as by key: it isn't displaced. */
    reopen: () => setDisplaced(false),
    listProps: forced ? { id } : { id, ref: list, popover: "auto" as const },
    triggerProps: forced ? {} : { popoverTarget: id },
  };
}
