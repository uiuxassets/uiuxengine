import { badgeContract, badgeDesign } from "@uiuxengine/components";
import type { InferProps } from "@uiuxengine/core";
import type { ComponentPropsWithRef } from "react";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof badgeContract>;

export interface BadgeProps
  extends ContractProps,
    Omit<ComponentPropsWithRef<"span">, keyof ContractProps | "children"> {}

/** A short word that says what kind something is. */
export function Badge({ label, className, ...rest }: BadgeProps) {
  const { props, rootProps } = useComponent(badgeContract, badgeDesign, { label }, className);
  return (
    <span {...rest} {...rootProps}>
      {renderParts(badgeDesign, { props }, { text: () => label, icon: () => null })}
    </span>
  );
}
