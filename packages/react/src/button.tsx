import { buttonContract, buttonDesign } from "@uiuxengine/components";
import { type InferProps, isPresent } from "@uiuxengine/core";
import { type ComponentPropsWithRef, type MouseEvent, type ReactNode, useRef } from "react";
import { useInDisabledFieldset } from "./behavior/fieldset.ts";
import { type IconSource, toIconRef, useIconRenderer } from "./icons.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof buttonContract>;

export interface ButtonProps
  extends Omit<ContractProps, "leadingIcon" | "trailingIcon">,
    Omit<ComponentPropsWithRef<"button">, keyof ContractProps | "children" | "type"> {
  leadingIcon?: IconSource;
  trailingIcon?: IconSource;
  /** The label. Takes precedence over `label`. */
  children?: ReactNode;
  /**
   * Called on activation by pointer, Enter or Space. Not called while disabled or loading. `press`
   * has no payload; `onClick` gets the DOM event.
   */
  onPress?: () => void;
  type?: "button" | "submit" | "reset";
}

function hasContent(node: ReactNode): boolean {
  return node !== undefined && node !== null && node !== false && node !== "";
}

export function Button({
  variant,
  size,
  label,
  accessibleLabel,
  disabled,
  loading,
  leadingIcon,
  trailingIcon,
  children,
  onPress,
  onClick,
  type = "button",
  className,
  ref,
  ...rest
}: ButtonProps) {
  const renderIcon = useIconRenderer();
  const own = useRef<HTMLButtonElement | null>(null);
  const inDisabledFieldset = useInDisabledFieldset(own, disabled === true);
  const setRef = (element: HTMLButtonElement | null) => {
    own.current = element;
    if (typeof ref === "function") ref(element);
    else if (ref) ref.current = element;
  };
  const content = hasContent(children) ? children : label;
  const labelled = hasContent(children) || isPresent(label);

  const { props, rootProps } = useComponent(
    buttonContract,
    buttonDesign,
    {
      variant,
      size,
      label: labelled ? (typeof content === "string" ? content : "label") : undefined,
      accessibleLabel,
      disabled: disabled === true || inDisabledFieldset,
      loading,
      leadingIcon: leadingIcon === undefined ? undefined : toIconRef(leadingIcon),
      trailingIcon: trailingIcon === undefined ? undefined : toIconRef(trailingIcon),
    },
    className,
  );

  const isLoading = props.loading === true;
  const isDisabled = props.disabled === true;
  // A disabled fieldset disables the button natively, so the attribute follows the prop alone.
  const nativeDisabled = disabled === true;
  const slots: Record<string, IconSource | undefined> = { leadingIcon, trailingIcon };

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (isLoading) {
      event.preventDefault();
      return;
    }
    if (!event.defaultPrevented) onPress?.();
  };

  return (
    <button
      {...rootProps}
      aria-label={accessibleLabel}
      aria-disabled={isLoading && !isDisabled ? true : undefined}
      {...rest}
      type={type}
      disabled={nativeDisabled}
      ref={setRef}
      className={rootProps.className}
      onClick={handleClick}
    >
      {renderParts(
        buttonDesign,
        { props },
        {
          text: () => content,
          icon: (node) =>
            "slot" in node.source
              ? renderIcon(slots[node.source.slot])
              : renderIcon(node.source.icon),
        },
      )}
    </button>
  );
}
