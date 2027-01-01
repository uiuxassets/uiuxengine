import {
  tabContract,
  tabDesign,
  tabListContract,
  tabListDesign,
  tabPanelContract,
  tabPanelDesign,
} from "@uiuxengine/components";
import { type InferProps, indicatorSelectors, rootRelationAttributes } from "@uiuxengine/core";
import {
  type Collection,
  isReachable,
  moveActive,
  repairActive,
  TABS_POLICY,
  tabStop,
  tabsKeyAction,
} from "@uiuxengine/core/behavior";
import {
  type ComponentPropsWithRef,
  createContext,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { type ItemTypes, useItems } from "./behavior/collection.ts";
import { type Controllable, useControllableState } from "./behavior/controllable.ts";
import { useIndicator } from "./behavior/indicator.ts";
import { isDev } from "./dev.ts";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

const useIsomorphicLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;
const { navigation } = TABS_POLICY;

const indicator = indicatorSelectors(tabListContract, tabListDesign, [
  { contract: tabContract, design: tabDesign },
]);

export function setRefs<T>(element: T | null, own: { current: T | null }, ref: Ref<T> | undefined) {
  own.current = element;
  if (typeof ref === "function") ref(element);
  else if (ref) (ref as { current: T | null }).current = element;
}

/** What a Tabs root shares with its tab list and panels. */
interface TabsContextValue {
  value: Controllable<string | null>;
  /** The ids of a value's tab and panel, stable while the root is mounted. */
  ids: (value: string) => { tab: string; panel: string };
  /** Whether a tab list is rendered, so panels act as panels. */
  hasList: boolean;
  /** Marks a tab list rendered during render, so panels after it are hidden on the server too. */
  listRendered: { current: boolean };
  setListMounted: (mounted: boolean) => void;
  /** The ids of the mounted panels by value, and the values of the tabs, so each relates only to one that exists. */
  panels: ReadonlyMap<string, string>;
  tabs: ReadonlySet<string>;
  setPanel: (value: string, id: string | undefined) => void;
  setTabs: (values: ReadonlySet<string>) => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);

export interface TabsProps {
  /** The selected tab's value. Passing it makes the tabs controlled. */
  value?: string | null;
  /** The value uncontrolled tabs start with. Without one, no panel shows until a tab is chosen. */
  defaultValue?: string | null;
  /** Called when a person selects a tab, or the selected tab is removed or disabled. */
  onValueChange?: (payload: { value: string | null }) => void;
  /** A `TabList` and its `TabPanel`s, anywhere inside. */
  children?: ReactNode;
}

function withPanel(
  panels: ReadonlyMap<string, string>,
  value: string,
  id: string | undefined,
): ReadonlyMap<string, string> {
  if (panels.get(value) === id) return panels;
  const next = new Map(panels);
  if (id === undefined) next.delete(value);
  else next.set(value, id);
  return next;
}

/**
 * Holds the selected tab and relates each tab to its panel (ADR 0048). It draws nothing, so its
 * tab list and panels can be placed anywhere inside it. A panel acts as one only while the root
 * has a tab list; without one, every panel shows as plain content.
 */
export function Tabs({ value: controlledValue, defaultValue, onValueChange, children }: TabsProps) {
  const value = useControllableState<string | null>({
    name: "Tabs value",
    controlled: controlledValue,
    defaultValue,
    fallback: null,
    onChange: (next) => onValueChange?.({ value: next }),
  });
  const base = useId();
  const numbers = useRef(new Map<string, number>());
  const ids = useCallback(
    (key: string) => {
      let number = numbers.current.get(key);
      if (number === undefined) {
        number = numbers.current.size;
        numbers.current.set(key, number);
      }
      return { tab: `${base}tab-${number}`, panel: `${base}panel-${number}` };
    },
    [base],
  );
  const listRendered = useRef(false);
  const [listMounted, setListMounted] = useState(false);
  const [panels, setPanels] = useState<ReadonlyMap<string, string>>(new Map());
  const [tabs, setTabs] = useState<ReadonlySet<string>>(new Set());
  const setPanel = useCallback(
    (key: string, id: string | undefined) => setPanels((current) => withPanel(current, key, id)),
    [],
  );
  const context: TabsContextValue = {
    value,
    ids,
    hasList: listMounted || listRendered.current,
    listRendered,
    setListMounted,
    panels,
    tabs,
    setPanel,
    setTabs,
  };
  return <TabsContext.Provider value={context}>{children}</TabsContext.Provider>;
}

/** What a tab list gives each of its tabs. */
export interface TabBinding {
  selected: boolean;
  id: string | undefined;
  controls: string | undefined;
  tabIndex: number;
  ref: (element: HTMLElement | null) => void;
  onClick: () => void;
  onFocus: () => void;
  onBlur: () => void;
}

export const TabListContext = createContext<((key: string) => TabBinding) | null>(null);

/** What a list of tabs needs from its component, whatever its tabs look like. */
interface TabListOptions {
  /** The component and its items, for messages. */
  component: string;
  item: string;
  element: { current: HTMLDivElement | null };
  children: ReactNode;
  types: ItemTypes;
  named: boolean;
  value: string | null | undefined;
  defaultValue: string | null | undefined;
  onValueChange: ((payload: { value: string | null }) => void) | undefined;
  onKeyDown: ((event: KeyboardEvent<HTMLDivElement>) => void) | undefined;
}

/**
 * The value, the focus and the keys of a list of tabs: one tab stop, arrow keys that show the tab
 * they land on, and a removed tab that hands both to the next one (ADR 0048). Tab List and
 * Document Tab List share it (ADR 0067).
 */
export function useTabList({
  component,
  item,
  element,
  children,
  types,
  named,
  value: controlledValue,
  defaultValue,
  onValueChange,
  onKeyDown,
}: TabListOptions) {
  const root = useContext(TabsContext);
  if (root) root.listRendered.current = true;
  const own = useControllableState<string | null>({
    name: `${component} value`,
    controlled: controlledValue,
    defaultValue,
    fallback: null,
    onChange: (next) => onValueChange?.({ value: next }),
  });
  const value = root?.value ?? own;
  const items = useItems(children, types);
  const { collection } = items;
  const tabElements = useRef(new Map<string, HTMLElement>());
  const focused = useRef<string | null>(null);

  const setListMounted = root?.setListMounted;
  const listRendered = root?.listRendered;
  useIsomorphicLayoutEffect(() => {
    setListMounted?.(true);
    return () => {
      if (listRendered) listRendered.current = false;
      setListMounted?.(false);
    };
  }, [setListMounted, listRendered]);
  const setTabs = root?.setTabs;
  useIsomorphicLayoutEffect(() => {
    setTabs?.(new Set(collection.keys));
  }, [setTabs, collection]);

  // A selected tab that is removed or disabled hands the selection to the next one, as an active
  // option does. A value the host sets is the host's, so it isn't repaired.
  const previous = useRef<Collection>(collection);
  const { value: selected, request } = value;
  useIsomorphicLayoutEffect(() => {
    const before = previous.current;
    previous.current = collection;
    if (
      before !== collection &&
      isReachable(before, selected, navigation) &&
      !isReachable(collection, selected, navigation)
    ) {
      const next = repairActive(collection, selected, before, navigation);
      if (next !== null) request(next);
    }
    // A removed element loses focus without a blur event, so the key it had is still here.
    const lost = focused.current;
    if (lost !== null && !isReachable(collection, lost, navigation)) {
      focused.current = null;
      const next = repairActive(collection, lost, before, navigation);
      if (next !== null) tabElements.current.get(next)?.focus();
    }
  }, [collection, selected, request]);

  const stale = selected !== null && !collection.items.has(selected) ? selected : null;
  const problems = [
    ...items.issues.map((issue) => `tabs ${issue.path}: ${issue.message}`),
    ...(items.unread > 0 ? [`${items.unread} children aren't <${item}> elements.`] : []),
    ...(stale === null ? [] : [`The value "${stale}" isn't the value of any tab.`]),
  ].join("\n");
  useEffect(() => {
    if (isDev && problems) console.error(`[uiuxengine] <${component}> ${problems}`);
  }, [component, problems]);
  useEffect(() => {
    if (!isDev || named) return;
    console.error(
      `[uiuxengine] <${component}> has no accessible name. Set accessibleLabel or aria-labelledby.`,
    );
  }, [component, named]);

  const stop = tabStop(collection, { selected }, TABS_POLICY.focus, navigation);
  const select = (key: string) => {
    if (isReachable(collection, key, navigation)) request(key);
  };
  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || element.current === null) return;
    const direction = getComputedStyle(element.current).direction === "rtl" ? "rtl" : "ltr";
    const action = tabsKeyAction(
      { orientation: "horizontal", direction, activation: "automatic" },
      event,
    );
    if (action.type === "none") return;
    event.preventDefault();
    const from = focused.current ?? stop;
    if (action.type === "select") {
      if (from !== null) select(from);
      return;
    }
    const next = moveActive(collection, from, action.move, navigation);
    if (next === null) return;
    tabElements.current.get(next)?.focus();
    select(next);
  };

  const binding = (key: string): TabBinding => {
    const ids = root?.ids(key);
    return {
      selected: key === selected,
      id: ids?.tab,
      controls: root?.panels.get(key),
      tabIndex: key === stop ? 0 : -1,
      ref: (tab) => {
        if (tab) tabElements.current.set(key, tab);
        else tabElements.current.delete(key);
      },
      onClick: () => select(key),
      onFocus: () => {
        focused.current = key;
      },
      onBlur: () => {
        if (focused.current === key) focused.current = null;
      },
    };
  };

  return { items, selected, binding, onKeyDown: keyDown };
}

