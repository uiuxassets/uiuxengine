import { buttonContract, popoverContract, popoverDesign } from "@uiuxengine/components";
import { type InferProps, partAriaAttributes } from "@uiuxengine/core";
import {
  Children,
  type ComponentPropsWithRef,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
} from "react";
import { useControllableState } from "./behavior/controllable.ts";
import { useInDisabledFieldset } from "./behavior/fieldset.ts";
import { usePopover } from "./behavior/overlay.ts";
import { Button } from "./button.tsx";
import { type IconSource, toIconRef } from "./icons.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof popoverContract>;

export interface PopoverProps
  extends Omit<ContractProps, "icon" | "content">,
    Omit<ComponentPropsWithRef<"div">, keyof ContractProps | "children" | "id"> {
  /** Icon before the trigger's label, or on its own. */
  icon?: IconSource;
  /** Whether the surface is shown. Passing it makes the popover controlled. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (payload: { open: boolean }) => void;
  /** The trigger's id. */
  id?: string;
  /** What the surface holds. */
  children?: ReactNode;
  /** What the surface holds, as a renderer gives it. `children` take precedence. */
  content?: ReactNode;
}

/** What can take focus in the surface, in order. */
const FOCUSABLE = [
  "a[href]",
  "button",
  "input",
  "select",
  "textarea",
  "summary",
  "[contenteditable]",
  "[tabindex]",
]
  .map((selector) => `${selector}:not(:disabled, [tabindex="-1"], [aria-hidden="true"])`)
  .join(",");

/** The first control of a surface. Of a group of radios, that is the checked one, as for Tab. */
function firstControl(surface: HTMLElement): HTMLElement | undefined {
  const controls = [...surface.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const [first] = controls;
  if (!(first instanceof HTMLInputElement) || first.type !== "radio" || !first.name) return first;
  const chosen = controls.find(
    (control) =>
      control instanceof HTMLInputElement &&
      control.type === "radio" &&
      control.name === first.name &&
      control.checked,
  );
  return chosen ?? first;
}

/**
 * A button that opens a surface with any content in the top layer (ADR 0070). The trigger is an
 * owned `Button`. Opening focuses the first control in the surface, or the surface when it has
 * none. Escape, a click outside and focus moving elsewhere ask to close it, and focus returns to
 * the trigger unless it went somewhere else.
 */
export function Popover({
  variant,
  size,
  label,
  accessibleLabel,
  align,
  disabled,
  icon,
  open: controlledOpen,
  defaultOpen,
  onOpenChange,
  id,
  children,
  content,
  className,
  ...rest
}: PopoverProps) {
  const openState = useControllableState<boolean>({
    name: "Popover open",
    controlled: controlledOpen,
    defaultValue: defaultOpen,
    fallback: false,
    onChange: (next) => onOpenChange?.({ open: next }),
  });
  const trigger = useRef<HTMLButtonElement | null>(null);
  const inDisabledFieldset = useInDisabledFieldset(trigger, disabled === true);
  const isDisabled = disabled === true || inDisabledFieldset;
  const forced = (rest as Record<string, unknown>)["data-uiux-open"] !== undefined;
  const baseId = useId();
  const triggerId = id ?? `${baseId}trigger`;
  const surfaceId = `${baseId}surface`;

  const requestOpen = (next: boolean) => {
    if (!(next && isDisabled)) openState.request(next);
  };
  const popover = usePopover({
    id: surfaceId,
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

  useEffect(() => {
    if (!open || forced) return;
    const surface = document.getElementById(surfaceId);
    if (!surface || surface.contains(document.activeElement)) return;
    (firstControl(surface) ?? surface).focus({ preventScroll: true });
  }, [open, forced, surfaceId]);

  // The surface keeps its keys from a composite around it, such as a toolbar (ADR 0048). Those
  // with a modifier are an application's shortcuts, which still reach it.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!event.ctrlKey && !event.metaKey) event.stopPropagation();
  };
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    const next = event.relatedTarget;
    if (!open || !(next instanceof Node) || event.currentTarget.contains(next)) return;
    if (next !== trigger.current) requestOpen(false);
  };

  const { props, rootProps } = useComponent(
    popoverContract,
    popoverDesign,
    {
      variant,
      size,
      label,
      accessibleLabel,
      align,
      disabled: disabled === true,
      icon: icon === undefined ? undefined : toIconRef(icon),
      content: Children.toArray(children ?? content),
    },
    className,
    { open },
  );
  const aria = (part: string) =>
    partAriaAttributes(popoverContract, part, {
      props,
      state: { open },
      id: (name) => (name === "surface" ? surfaceId : triggerId),
    });

  return (
    <div {...rest} {...rootProps}>
      {renderParts(
        popoverDesign,
        { props: { ...props, icon } },
        {
          text: () => null,
          icon: () => null,
          component: (component, instance, part) =>
            component === buttonContract.id ? <Button {...instance} {...part} /> : null,
        },
        {
          trigger: {
            props: { ...aria("trigger"), ...popover.triggerProps, ref: trigger, id: triggerId },
          },
          surface: {
            element: "div",
            props: { ...aria("surface"), ...popover.listProps, tabIndex: -1, onKeyDown, onBlur },
          },
          content: { element: "div" },
        },
      )}
    </div>
  );
}
