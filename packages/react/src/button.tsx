import { buttonContract, buttonDesign } from "@uiuxengine/components";
import {
  applyDefaults,
  componentClass,
  dataAttributes,
  type InferProps,
  isPresent,
  validateProps,
} from "@uiuxengine/core";
import { type ComponentPropsWithRef, type MouseEvent, type ReactNode, useEffect } from "react";
import { isDev } from "./dev.ts";
import { type IconSource, toIconRef, useIconRenderer } from "./icons.tsx";
import { renderParts } from "./parts.tsx";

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

const className = componentClass(buttonContract);

function hasContent(node: ReactNode): boolean {
  return node !== undefined && node !== null && node !== false && node !== "";
}

function definedEntries(record: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined));
}

function useContractWarnings(input: Record<string, unknown>) {
  const message = isDev
    ? validateProps(buttonContract, definedEntries(input))
        .issues.map((issue) => `<Button> ${issue.path}: ${issue.message}`)
        .join("\n")
    : "";
  useEffect(() => {
    if (message) console.error(`[uiuxengine] ${message}`);
  }, [message]);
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
  className: extraClassName,
  ...rest
}: ButtonProps) {
  const renderIcon = useIconRenderer();
  const content = hasContent(children) ? children : label;
  const labelled = hasContent(children) || isPresent(label);

  const props = applyDefaults(
    buttonContract,
    definedEntries({
      variant,
      size,
      label: labelled ? (typeof content === "string" ? content : "label") : undefined,
      accessibleLabel,
      disabled,
      loading,
      leadingIcon: leadingIcon === undefined ? undefined : toIconRef(leadingIcon),
      trailingIcon: trailingIcon === undefined ? undefined : toIconRef(trailingIcon),
    }),
  );
  useContractWarnings(props);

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
      {...dataAttributes(buttonDesign, props)}
      aria-label={accessibleLabel}
      aria-disabled={isLoading && !isDisabled ? true : undefined}
      aria-busy={isLoading ? true : undefined}
      {...rest}
      type={type}
      disabled={isDisabled}
      className={extraClassName ? `${className} ${extraClassName}` : className}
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
