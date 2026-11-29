import { optionContract, optionDesign } from "@uiuxengine/components";
import type { InferProps } from "@uiuxengine/core";
import type { ComponentPropsWithRef } from "react";
import { useItemBinding } from "./behavior/items.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof optionContract>;

export interface OptionProps
  extends ContractProps,
    Omit<ComponentPropsWithRef<"div">, keyof ContractProps | "children" | "id"> {}

/**
 * One choice in a `Select`. It must be a direct child of the select, which decides whether it is
 * selected and active; neither is a prop.
 */
export function Option({ value, label, disabled, className, ...rest }: OptionProps) {
  const binding = useItemBinding(value);
  const { props, rootProps } = useComponent(
    optionContract,
    optionDesign,
    { value, label, disabled },
    className,
    binding?.state,
  );
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the select handles the keyboard for its options
    // biome-ignore lint/a11y/noStaticElementInteractions: the role is option, from the contract
    <div
      {...rest}
      {...rootProps}
      id={binding?.id}
      onPointerMove={binding?.onPointerMove}
      onClick={binding?.onClick}
    >
      {renderParts(optionDesign, { props }, { text: () => props.label, icon: () => null })}
    </div>
  );
}
