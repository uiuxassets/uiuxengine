import {
  searchFieldContract,
  searchFieldDesign,
  searchItemContract,
  searchItemDesign,
  searchListContract,
  searchListDesign,
} from "@uiuxengine/components";
import { type InferProps, partAriaAttributes } from "@uiuxengine/core";
import { isReachable, type Move, moveActive, searchKeyAction } from "@uiuxengine/core/behavior";
import {
  type ComponentPropsWithRef,
  type CSSProperties,
  createContext,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { type ItemTypes, useItems } from "./behavior/collection.ts";
import { useControllableState } from "./behavior/controllable.ts";
import { useInDisabledFieldset } from "./behavior/fieldset.ts";
import { ItemOwnerProvider, useItemBinding, useItemIds } from "./behavior/items.tsx";
import { useTextValue } from "./behavior/text.ts";
import { isDev, mayHaveLabel } from "./dev.ts";
import { type IconSource, toIconRef, useIconRenderer } from "./icons.tsx";
import { renderParts } from "./parts.tsx";
import { setRefs } from "./tabs.tsx";
import { useComponent } from "./use-component.ts";

const useIsomorphicLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;

/** What the field needs of the list: its id, whether it has results, and the active one's id. */
interface ListState {
  id: string;
  filled: boolean;
  activeId: string | undefined;
}

/** What the field's keys do to the list. */
interface ListActions {
  move: (move: Move) => void;
  open: (event: KeyboardEvent) => void;
}

interface SearchContextValue {
  value: string;
  request: (value: string) => void;
  list: ListState | null;
  setList: (list: ListState | null) => void;
  actions: { current: ListActions | null };
}

const SearchContext = createContext<SearchContextValue | null>(null);

export interface SearchProps {
  /** The text. Passing it makes the search controlled. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (payload: { value: string }) => void;
  /** A `SearchField` and a `SearchList`, anywhere inside. */
  children?: ReactNode;
}

/**
 * Holds the text and connects a search field to its list (ADR 0070). It draws nothing, so the two
 * can stand in different places. The host decides what matches.
 */
export function Search({ value, defaultValue, onValueChange, children }: SearchProps) {
  const text = useControllableState<string>({
    name: "Search value",
    controlled: value,
    defaultValue,
    fallback: "",
    onChange: (next) => onValueChange?.({ value: next }),
  });
  const [list, setList] = useState<ListState | null>(null);
  const actions = useRef<ListActions | null>(null);
  const { value: current, request } = text;
  const context = useMemo<SearchContextValue>(
    () => ({ value: current, request, list, setList, actions }),
    [current, request, list],
  );
  return <SearchContext.Provider value={context}>{children}</SearchContext.Provider>;
}

type FieldContractProps = InferProps<typeof searchFieldContract>;

export interface SearchFieldProps
  extends FieldContractProps,
    Omit<
      ComponentPropsWithRef<"input">,
      | keyof FieldContractProps
      | "type"
      | "role"
      | "value"
      | "defaultValue"
      | "onChange"
      | "size"
      | "children"
    > {
  /** The text of a field on its own. In a `Search`, the root holds it. */
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (payload: { value: string }) => void;
  /** Goes on the root, which draws the field, as data attributes do. Others go on the `<input>`. */
  className?: string;
  style?: CSSProperties;
}

/**
 * A native search input. In a `Search` with a `SearchList` it is a combobox: focus stays in it
 * while arrow keys move the active result, Enter opens that one and Escape clears the text.
 */
export function SearchField({
  size,
  accessibleLabel,
  placeholder,
  clearLabel,
  disabled,
  value: ownValue,
  defaultValue,
  onValueChange,
  onKeyDown,
  className,
  style,
  ref,
  ...rest
}: SearchFieldProps) {
  const search = useContext(SearchContext);
  const renderIcon = useIconRenderer();
  const text = useTextValue<HTMLInputElement>({
    name: "SearchField value",
    value: search ? search.value : ownValue,
    defaultValue,
    onValueChange: (payload) => {
      search?.request(payload.value);
      onValueChange?.(payload);
    },
    onValueCommit: undefined,
  });
  const input = text.element;
  const inDisabledFieldset = useInDisabledFieldset(input, disabled === true);
  const filled = text.props.value !== "";
  const list = search?.list ?? null;

  const unnamed = accessibleLabel === undefined && rest["aria-labelledby"] === undefined;
  useEffect(() => {
    if (!isDev || !unnamed || mayHaveLabel(input.current)) return;
    console.error(
      "[uiuxengine] <SearchField> has no accessible name. Set accessibleLabel, aria-labelledby, or a <label> whose htmlFor is the field's id.",
    );
  }, [unnamed, input]);

  const { props, rootProps } = useComponent(
    searchFieldContract,
    searchFieldDesign,
    { size, accessibleLabel, placeholder, clearLabel, disabled: disabled || inDisabledFieldset },
    className,
    { value: text.props.value, filled },
  );

  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    // Keys that choose a candidate of an input method are the method's.
    if (event.defaultPrevented || event.nativeEvent.isComposing) return;
    const action = searchKeyAction({ filled }, event);
    if (action.type === "clear") {
      event.preventDefault();
      event.stopPropagation();
      text.clear();
      return;
    }
    const actions = search?.actions.current;
    if (!actions || action.type === "none") return;
    event.preventDefault();
    if (action.type === "move") actions.move(action.move);
    else actions.open(event);
  };
  // A press on the box around the text focuses the text.
  const onMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === input.current || disabled) return;
    event.preventDefault();
    input.current?.focus();
  };

  const data = Object.fromEntries(Object.entries(rest).filter(([key]) => key.startsWith("data-")));
  const attributes = Object.fromEntries(
    Object.entries(rest).filter(([key]) => !key.startsWith("data-")),
  );
  const aria = (part: string) =>
    partAriaAttributes(searchFieldContract, part, { props, id: () => "" });
  const combobox = list && {
    role: "combobox",
    "aria-autocomplete": "list",
    "aria-expanded": list.filled,
    "aria-controls": list.id,
    "aria-activedescendant": list.activeId,
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the press only moves focus to the input, which takes the keys
    <div {...rootProps} {...data} style={style} onMouseDown={onMouseDown}>
      {renderParts(
        searchFieldDesign,
        { props },
        {
          text: () => null,
          icon: (node) => renderIcon("icon" in node.source ? node.source.icon : undefined),
        },
        {
          input: {
            element: "input",
            props: {
              autoComplete: "off",
              spellCheck: false,
              ...attributes,
              ...aria("input"),
              ...combobox,
              ref: ((element: HTMLInputElement | null) =>
                setRefs(element, input, ref)) as Ref<HTMLInputElement>,
              type: "search",
              placeholder,
              disabled: disabled === true,
              ...text.props,
              onKeyDown: keyDown,
            },
          },
          clear: {
            element: "button",
            props: {
              ...aria("clear"),
              type: "button",
              // Escape does the same from the field, so Tab goes on to what follows it.
              tabIndex: -1,
              disabled: disabled === true,
              onClick: () => {
                text.clear();
                input.current?.focus();
              },
            },
          },
        },
      )}
    </div>
  );
}

