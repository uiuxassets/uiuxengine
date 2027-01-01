import {
  documentTabContract,
  documentTabDesign,
  documentTabListContract,
  documentTabListDesign,
} from "@uiuxengine/components";
import { type InferProps, partAriaAttributes, rootRelationAttributes } from "@uiuxengine/core";
import {
  type ComponentPropsWithRef,
  createContext,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
} from "react";
import type { ItemTypes } from "./behavior/collection.ts";
import { type IconSource, toIconRef, useIconRenderer } from "./icons.tsx";
import { renderParts } from "./parts.tsx";
import { setRefs, TabListContext, useTabList } from "./tabs.tsx";
import { useComponent } from "./use-component.ts";

/** What a document tab list does for each of its tabs, besides what any tab list does. */
interface DocumentTabActions {
  close: (value: string) => void;
  keep: (value: string) => void;
}

const DocumentTabActionsContext = createContext<DocumentTabActions | null>(null);

type ListContractProps = InferProps<typeof documentTabListContract>;

export interface DocumentTabListProps
  extends Omit<ListContractProps, "tabs" | "action">,
    Omit<
      ComponentPropsWithRef<"div">,
      keyof ListContractProps | "children" | "defaultValue" | "onChange"
    > {
  /** The shown document's value, for a list with no Tabs root. */
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (payload: { value: string | null }) => void;
  /** A person closes a document. Remove its tab to accept; the list then shows the next one. */
  onTabClose?: (payload: { value: string }) => void;
  /** A person keeps a preview tab. Turn its `preview` off to accept. */
  onTabKeep?: (payload: { value: string }) => void;
  "aria-labelledby"?: string;
  /** The tabs, as `<DocumentTab>` elements. */
  children?: ReactNode;
  /** The tabs, as a renderer gives them. `children` take precedence. */
  tabs?: ReactNode;
  /** What opens another document, after the last tab: an icon `<Button>`, `<Menu>` or `<Popover>`. */
  action?: ReactNode;
}

/**
 * The open documents (ADR 0067). It has a tab list's keys and panels, and scrolls sideways when
 * its tabs don't fit. Delete or Backspace closes the tab in focus, and Enter keeps a preview.
 */
export function DocumentTabList({
  accessibleLabel,
  value,
  defaultValue,
  onValueChange,
  onTabClose,
  onTabKeep,
  "aria-labelledby": labelledBy,
  children,
  tabs,
  action,
  className,
  onKeyDown,
  ...rest
}: DocumentTabListProps) {
  const element = useRef<HTMLDivElement | null>(null);
  const {
    items,
    selected,
    binding,
    onKeyDown: keyDown,
  } = useTabList({
    component: "DocumentTabList",
    item: "DocumentTab",
    element,
    children: children ?? tabs,
    types: tabTypes,
    named: accessibleLabel !== undefined || labelledBy !== undefined,
    value,
    defaultValue,
    onValueChange,
    onKeyDown,
  });

  // The shown tab is scrolled into the strip, and nothing else on the page moves.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a tab added or removed moves the shown one
  useEffect(() => {
    const strip = element.current;
    const tab = strip?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (!strip || !tab) return;
    const bounds = strip.getBoundingClientRect();
    const box = tab.getBoundingClientRect();
    if (box.left < bounds.left) strip.scrollLeft -= bounds.left - box.left;
    else if (box.right > bounds.right) strip.scrollLeft += box.right - bounds.right;
  }, [selected, items.collection]);

  // A mouse wheel turns one way only, and the strip has no scrollbar. React's own wheel listener
  // is passive, so it can't keep the page from scrolling too.
  useEffect(() => {
    const strip = element.current;
    if (!strip) return;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.deltaX !== 0 || strip.scrollWidth <= strip.clientWidth) return;
      const before = strip.scrollLeft;
      const sign = getComputedStyle(strip).direction === "rtl" ? -1 : 1;
      strip.scrollLeft += event.deltaY * sign;
      if (strip.scrollLeft !== before) event.preventDefault();
    };
    strip.addEventListener("wheel", onWheel, { passive: false });
    return () => strip.removeEventListener("wheel", onWheel);
  }, []);

  const { props, rootProps } = useComponent(
    documentTabListContract,
    documentTabListDesign,
    { accessibleLabel, tabs: items.children.map(({ node }) => node), action },
    className,
    { value: selected },
  );
  const actions: DocumentTabActions = {
    close: (key) => onTabClose?.({ value: key }),
    keep: (key) => onTabKeep?.({ value: key }),
  };

  return (
    <div {...rest} {...rootProps}>
      <DocumentTabActionsContext.Provider value={actions}>
        <TabListContext.Provider value={binding}>
          {renderParts(
            documentTabListDesign,
            { props: props as Record<string, unknown> },
            {
              text: () => null,
              icon: () => null,
              itemKey: (_, index) => items.children[index]?.key,
            },
            {
              list: {
                props: {
                  ...partAriaAttributes(documentTabListContract, "list", {
                    props: props as Record<string, unknown>,
                    id: () => "",
                  }),
                  ref: element,
                  "aria-labelledby": labelledBy,
                  onKeyDown: keyDown,
                },
              },
            },
          )}
        </TabListContext.Provider>
      </DocumentTabActionsContext.Provider>
    </div>
  );
}

