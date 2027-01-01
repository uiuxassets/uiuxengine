import { toolbarContract, toolbarDesign } from "@uiuxengine/components";
import type { InferProps } from "@uiuxengine/core";
import {
  type Collection,
  type CollectionItem,
  moveActive,
  TOOLBAR_POLICY,
  tabStop,
  toolbarKeyAction,
} from "@uiuxengine/core/behavior";
import {
  Children,
  type ComponentPropsWithRef,
  type FocusEvent,
  isValidElement,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { Button } from "./button.tsx";
import { isDev } from "./dev.ts";
import { Field } from "./field.tsx";
import { Menu } from "./menu.tsx";
import { renderParts } from "./parts.tsx";
import { Select } from "./select.tsx";
import { Tooltip } from "./tooltip.tsx";
import { useComponent } from "./use-component.ts";

const useIsomorphicLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;
const { navigation } = TOOLBAR_POLICY;

type ContractProps = InferProps<typeof toolbarContract>;

export interface ToolbarProps
  extends Omit<ContractProps, "items">,
    Omit<ComponentPropsWithRef<"div">, keyof ContractProps | "children"> {
  "aria-labelledby"?: string;
  /**
   * The controls: `Button`, `Select` and `Menu` elements, `Tooltip`s around a `Button` and `Field`s
   * around a `Select`.
   */
  children?: ReactNode;
  /** The controls, as a renderer gives them. `children` take precedence. */
  items?: ReactNode;
}

const FOCUSABLE = "button, input, select, textarea, a[href], [tabindex]";

/**
 * Whether a child is one a toolbar takes: a Button, a Select, a Menu, a Tooltip around a Button, or
 * a Field around a Select.
 */
function isItem(node: ReactNode): boolean {
  if (!isValidElement(node)) return false;
  if (node.type === Button || node.type === Select || node.type === Menu) return true;
  if (node.type === Tooltip) {
    const { children, trigger } = node.props as { children?: ReactNode; trigger?: ReactNode };
    const control = children ?? trigger;
    return isValidElement(control) && control.type === Button;
  }
  if (node.type !== Field) return false;
  const props = node.props as { children?: ReactNode; control?: ReactNode };
  const control = Children.toArray(props.children ?? props.control)[0];
  return isValidElement(control) && control.type === Select;
}

/** Each item's focusable element: the first one inside it, outside any popover. */
function focusables(container: Element | null): HTMLElement[] {
  if (!container) return [];
  return [...container.children].flatMap((item) => {
    const candidates = [
      ...(item.matches(FOCUSABLE) ? [item] : []),
      ...item.querySelectorAll(FOCUSABLE),
    ];
    const found = candidates.find(
      (element): element is HTMLElement =>
        element instanceof HTMLElement &&
        element.closest("[popover]") === null &&
        element.getAttribute("aria-hidden") !== "true",
    );
    return found ? [found] : [];
  });
}

/** The items as a collection, keyed by position. A disabled control can't take focus. */
function collectionOf(elements: readonly HTMLElement[]): Collection {
  const items = new Map<string, CollectionItem>();
  const keys = elements.map((element, index) => {
    const key = String(index);
    const disabled = element.matches(":disabled");
    items.set(key, { key, index, component: "", text: "", disabled, props: {} });
    return key;
  });
  return { keys, items };
}

/**
 * A row of controls that is one tab stop (ADR 0048). ArrowLeft and ArrowRight move between the
 * items, following the reading direction, and Home and End go to the ends; every other key belongs
 * to the focused item. The tab stop stays on the item focused last.
 */
export function Toolbar({
  accessibleLabel,
  "aria-labelledby": labelledBy,
  children,
  items: itemNodes,
  className,
  ref,
  onKeyDown,
  onFocus,
  onBlur,
  ...rest
}: ToolbarProps) {
  const content = children ?? itemNodes;
  const element = useRef<HTMLDivElement | null>(null);
  const last = useRef<{ element: HTMLElement; index: number } | null>(null);
  // A removed element loses focus without a blur to another element, so focus counts as inside
  // until it reaches an element outside.
  const within = useRef(false);

  const items = () =>
    focusables(element.current?.querySelector(':scope > [data-uiux-part="items"]') ?? null);

  // The tab stop is placed after every render and every change to the items, as an item's own
  // state can disable or remove its control.
  useIsomorphicLayoutEffect(() => {
    const container = element.current?.querySelector(':scope > [data-uiux-part="items"]');
    if (!container) return;
    const place = () => {
      const elements = focusables(container);
      const collection = collectionOf(elements);
      const previous = last.current;
      let index = previous ? elements.indexOf(previous.element) : -1;
      if (previous && index === -1) {
        // The item now at the removed one's place, else the one before it, as `repairActive` does.
        const enabled = (at: number) => elements[at]?.matches(":disabled") === false;
        const after = elements.findIndex((_, at) => at >= previous.index && enabled(at));
        const before = elements.findLastIndex((_, at) => at < previous.index && enabled(at));
        index = after === -1 ? before : after;
        const replacement = elements[index];
        last.current = replacement ? { element: replacement, index } : null;
        if (within.current && document.activeElement === document.body) replacement?.focus();
      } else if (previous) {
        last.current = { element: previous.element, index };
      }
      const stop = tabStop(
        collection,
        { lastFocused: index === -1 ? null : String(index) },
        TOOLBAR_POLICY.focus,
        navigation,
      );
      elements.forEach((control, position) => {
        control.tabIndex = String(position) === stop ? 0 : -1;
      });
    };
    place();
    const observer = new MutationObserver(place);
    observer.observe(container, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled"],
    });
    return () => observer.disconnect();
  });

  const unread = Children.toArray(content).filter((node) => !isItem(node)).length;
  useEffect(() => {
    if (!isDev || unread === 0) return;
    console.error(
      `[uiuxengine] <Toolbar> ${unread} children aren't a <Button>, a <Select>, a <Menu>, a <Tooltip> around a <Button> or a <Field> around a <Select>.`,
    );
  }, [unread]);
  const unnamed = accessibleLabel === undefined && labelledBy === undefined;
  useEffect(() => {
    if (!isDev || !unnamed) return;
    console.error(
      "[uiuxengine] <Toolbar> has no accessible name. Set accessibleLabel or aria-labelledby.",
    );
  }, [unnamed]);

  const blur = (event: FocusEvent<HTMLDivElement>) => {
    onBlur?.(event);
    const next = event.relatedTarget;
    if (next instanceof Node && !element.current?.contains(next)) within.current = false;
  };
  const focus = (event: FocusEvent<HTMLDivElement>) => {
    onFocus?.(event);
    within.current = true;
    const elements = items();
    const index = elements.findIndex(
      (control) => control === event.target || control.contains(event.target),
    );
    const control = elements[index];
    if (!control) return;
    last.current = { element: control, index };
    for (const other of elements) other.tabIndex = other === control ? 0 : -1;
  };

  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    // A key an item handled is the item's (ADR 0048).
    if (event.defaultPrevented || element.current === null) return;
    const elements = items();
    const index = elements.findIndex((control) => control.contains(event.target as Node));
    if (index === -1) return;
    const direction = getComputedStyle(element.current).direction === "rtl" ? "rtl" : "ltr";
    const action = toolbarKeyAction({ orientation: "horizontal", direction }, event);
    if (action.type === "none") return;
    event.preventDefault();
    const next = moveActive(collectionOf(elements), String(index), action.move, navigation);
    if (next !== null) elements[Number(next)]?.focus();
  };

  const { props, rootProps } = useComponent(
    toolbarContract,
    toolbarDesign,
    { accessibleLabel, items: Children.toArray(content) },
    className,
  );

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the role is toolbar, from the contract
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role is toolbar, from the contract
    <div
      {...rest}
      {...rootProps}
      ref={(div: HTMLDivElement | null) => {
        element.current = div;
        if (typeof ref === "function") ref(div);
        else if (ref) (ref as { current: HTMLDivElement | null }).current = div;
      }}
      aria-labelledby={labelledBy}
      onFocus={focus}
      onBlur={blur}
      onKeyDown={keyDown}
    >
      {renderParts(
        toolbarDesign,
        { props: props as Record<string, unknown> },
        {
          text: () => null,
          icon: () => null,
          itemKey: (item) =>
            isValidElement(item) && item.key !== null ? String(item.key) : undefined,
        },
      )}
    </div>
  );
}
