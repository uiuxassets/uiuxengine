import { optionContract, selectContract, selectDesign } from "@uiuxengine/components";
import { type InferProps, partAriaAttributes } from "@uiuxengine/core";
import {
  isEnabled,
  itemText,
  moveActive,
  selectItem,
  selectKeyAction,
} from "@uiuxengine/core/behavior";
import {
  type ComponentPropsWithRef,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { type ItemTypes, useActiveKey, useItems } from "./behavior/collection.ts";
import { useControllableState } from "./behavior/controllable.ts";
import { useFieldControl, withField } from "./behavior/field.ts";
import { useInDisabledFieldset } from "./behavior/fieldset.ts";
import { ItemOwnerProvider, useItemIds } from "./behavior/items.tsx";
import { usePopover } from "./behavior/overlay.ts";
import { useTypeahead } from "./behavior/typeahead.ts";
import { isDev, mayHaveLabel } from "./dev.ts";
import { useIconRenderer } from "./icons.tsx";
import { Option } from "./option.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof selectContract>;

export interface SelectProps
  extends Omit<ContractProps, "options">,
    Omit<
      ComponentPropsWithRef<"div">,
      keyof ContractProps | "children" | "defaultValue" | "onChange" | "id"
    > {
  /** The selected option's value, `null` for none. Passing it makes the select controlled. */
  value?: string | null;
  /** The value an uncontrolled select starts with, and returns to on a form reset. */
  defaultValue?: string | null;
  /** Called when a person or an authorized agent chooses an option, or a form resets. */
  onValueChange?: (payload: { value: string | null }) => void;
  /** Whether the list is shown. Passing it makes the list controlled. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (payload: { open: boolean }) => void;
  /** The trigger's id, for a `<label htmlFor>`. */
  id?: string;
  /** Labels the trigger, instead of `accessibleLabel`. */
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  /** The options, as `<Option>` elements. */
  children?: ReactNode;
  /** The options, as a spec renders them. `children` take precedence. */
  options?: ReactNode;
}

const itemTypes: ItemTypes = new Map([[Option, optionContract]]);

const preventDefault = (event: { preventDefault: () => void }) => event.preventDefault();

/**
 * Chooses one option from a list in the top layer, below a combobox button (ADR 0026, ADR 0027).
 * Focus stays on the button while the active option moves. A visually hidden input carries the
 * value, so the select takes part in forms, validation and reset. A blocked submission focuses the
 * trigger; the host shows the message.
 */
export function Select({
  size,
  accessibleLabel,
  placeholder,
  name,
  required,
  disabled,
  invalid: ownInvalid,
  value: controlledValue,
  defaultValue,
  onValueChange,
  open: controlledOpen,
  defaultOpen,
  onOpenChange,
  id: ownId,
  "aria-labelledby": ownLabelledBy,
  "aria-describedby": ownDescribedBy,
  children,
  options,
  className,
  ...rest
}: SelectProps) {
  const { id, labelledBy, describedBy, invalid } = withField(useFieldControl(), {
    id: ownId,
    labelledBy: ownLabelledBy,
    describedBy: ownDescribedBy,
    invalid: ownInvalid,
  });
  const renderIcon = useIconRenderer();
  const items = useItems(children ?? options, itemTypes);
  const { collection } = items;
  const value = useControllableState<string | null>({
    name: "Select value",
    controlled: controlledValue,
    defaultValue,
    fallback: null,
    onChange: (next) => onValueChange?.({ value: next }),
  });
  const openState = useControllableState<boolean>({
    name: "Select open",
    controlled: controlledOpen,
    defaultValue: defaultOpen,
    fallback: false,
    onChange: (next) => onOpenChange?.({ open: next }),
  });
  const trigger = useRef<HTMLButtonElement | null>(null);
  const input = useRef<HTMLInputElement | null>(null);
  const inDisabledFieldset = useInDisabledFieldset(trigger, disabled === true);
  const isDisabled = disabled === true || inDisabledFieldset;
  const forced = (rest as Record<string, unknown>)["data-uiux-open"] !== undefined;

  const [active, setActive] = useActiveKey(collection);
  const ids = useItemIds();
  const typeahead = useTypeahead();
  const baseId = useId();
  const triggerId = id ?? `${baseId}trigger`;
  const listId = `${baseId}list`;

  const initialActive = () =>
    isEnabled(collection, value.value) ? value.value : moveActive(collection, null, "first");
  const requestOpen = (next: boolean) => {
    if (next && isDisabled) return;
    if (next) setActive(initialActive());
    else typeahead.reset();
    openState.request(next);
  };
  const choose = (key: string) => {
    if (isDisabled || !isEnabled(collection, key)) return;
    value.request(selectItem(collection, value.value, key));
    requestOpen(false);
  };
  const popover = usePopover({
    id: listId,
    open: openState.value && !isDisabled,
    forced,
    request: requestOpen,
    trigger,
  });
  const { open } = popover;

  // Disabled, by the prop or a fieldset, rules out open: a select disabled while open asks to close.
  const { value: wantsOpen, request: requestOpenState } = openState;
  useEffect(() => {
    if (isDisabled && wantsOpen) requestOpenState(false);
  }, [isDisabled, wantsOpen, requestOpenState]);

  // A host that opens the list starts it at the selected option, as opening by key does.
  if (open && active === null) {
    const key = initialActive();
    if (key !== null) setActive(key);
  }

  const activeElementId = open && active !== null ? ids(active) : undefined;
  useEffect(() => {
    if (activeElementId === undefined) return;
    document.getElementById(activeElementId)?.scrollIntoView({ block: "nearest" });
  }, [activeElementId]);

  const { request: requestValue, initial: initialValue } = value;
  useEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    const onReset = () => requestValue(initialValue);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [requestValue, initialValue]);

  // An unresolved value is kept, but submits nothing and fails `required`, as it looks (ADR 0030).
  const resolved = value.value !== null && collection.items.has(value.value) ? value.value : null;
  const stale = value.value !== null && resolved === null ? value.value : null;
  const problems = [
    ...items.issues.map((issue) => `options ${issue.path}: ${issue.message}`),
    ...(items.unread > 0 ? [`${items.unread} children aren't <Option> elements.`] : []),
    ...(stale === null ? [] : [`The value "${stale}" isn't the value of any option.`]),
  ].join("\n");
  useEffect(() => {
    if (isDev && problems) console.error(`[uiuxengine] <Select> ${problems}`);
  }, [problems]);

  // The list is named by the select's label, never by the trigger, which would give its value.
  const unnamed = accessibleLabel === undefined && labelledBy === undefined;
  const [labelText, setLabelText] = useState<string>();
  useEffect(() => {
    if (!unnamed || !open) return;
    const labels = [...(trigger.current?.labels ?? [])];
    const text = labels
      .map((label) => label.textContent?.trim() ?? "")
      .join(" ")
      .trim();
    setLabelText(text === "" ? undefined : text);
  }, [unnamed, open]);
  useEffect(() => {
    if (!isDev || !unnamed || mayHaveLabel(trigger.current)) return;
    console.error(
      "[uiuxengine] <Select> has no accessible name. Put it in a <Field>, or set accessibleLabel, aria-labelledby, or a <label> whose htmlFor is the select's id.",
    );
  }, [unnamed]);
  let listName: Record<string, string> = {};
  if (labelledBy !== undefined) listName = { "aria-labelledby": labelledBy };
  else if (unnamed && labelText !== undefined) listName = { "aria-label": labelText };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (forced) return;
    // An open select keeps every key from a composite around it, such as a toolbar (ADR 0048).
    if (open) event.stopPropagation();
    const action = selectKeyAction({ open, typing: typeahead.typing(event.timeStamp) }, event);
    if (action.type === "none") return;
    if (!(action.type === "close" && action.by === "tab")) event.preventDefault();
    switch (action.type) {
      case "open": {
        let key = initialActive();
        if (action.active === "first") key = moveActive(collection, null, "first");
        else if (action.active === "last") key = moveActive(collection, null, "last");
        else if (action.active === "match") {
          key = typeahead.type(collection, value.value, action.character, event.timeStamp) ?? key;
        }
        popover.reopen();
        openState.request(true);
        setActive(key);
        break;
      }
      case "move":
        setActive(moveActive(collection, active, action.move));
        break;
      case "choose":
        if (active !== null && isEnabled(collection, active)) choose(active);
        else requestOpen(false);
        break;
      case "close":
        requestOpen(false);
        break;
      case "typeahead": {
        const match = typeahead.type(collection, active, action.character, event.timeStamp);
        if (match !== null) setActive(match);
        break;
      }
    }
  };
  // A button activates on Space when the key comes up, so that has to be prevented too.
  const onKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === " ") event.preventDefault();
  };

  const { props, rootProps } = useComponent(
    selectContract,
    selectDesign,
    {
      size,
      accessibleLabel,
      placeholder,
      name,
      required,
      disabled: isDisabled,
      invalid,
      options: items.children.map(({ node }) => node),
    },
    className,
    { open, value: value.value },
  );
  const partId = (part: string) => (part === "list" ? listId : triggerId);
  const activeId =
    open && active !== null && collection.items.has(active) ? ids(active) : undefined;
  const aria = (part: string) =>
    partAriaAttributes(selectContract, part, {
      props,
      state: { open },
      id: partId,
      activeId,
    });

  const owner = {
    item: (key: string) => ({
      state: { active: open && key === active, selected: key === value.value },
      id: ids(key),
      onPointerMove: () => {
        if (open && key !== active && isEnabled(collection, key)) setActive(key);
      },
      onClick: () => {
        if (forced) return;
        choose(key);
        trigger.current?.focus({ preventScroll: true });
      },
    }),
  };
  const values = props as Record<string, unknown>;

  return (
    <div {...rest} {...rootProps}>
      <ItemOwnerProvider owner={owner}>
        {renderParts(
          selectDesign,
          { props: values },
          {
            text: (prop) => String(values[prop] ?? ""),
            icon: (node) => renderIcon("icon" in node.source ? node.source.icon : undefined),
            derivedText: () => itemText(collection, value.value) ?? placeholder ?? "",
            itemKey: (_, index) => items.children[index]?.key,
          },
          {
            trigger: {
              element: "button",
              props: {
                ...aria("trigger"),
                ...popover.triggerProps,
                ref: trigger,
                id: triggerId,
                type: "button",
                disabled: disabled === true,
                "aria-labelledby": labelledBy,
                "aria-describedby": describedBy,
                onKeyDown,
                onKeyUp,
                onClick: () => trigger.current?.focus({ preventScroll: true }),
              },
            },
            list: {
              props: {
                ...aria("list"),
                ...listName,
                ...popover.listProps,
                onMouseDown: preventDefault,
              },
            },
          },
        )}
      </ItemOwnerProvider>
      <input
        ref={input}
        aria-hidden="true"
        tabIndex={-1}
        autoComplete="off"
        name={name}
        value={resolved ?? ""}
        required={required}
        disabled={disabled === true}
        onChange={() => {}}
        // Only a blocked submission focuses the input. Browsers hide their message when it loses
        // focus, but Firefox listens for that only after focusing it, so focus moves a task later.
        onFocus={() => setTimeout(() => trigger.current?.focus())}
      />
    </div>
  );
}