type ListContractProps = InferProps<typeof searchListContract>;

export interface SearchListProps
  extends Omit<ListContractProps, "items">,
    Omit<ComponentPropsWithRef<"div">, keyof ListContractProps | "children"> {
  /** Called when a person chooses a result, unless it opens in a new tab. */
  onItemPress?: (payload: { value: string }) => void;
  /** The results, best first, as `<SearchItem>` elements. */
  children?: ReactNode;
  /** The results, as a renderer gives them. `children` take precedence. */
  items?: ReactNode;
}

const preventDefault = (event: { preventDefault: () => void }) => event.preventDefault();

/** Whether a click opens a link somewhere else than here. */
const opensElsewhere = (event: MouseEvent) =>
  event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

/**
 * The results of a search, a listbox whose active option follows the field's arrow keys and the
 * pointer (ADR 0070). The first is active until a person moves, and again after each change of
 * the text, so Enter opens the best one.
 */
export function SearchList({
  accessibleLabel,
  emptyText,
  onItemPress,
  children,
  items: itemNodes,
  className,
  ...rest
}: SearchListProps) {
  const search = useContext(SearchContext);
  const items = useItems(children ?? itemNodes, itemTypes);
  const { collection } = items;
  const ids = useItemIds();
  const listId = `${useId()}list`;
  const text = search?.value ?? "";

  // Where a person moved, which counts for the text they moved in.
  const [moved, setMoved] = useState<{ key: string; text: string } | null>(null);
  const active =
    moved && moved.text === text && isReachable(collection, moved.key)
      ? moved.key
      : search
        ? moveActive(collection, null, "first")
        : null;
  const activeId = active === null ? undefined : ids(active);
  const filled = collection.keys.length > 0;

  const show = (key: string) =>
    document.getElementById(ids(key))?.scrollIntoView({ block: "nearest" });
  const setList = search?.setList;
  const actions = search?.actions;
  useIsomorphicLayoutEffect(() => {
    setList?.({ id: listId, filled, activeId });
  }, [setList, listId, filled, activeId]);
  useIsomorphicLayoutEffect(() => () => setList?.(null), [setList]);
  useIsomorphicLayoutEffect(() => {
    if (!actions) return;
    const own: ListActions = {
      move: (move) => {
        const key = moveActive(collection, active, move);
        if (key === null) return;
        setMoved({ key, text });
        show(key);
      },
      // A click with the key's modifiers, so a link opens as it does when a person clicks it.
      open: ({ altKey, ctrlKey, metaKey, shiftKey }) => {
        if (activeId === undefined) return;
        const init = { bubbles: true, cancelable: true, altKey, ctrlKey, metaKey, shiftKey };
        document.getElementById(activeId)?.dispatchEvent(new window.MouseEvent("click", init));
      },
    };
    actions.current = own;
    return () => {
      if (actions.current === own) actions.current = null;
    };
  });

  const shownText = useRef(text);
  // New results start at the top.
  useEffect(() => {
    if (shownText.current === text) return;
    shownText.current = text;
    if (activeId !== undefined) {
      document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
    }
  }, [text, activeId]);

  const problems = [
    ...items.issues.map((issue) => `items ${issue.path}: ${issue.message}`),
    ...(items.unread > 0 ? [`${items.unread} children aren't <SearchItem> elements.`] : []),
  ].join("\n");
  useEffect(() => {
    if (isDev && problems) console.error(`[uiuxengine] <SearchList> ${problems}`);
  }, [problems]);

  const { props, rootProps } = useComponent(
    searchListContract,
    searchListDesign,
    { accessibleLabel, emptyText, items: items.children.map(({ node }) => node) },
    className,
  );
  const aria = (part: string) =>
    partAriaAttributes(searchListContract, part, { props, id: () => listId });
  const owner = {
    item: (key: string) => ({
      state: { active: key === active },
      id: ids(key),
      onPointerMove: () => {
        if (search && key !== active) setMoved({ key, text });
      },
      onClick: (event: MouseEvent) => {
        if (event.currentTarget instanceof HTMLAnchorElement && opensElsewhere(event)) return;
        setMoved({ key, text });
        onItemPress?.({ value: key });
      },
    }),
  };

  return (
    <div {...rest} {...rootProps}>
      <ItemOwnerProvider owner={owner}>
        {renderParts(
          searchListDesign,
          { props: props as Record<string, unknown> },
          {
            text: () => props.emptyText,
            icon: () => null,
            itemKey: (_, index) => items.children[index]?.key,
          },
          {
            list: {
              element: "div",
              // Focus stays in the field.
              props: { ...aria("list"), id: listId, onMouseDown: preventDefault },
            },
            items: { element: "div" },
            status: { element: "div", props: aria("status") },
          },
        )}
      </ItemOwnerProvider>
    </div>
  );
}