type TabContractProps = InferProps<typeof documentTabContract>;

export interface DocumentTabProps
  extends Omit<TabContractProps, "icon">,
    Omit<ComponentPropsWithRef<"div">, keyof TabContractProps | "children"> {
  icon?: IconSource;
}

/**
 * One open document. It must be a direct child of a `DocumentTabList`, which decides whether it's
 * shown. Its close button is for the pointer: a control inside a tab isn't one to a screen
 * reader, so Delete closes the tab from the keyboard, which `aria-keyshortcuts` says.
 */
export function DocumentTab({
  value,
  label,
  preview,
  icon,
  className,
  ref,
  ...rest
}: DocumentTabProps) {
  const binding = useContext(TabListContext)?.(value);
  const actions = useContext(DocumentTabActionsContext);
  const own = useRef<HTMLDivElement | null>(null);
  const renderIcon = useIconRenderer();
  const { props, rootProps } = useComponent(
    documentTabContract,
    documentTabDesign,
    { value, label, preview, icon: icon === undefined ? undefined : toIconRef(icon) },
    className,
    { selected: binding?.selected === true },
  );
  const controls = binding?.controls;
  const isClose = (event: MouseEvent) =>
    event.target instanceof Element && event.target.closest('[data-uiux-part="close"]') !== null;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the role is tab, from the contract
    <div
      {...rest}
      {...rootProps}
      {...rootRelationAttributes(documentTabContract, {
        id: () => "",
        host: controls === undefined ? {} : { controls },
      })}
      ref={(div: HTMLDivElement | null) => {
        setRefs(div, own, ref);
        binding?.ref(div);
      }}
      id={binding?.id ?? rest.id}
      tabIndex={binding?.tabIndex}
      aria-keyshortcuts="Delete"
      onMouseDown={(event) => {
        rest.onMouseDown?.(event);
        // A press on the close button doesn't move focus to a tab that is about to go, and a
        // middle press doesn't start the browser's own scrolling.
        if (isClose(event) || event.button === 1) event.preventDefault();
      }}
      onClick={(event) => {
        rest.onClick?.(event);
        if (event.defaultPrevented) return;
        if (isClose(event)) actions?.close(value);
        else binding?.onClick();
      }}
      onAuxClick={(event) => {
        rest.onAuxClick?.(event);
        if (event.defaultPrevented || event.button !== 1) return;
        event.preventDefault();
        actions?.close(value);
      }}
      onDoubleClick={(event) => {
        rest.onDoubleClick?.(event);
        if (!event.defaultPrevented && preview && !isClose(event)) actions?.keep(value);
      }}
      onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
        rest.onKeyDown?.(event);
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
        // A Mac's delete key is Backspace.
        if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          actions?.close(value);
        } else if (event.key === "Enter" && preview) {
          event.preventDefault();
          actions?.keep(value);
        }
      }}
      onFocus={(event) => {
        rest.onFocus?.(event);
        binding?.onFocus();
      }}
      onBlur={(event) => {
        rest.onBlur?.(event);
        binding?.onBlur();
      }}
    >
      {renderParts(
        documentTabDesign,
        { props },
        {
          text: () => props.label,
          icon: (node) => renderIcon("slot" in node.source ? icon : node.source.icon),
        },
        { close: { props: { "aria-hidden": true } } },
      )}
    </div>
  );
}

const tabTypes: ItemTypes = new Map([[DocumentTab, documentTabContract]]);
