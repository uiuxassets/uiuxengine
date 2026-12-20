import { buttonContract, menuContract, menuDesign, menuItemContract } from "@uiuxengine/components";
import { type InferProps, partAriaAttributes } from "@uiuxengine/core";
import {
  isEnabled,
  MENU_NAVIGATION,
  menuKeyAction,
  menuTriggerKeyAction,
  moveActive,
} from "@uiuxengine/core/behavior";
import {
  type ComponentPropsWithRef,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { type ItemTypes, useActiveKey, useItems } from "./behavior/collection.ts";
import { useControllableState } from "./behavior/controllable.ts";
import { useInDisabledFieldset } from "./behavior/fieldset.ts";
import { ItemOwnerProvider, useItemIds } from "./behavior/items.tsx";
import { usePopover } from "./behavior/overlay.ts";
import { useTypeahead } from "./behavior/typeahead.ts";
import { Button } from "./button.tsx";
import { isDev } from "./dev.ts";
import { type IconSource, toIconRef } from "./icons.tsx";
import { MenuItem } from "./menu-item.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof menuContract>;

export interface MenuProps
  extends Omit<ContractProps, "icon" | "items">,
    Omit<ComponentPropsWithRef<"div">, keyof ContractProps | "children" | "id"> {
  /** Icon before the trigger's label. */
  icon?: IconSource;
  /** Whether the menu is shown. Passing it makes the menu controlled. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (payload: { open: boolean }) => void;
  /** Called when a person presses an enabled item, after focus has moved to the trigger. */
  onItemPress?: (payload: { value: string }) => void;
  /** The trigger's id. */
  id?: string;
  /** The commands, as `<MenuItem>` elements. */
  children?: ReactNode;
  /** The commands, as a spec would render them. `children` take precedence. */
  items?: ReactNode;
}

const itemTypes: ItemTypes = new Map([[MenuItem, menuItemContract]]);

const preventDefault = (event: { preventDefault: () => void }) => event.preventDefault();

/**
 * A button that opens a list of commands in the top layer (ADR 0032). The trigger is an owned
 * `Button`. Each item takes real focus; disabled items are focusable and do nothing. Pressing an
 * item focuses the trigger, reports `itemPress` and asks to close, so a dialog the host opens from
 * it returns focus to the trigger.
 */
export function Menu({
  variant,
  size,
  label,
  accessibleLabel,
  disabled,
  icon,
  open: controlledOpen,
  defaultOpen,
  onOpenChange,
  onItemPress,
  id,
  children,
  items: itemNodes,
  className,
  ...rest
}: MenuProps) {
  const items = useItems(children ?? itemNodes, itemTypes);
  const { collection } = items;
  const openState = useControllableState<boolean>({
    name: "Menu open",
    controlled: controlledOpen,
    defaultValue: defaultOpen,
    fallback: false,
    onChange: (next) => onOpenChange?.({ open: next }),
  });
  const trigger = useRef<HTMLButtonElement | null>(null);
  // The trigger, a Button, shows a disabled fieldset itself. Here it only rules out open.
  const inDisabledFieldset = useInDisabledFieldset(trigger, disabled === true);
  const isDisabled = disabled === true || inDisabledFieldset;
  const forced = (rest as Record<string, unknown>)["data-uiux-open"] !== undefined;

  const [active, setActive] = useActiveKey(collection, MENU_NAVIGATION);
  const ids = useItemIds();
  const typeahead = useTypeahead(MENU_NAVIGATION);
  const baseId = useId();
  const triggerId = id ?? `${baseId}trigger`;
  const listId = `${baseId}list`;

  const requestOpen = (next: boolean) => {
    if (next && isDisabled) return;
    if (!next) typeahead.reset();
    openState.request(next);
  };
  const popover = usePopover({
    id: listId,
    open: openState.value && !isDisabled,
    forced,
    request: requestOpen,
    trigger,
  });
  const { open } = popover;

  const { value: wantsOpen, request: requestOpenState } = openState;
  useEffect(() => {
    if (isDisabled && wantsOpen) requestOpenState(false);
  }, [isDisabled, wantsOpen, requestOpenState]);

  // Opening focuses the first item, unless a key asked for another. Closing forgets the active item.
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) setActive(null);
    else if (active === null) setActive(moveActive(collection, null, "first", MENU_NAVIGATION));
  }

  useEffect(() => {
    if (!open || forced || active === null) return;
    const element = document.getElementById(ids(active));
    if (element && element !== document.activeElement) element.focus();
  }, [open, forced, active, ids]);

  const problems = [
    ...items.issues.map((issue) => `items ${issue.path}: ${issue.message}`),
    ...(items.unread > 0 ? [`${items.unread} children aren't <MenuItem> elements.`] : []),
  ].join("\n");
  useEffect(() => {
    if (isDev && problems) console.error(`[uiuxengine] <Menu> ${problems}`);
  }, [problems]);

  const activate = (key: string) => {
    if (forced || !isEnabled(collection, key)) return;
    setActive(null);
    trigger.current?.focus({ preventScroll: true });
    onItemPress?.({ value: key });
    requestOpen(false);
  };

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (forced) return;
    // An open menu keeps every key from a composite around it, such as a toolbar (ADR 0048).
    if (open) event.stopPropagation();
    const action = menuTriggerKeyAction({ open }, event);
    if (action.type === "none") return;
    event.preventDefault();
    if (action.type === "close") {
      requestOpen(false);
      return;
    }
    popover.reopen();
    setActive(moveActive(collection, null, action.focus, MENU_NAVIGATION));
    requestOpen(true);
  };
  // A button activates on Space when the key comes up, which would toggle the menu again.
  const onTriggerKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === " ") event.preventDefault();
  };
  // WebKit blurs the focused item on a press without focusing the trigger. Kept on the item, focus
  // goes to the trigger when the menu closes.
  const onTriggerMouseDown = (event: MouseEvent<HTMLButtonElement>) => {
    if (open) event.preventDefault();
  };

  const onListKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (forced) return;
    event.stopPropagation();
    const action = menuKeyAction({ typing: typeahead.typing(event.timeStamp) }, event);
    if (action.type === "none") return;
    if (!(action.type === "close" && action.by === "tab")) event.preventDefault();
    switch (action.type) {
      case "move":
        setActive(moveActive(collection, active, action.move, MENU_NAVIGATION));
        break;
      case "activate":
        if (active !== null) activate(active);
        break;
      case "close":
        if (action.by === "escape") {
          setActive(null);
          trigger.current?.focus({ preventScroll: true });
        }
        requestOpen(false);
        break;
      case "typeahead": {
        const match = typeahead.type(collection, active, action.character, event.timeStamp);
        if (match !== null) setActive(match);
        break;
      }
    }
  };
  const onListFocus = (event: FocusEvent<HTMLElement>) => {
    const key = collection.keys.find((candidate) => ids(candidate) === event.target.id);
    if (key !== undefined && key !== active) setActive(key);
  };
  // Focus leaving for anything but the trigger closes the menu. A click outside closes it anyway.
  const onListBlur = (event: FocusEvent<HTMLElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    setActive(null);
    if (open && next instanceof Node && next !== trigger.current) requestOpen(false);
  };

  const { props, rootProps } = useComponent(
    menuContract,
    menuDesign,
    {
      variant,
      size,
      label,
      accessibleLabel,
      disabled: disabled === true,
      icon: icon === undefined ? undefined : toIconRef(icon),
      items: items.children.map(({ node }) => node),
    },
    className,
    { open },
  );
  const partId = (part: string) => (part === "list" ? listId : triggerId);
  const aria = (part: string) =>
    partAriaAttributes(menuContract, part, { props, state: { open }, id: partId });

  const owner = {
    item: (key: string) => ({
      state: { active: open && key === active },
      id: ids(key),
      onPointerMove: () => {
        if (open && key !== active) setActive(key);
      },
      onClick: () => activate(key),
    }),
  };

  return (
    <div {...rest} {...rootProps}>
      <ItemOwnerProvider owner={owner}>
        {renderParts(
          menuDesign,
          { props: { ...props, icon } },
          {
            text: () => null,
            icon: () => null,
            component: (component, instance, part) =>
              component === buttonContract.id ? <Button {...instance} {...part} /> : null,
            itemKey: (_, index) => items.children[index]?.key,
          },
          {
            trigger: {
              props: {
                ...aria("trigger"),
                ...popover.triggerProps,
                ref: trigger,
                id: triggerId,
                onKeyDown: onTriggerKeyDown,
                onKeyUp: onTriggerKeyUp,
                onMouseDown: onTriggerMouseDown,
              },
            },
            list: {
              props: {
                ...aria("list"),
                ...popover.listProps,
                onKeyDown: onListKeyDown,
                onFocus: onListFocus,
                onBlur: onListBlur,
                onMouseDown: preventDefault,
              },
            },
          },
        )}
      </ItemOwnerProvider>
    </div>
  );
}