type ItemContractProps = InferProps<typeof searchItemContract>;

export interface SearchItemProps
  extends Omit<ItemContractProps, "href" | "icon">,
    Omit<ComponentPropsWithRef<"a">, keyof ItemContractProps | "children" | "id" | "role"> {
  /** Where the result goes. With one it is a native link, which opens in a new tab like any. */
  href?: string;
  /** Icon before the label. */
  icon?: IconSource;
}

/**
 * One result. It must be a direct child of a `SearchList`, which decides whether it is active;
 * that isn't a prop.
 */
export function SearchItem({
  value,
  label,
  detail,
  href,
  icon,
  className,
  onClick,
  onPointerMove,
  ...rest
}: SearchItemProps) {
  const binding = useItemBinding(value);
  const renderIcon = useIconRenderer();
  const { props, rootProps } = useComponent(
    searchItemContract,
    searchItemDesign,
    { value, label, detail, href, icon: icon === undefined ? undefined : toIconRef(icon) },
    className,
    binding?.state,
  );
  // An option without an address has the same attributes, on an element that isn't a link.
  const Element = (href === undefined ? "div" : "a") as "a";
  return (
    <Element
      {...rest}
      {...rootProps}
      {...(href === undefined ? {} : { href, tabIndex: -1 })}
      id={binding?.id}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        binding?.onPointerMove();
      }}
      onClick={(event) => {
        onClick?.(event);
        binding?.onClick(event);
      }}
    >
      {renderParts(
        searchItemDesign,
        { props },
        {
          text: (prop) => (prop === "label" ? label : detail),
          icon: () => renderIcon(icon),
        },
      )}
    </Element>
  );
}

const itemTypes: ItemTypes = new Map([[SearchItem, searchItemContract]]);
