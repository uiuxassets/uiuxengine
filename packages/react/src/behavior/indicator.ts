import { INDICATOR_PROPERTIES, type IndicatorSelectors } from "@uiuxengine/core";
import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";

const useIsomorphicLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;

/** The properties the layer moves by, which the generated CSS transitions while it's `moving`. */
const MOVES = ["left", "top", "width", "height"];

/**
 * Places a design's indicator (ADR 0048). Measures the part of the item the state is on in its
 * slot frame, and sets the box as `INDICATOR_PROPERTIES` on the root with `data-uiux-indicator`, which
 * the generated CSS draws the layer from. It's `placed` at first, so the layer appears where it
 * belongs, and `moving` once the state moves to another item, until the move ends. With no item
 * the state is on, the root has neither, and each item draws itself.
 */
export function useIndicator(
  root: RefObject<HTMLElement | null>,
  selectors: IndicatorSelectors | undefined,
) {
  const shown = useRef<HTMLElement | null>(null);
  const observer = useRef<ResizeObserver | null>(null);

  const frameOf = (element: HTMLElement) =>
    selectors?.slot ? element.querySelector<HTMLElement>(`:scope > ${selectors.slot}`) : element;

  /** Back to `placed` once the layer's moves have ended. */
  const settle = (element: HTMLElement, frame: HTMLElement) => {
    if (element.getAttribute("data-uiux-indicator") !== "moving") return;
    const moving = frame
      .getAnimations({ subtree: true })
      .some(
        (animation) =>
          animation instanceof CSSTransition &&
          animation.playState === "running" &&
          MOVES.includes(animation.transitionProperty),
      );
    if (!moving) element.setAttribute("data-uiux-indicator", "placed");
  };

  /**
   * Whether the layer's style moves it over time, which reduced motion turns off. Read from the
   * declared transition: a transition the browser starts may not be listed until the next frame.
   */
  const slides = (frame: HTMLElement) => {
    const style = getComputedStyle(frame, "::before");
    const properties = style.transitionProperty.split(",").map((value) => value.trim());
    const durations = style.transitionDuration.split(",").map(Number.parseFloat);
    return properties.some(
      (property, index) =>
        (property === "all" || MOVES.includes(property)) &&
        (durations[index % durations.length] ?? 0) > 0,
    );
  };

  const place = (moved: boolean) => {
    const element = root.current;
    const frame = element && frameOf(element);
    if (!element || !frame || !selectors) return;
    let target: HTMLElement | null = null;
    for (const { selector, part } of selectors.items) {
      const item = frame.querySelector<HTMLElement>(`:scope > ${selector}`);
      if (!item) continue;
      target = part ? item.querySelector<HTMLElement>(`:scope > ${part}`) : item;
      break;
    }
    const previous = shown.current;
    shown.current = target;
    if (!target) {
      element.removeAttribute("data-uiux-indicator");
      for (const property of Object.values(INDICATOR_PROPERTIES)) {
        element.style.removeProperty(property);
      }
      return;
    }
    // The layer moves only if it's `moving` in a style the browser computed before the new box.
    const placed = element.hasAttribute("data-uiux-indicator");
    if (placed && moved && previous !== null && previous !== target) {
      element.setAttribute("data-uiux-indicator", "moving");
      if (!slides(frame)) element.setAttribute("data-uiux-indicator", "placed");
    }
    // A scaled ancestor scales the boxes the browser reports, but not the frame's own CSS pixels.
    const bounds = frame.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    const style = getComputedStyle(frame);
    const scaleX = bounds.width / (Number.parseFloat(style.width) || bounds.width || 1);
    const scaleY = bounds.height / (Number.parseFloat(style.height) || bounds.height || 1);
    const set = (property: string, value: number) =>
      element.style.setProperty(property, `${value}px`);
    set(INDICATOR_PROPERTIES.x, (box.left - bounds.left) / scaleX - frame.clientLeft);
    set(INDICATOR_PROPERTIES.y, (box.top - bounds.top) / scaleY - frame.clientTop);
    set(INDICATOR_PROPERTIES.width, box.width / scaleX);
    set(INDICATOR_PROPERTIES.height, box.height / scaleY);
    if (!placed) element.setAttribute("data-uiux-indicator", "placed");
  };

  // Every render may move the state or change the items, and measuring is two boxes.
  useIsomorphicLayoutEffect(() => {
    place(true);
    const frame = root.current && frameOf(root.current);
    if (frame && observer.current) {
      observer.current.observe(frame);
      for (const child of frame.children) observer.current.observe(child);
    }
  });

  useIsomorphicLayoutEffect(() => {
    const element = root.current;
    const frame = element && frameOf(element);
    if (!element || !frame || typeof ResizeObserver === "undefined") return;
    observer.current = new ResizeObserver(() => place(false));
    observer.current.observe(frame);
    for (const child of frame.children) observer.current.observe(child);
    const ended = (event: TransitionEvent) => {
      if (event.pseudoElement === "::before" && event.target === frame) settle(element, frame);
    };
    frame.addEventListener("transitionend", ended);
    frame.addEventListener("transitioncancel", ended);
    return () => {
      observer.current?.disconnect();
      observer.current = null;
      frame.removeEventListener("transitionend", ended);
      frame.removeEventListener("transitioncancel", ended);
    };
  }, []);
}
