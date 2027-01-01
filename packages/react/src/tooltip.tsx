import { tooltipContract, tooltipDesign } from "@uiuxengine/components";
import { type InferProps, isPresent, partAriaAttributes } from "@uiuxengine/core";
import {
  type ComponentPropsWithRef,
  cloneElement,
  type FocusEvent,
  isValidElement,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import { useControllableState } from "./behavior/controllable.ts";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

const useIsomorphicLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;

/** How long the pointer may take from the control to the tooltip. */
const LEAVE_MS = 150;

/** Closes the tooltip a person opened last, which the next one to open takes the place of. */
let closeLast: (() => void) | undefined;

type ContractProps = InferProps<typeof tooltipContract>;

export interface TooltipProps
  extends Omit<ContractProps, "trigger">,
    Omit<ComponentPropsWithRef<"span">, keyof ContractProps | "children"> {
  /** Whether the name is shown. Passing it makes the tooltip controlled. */
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (payload: { open: boolean }) => void;
  /** The control: a `<Button>` or `<LinkButton>` with only an icon. */
  children?: ReactNode;
  /** The control, as a renderer gives it. `children` take precedence. */
  trigger?: ReactNode;
}

interface ControlProps {
  label?: string;
  children?: ReactNode;
  accessibleLabel?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
}

/**
 * Shows a control's name on hover and on keyboard focus (ADR 0068). The label becomes the
 * control's accessible name, so it's written once, and the popup isn't announced a second time. On
 * a control with another name the label describes it. It's a manual popover, which leaves an open
 * menu or select alone.
 */
export function Tooltip({
  label,
  side,
  open: controlledOpen,
  defaultOpen,
  onOpenChange,
  children,
  trigger,
  className,
  onPointerEnter,
  onPointerLeave,
  onPointerDown,
  onFocus,
  onBlur,
  ...rest
}: TooltipProps) {
  const id = useId();
  const { value, request } = useControllableState<boolean>({
    name: "Tooltip open",
    controlled: controlledOpen,
    defaultValue: defaultOpen,
    fallback: false,
    onChange: (next) => onOpenChange?.({ open: next }),
  });
  const forced = (rest as Record<string, unknown>)["data-uiux-open"] !== undefined;
  const open = forced || value;
  const popup = useRef<HTMLElement | null>(null);
  const anchor = useRef<HTMLElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef({ value, request });
  latest.current = { value, request };

  const set = (next: boolean, wait = 0) => {
    clearTimeout(timer.current);
    if (forced) return;
    const change = () => {
      if (latest.current.value !== next) latest.current.request(next);
    };
    if (next && closeLast !== close.current) {
      closeLast?.();
      closeLast = close.current;
    }
    if (wait === 0) change();
    else timer.current = setTimeout(change, wait);
  };
  const close = useRef(() => {
    clearTimeout(timer.current);
    if (latest.current.value) latest.current.request(false);
  });
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (closeLast === close.current) closeLast = undefined;
    },
    [],
  );

  useIsomorphicLayoutEffect(() => {
    const element = popup.current;
    if (forced || !element) return;
    const shown = element.matches(":popover-open");
    if (open && !shown) {
      if (anchor.current) element.showPopover({ source: anchor.current });
      else element.showPopover();
    } else if (!open && shown) element.hidePopover();
  }, [open, forced]);

  // Escape hides it wherever the focus is, and does nothing else while it's shown.
  useEffect(() => {
    if (!value || forced) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      clearTimeout(timer.current);
      latest.current.request(false);
    };
    document.addEventListener("keydown", onKeyDown, { capture: true });
    return () => document.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [value, forced]);

  const given = children ?? trigger;
  let control: ReactNode = given;
  if (isValidElement(given)) {
    const element = given as ReactElement<ControlProps>;
    const own = element.props;
    const name = own.accessibleLabel ?? own["aria-label"];
    const named =
      name !== undefined ||
      own["aria-labelledby"] !== undefined ||
      isPresent(own.label) ||
      isPresent(own.children);
    if (!named) control = cloneElement(element, { accessibleLabel: label });
    else if (name !== label) {
      const described = [own["aria-describedby"], id].filter(Boolean).join(" ");
      control = cloneElement(element, { "aria-describedby": described });
    }
  }

  const { props, rootProps } = useComponent(
    tooltipContract,
    tooltipDesign,
    { label, side, trigger: control },
    className,
    { open },
  );

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the control inside takes the focus
    <span
      {...rest}
      {...rootProps}
      onPointerEnter={(event: PointerEvent<HTMLSpanElement>) => {
        onPointerEnter?.(event);
        if (event.pointerType === "touch") return;
        set(true);
      }}
      onPointerLeave={(event: PointerEvent<HTMLSpanElement>) => {
        onPointerLeave?.(event);
        set(false, LEAVE_MS);
      }}
      onPointerDown={(event: PointerEvent<HTMLSpanElement>) => {
        onPointerDown?.(event);
        set(false);
      }}
      onFocus={(event: FocusEvent<HTMLSpanElement>) => {
        onFocus?.(event);
        if (event.target.matches(":focus-visible")) set(true);
      }}
      onBlur={(event: FocusEvent<HTMLSpanElement>) => {
        onBlur?.(event);
        set(false);
      }}
    >
      {renderParts(
        tooltipDesign,
        { props: props as Record<string, unknown> },
        { text: () => label, icon: () => null },
        {
          trigger: { props: { ref: anchor } },
          popup: {
            props: {
              ...partAriaAttributes(tooltipContract, "popup", {
                props: props as Record<string, unknown>,
                id: () => id,
              }),
              id,
              ref: popup,
              ...(forced ? {} : { popover: "manual" }),
            },
          },
        },
      )}
    </span>
  );
}