type TabListContractProps = InferProps<typeof tabListContract>;

export interface TabListProps
  extends Omit<TabListContractProps, "tabs">,
    Omit<
      ComponentPropsWithRef<"div">,
      keyof TabListContractProps | "children" | "defaultValue" | "onChange"
    > {
  /** The selected tab's value, when the tab list has no Tabs root. */
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (payload: { value: string | null }) => void;
  "aria-labelledby"?: string;
  /** The tabs, as `<Tab>` elements. */
  children?: ReactNode;
  /** The tabs, as a renderer gives them. `children` take precedence. */
  tabs?: ReactNode;
}

const tabTypes: ItemTypes = new Map([[Tab, tabContract]]);

/**
 * The tabs, one tab stop on the selected tab. The arrow keys move along them and select the tab
 * they land on, and Home and End go to the ends (ADR 0048). Inside a `Tabs` root it shows and
 * hides the root's panels; on its own it holds its value itself.
 */
export function TabList({
  accessibleLabel,
  value: controlledValue,
  defaultValue,
  onValueChange,
  "aria-labelledby": labelledBy,
  children,
  tabs: tabNodes,
  className,
  ref,
  onKeyDown,
  ...rest
}: TabListProps) {
  const element = useRef<HTMLDivElement | null>(null);
  useIndicator(element, indicator);
  const {
    items,
    selected,
    binding,
    onKeyDown: keyDown,
  } = useTabList({
    component: "TabList",
    item: "Tab",
    element,
    children: children ?? tabNodes,
    types: tabTypes,
    named: accessibleLabel !== undefined || labelledBy !== undefined,
    value: controlledValue,
    defaultValue,
    onValueChange,
    onKeyDown,
  });

  const { props, rootProps } = useComponent(
    tabListContract,
    tabListDesign,
    { accessibleLabel, tabs: items.children.map(({ node }) => node) },
    className,
    { value: selected },
  );

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the role is tablist, from the contract
    // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role is tablist, from the contract
    <div
      {...rest}
      {...rootProps}
      ref={(div: HTMLDivElement | null) => setRefs(div, element, ref)}
      aria-labelledby={labelledBy}
      onKeyDown={keyDown}
    >
      <TabListContext.Provider value={binding}>
        {renderParts(
          tabListDesign,
          { props: props as Record<string, unknown> },
          {
            text: () => null,
            icon: () => null,
            itemKey: (_, index) => items.children[index]?.key,
          },
        )}
      </TabListContext.Provider>
    </div>
  );
}

