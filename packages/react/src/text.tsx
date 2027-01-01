import { textContract, textDesign } from "@uiuxengine/components";
import type { InferProps } from "@uiuxengine/core";
import type { ComponentPropsWithRef } from "react";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof textContract>;

export interface TextProps
  extends ContractProps,
    Omit<ComponentPropsWithRef<"p">, keyof ContractProps | "children"> {}

/** A paragraph of plain text. */
export function Text({ text, tone, size, weight, truncate, className, ...rest }: TextProps) {
  const { props, rootProps } = useComponent(
    textContract,
    textDesign,
    { text, tone, size, weight, truncate },
    className,
  );
  return (
    <p {...rest} {...rootProps}>
      {renderParts(textDesign, { props }, { text: () => text, icon: () => null })}
    </p>
  );
}
