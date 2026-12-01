import { menuItemContract, menuItemDesign } from "@uiuxengine/components";
import type { InferProps } from "@uiuxengine/core";
import type { ComponentPropsWithRef } from "react";
import { useItemBinding } from "./behavior/items.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof menuItemContract>;

export interface MenuItemProps
  extends ContractProps,
    Omit<ComponentPropsWithRef<"button">, keyof ContractProps | "children" | "id" | "type"> {}

/**
 * One command in a `Menu`. It must be a direct child of the menu, which decides whether it is
 * active and handles its activation. A disabled item stays focusable and does nothing.
 */
export function MenuItem({ value, label, disabled, className, ...rest }: MenuItemProps) {
  const binding = useItemBinding(value);
  const { props, rootProps } = useComponent(
    menuItemContract,
    menuItemDesign,
    { value, label, disabled },
    className,
    binding?.state,
  );
  return (
    <button
      {...rest}
      {...rootProps}
      type="button"
      tabIndex={-1}
      id={binding?.id}
      onPointerMove={binding?.onPointerMove}
      onClick={binding?.onClick}
    >
      {renderParts(menuItemDesign, { props }, { text: () => props.label, icon: () => null })}
    </button>
  );
}