type TabContractProps = InferProps<typeof tabContract>;

export interface TabProps
  extends TabContractProps,
    Omit<ComponentPropsWithRef<"button">, keyof TabContractProps | "children" | "type"> {}

/**
 * One tab. It must be a direct child of a `TabList`, which decides whether it's selected and
 * holds its tab stop; neither is a prop.
 */
export function Tab({ value, label, disabled, className, ref, ...rest }: TabProps) {
  const binding = useContext(TabListContext)?.(value);
  const own = useRef<HTMLButtonElement | null>(null);
  const { props, rootProps } = useComponent(
    tabContract,
    tabDesign,
    { value, label, disabled },
    className,
    { selected: binding?.selected === true },
  );
  const controls = binding?.controls;
  return (
    <button
      {...rest}
      {...rootProps}
      {...rootRelationAttributes(tabContract, {
        id: () => "",
        host: controls === undefined ? {} : { controls },
      })}
      ref={(button: HTMLButtonElement | null) => {
        setRefs(button, own, ref);
        binding?.ref(button);
      }}
      type="button"
      id={binding?.id ?? rest.id}
      tabIndex={binding?.tabIndex}
      disabled={disabled === true}
      onClick={(event) => {
        rest.onClick?.(event);
        binding?.onClick();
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
      {renderParts(tabDesign, { props }, { text: () => props.label, icon: () => null })}
    </button>
  );
}

type TabPanelContractProps = InferProps<typeof tabPanelContract>;

export interface TabPanelProps
  extends Omit<TabPanelContractProps, "content">,
    Omit<ComponentPropsWithRef<"div">, keyof TabPanelContractProps | "children"> {
  /** What the panel holds. */
  children?: ReactNode;
  /** What the panel holds, as a renderer gives it. `children` take precedence. */
  content?: ReactNode;
}

/**
 * What one tab shows, inside a `Tabs` root. It stays mounted while hidden, so it keeps its state.
 * Without a tab list in its root, it's shown as plain content, with no role. It's a tab stop, so a
 * panel without focusable content can be reached; a panel whose content is focusable can pass
 * `tabIndex={-1}`.
 */
export function TabPanel({
  value,
  children,
  content,
  className,
  id: ownId,
  tabIndex,
  ...rest
}: TabPanelProps) {
  const root = useContext(TabsContext);
  const id = ownId ?? root?.ids(value).panel;
  const setPanel = root?.setPanel;
  useIsomorphicLayoutEffect(() => {
    setPanel?.(value, id);
    return () => setPanel?.(value, undefined);
  }, [setPanel, value, id]);
  useEffect(() => {
    if (isDev && root === null) {
      console.error("[uiuxengine] <TabPanel> needs a <Tabs> root around it and its <TabList>.");
    }
  }, [root]);

  const { props, rootProps } = useComponent(
    tabPanelContract,
    tabPanelDesign,
    { value, content: children ?? content },
    className,
  );
  const body = renderParts(
    tabPanelDesign,
    { props: props as Record<string, unknown> },
    { text: () => null, icon: () => null },
  );
  if (!root?.hasList) {
    const { role: _role, ...plain } = rootProps;
    return (
      <div {...rest} {...plain} id={ownId} tabIndex={tabIndex}>
        {body}
      </div>
    );
  }
  const labelledBy = root.tabs.has(value) ? root.ids(value).tab : undefined;
  return (
    <div
      {...rest}
      {...rootProps}
      {...rootRelationAttributes(tabPanelContract, {
        id: () => "",
        host: labelledBy === undefined ? {} : { labelledBy },
      })}
      id={id}
      tabIndex={tabIndex ?? 0}
      hidden={root.value.value !== value}
    >
      {body}
    </div>
  );
}
