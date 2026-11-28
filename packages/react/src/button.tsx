import { buttonContract, buttonDesign } from "@uiuxengine/components";
import { type InferProps, isPresent } from "@uiuxengine/core";
import type { ComponentPropsWithRef, MouseEvent, ReactNode } from "react";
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
  /** Called on activation by pointer, Enter or Space. Not called while disabled or loading. */
  onPress?: (event: MouseEvent<HTMLButtonElement>) => void;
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
  ...rest
}: ButtonProps) {
  const renderIcon = useIconRenderer();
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
      disabled,
      loading,
      leadingIcon: leadingIcon === undefined ? undefined : toIconRef(leadingIcon),
      trailingIcon: trailingIcon === undefined ? undefined : toIconRef(trailingIcon),
    },
    className,
  );

  const isLoading = props.loading === true;
  const isDisabled = props.disabled === true;
  const slots: Record<string, IconSource | undefined> = { leadingIcon, trailingIcon };

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (isLoading) {
      event.preventDefault();
      return;
    }
    if (!event.defaultPrevented) onPress?.(event);
  };

  return (
    <button
      {...rootProps}
      aria-label={accessibleLabel}
      aria-disabled={isLoading && !isDisabled ? true : undefined}
      aria-busy={isLoading ? true : undefined}
      {...rest}
      type={type}
      disabled={isDisabled}
      className={rootProps.className}
      onClick={handleClick}
    >
      {renderParts(
        buttonDesign,
        { props, state: "default" },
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
