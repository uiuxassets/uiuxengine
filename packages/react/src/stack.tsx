import { stackContract, stackDesign } from "@uiuxengine/components";
import type { InferProps } from "@uiuxengine/core";
import { Children, type ComponentPropsWithRef, isValidElement, type ReactNode } from "react";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof stackContract>;

export interface StackProps
  extends Omit<ContractProps, "items">,
    Omit<ComponentPropsWithRef<"div">, keyof ContractProps | "children"> {
  /** What it lays out, in order. */
  children?: ReactNode;
  /** What it lays out, as a renderer gives it. `children` take precedence. */
  items?: ReactNode;
}

/** Lays out any components in a column or a row that wraps (ADR 0062). */
export function Stack({
  direction,
  gap,
  align,
  justify,
  children,
  items,
  className,
  ...rest
}: StackProps) {
  const { props, rootProps } = useComponent(
    stackContract,
    stackDesign,
    { direction, gap, align, justify, items: Children.toArray(children ?? items) },
    className,
  );
  return (
    <div {...rest} {...rootProps}>
      {renderParts(
        stackDesign,
        { props: props as Record<string, unknown> },
        {
          text: () => null,
          icon: () => null,
          itemKey: (item) =>
            isValidElement(item) && item.key !== null ? String(item.key) : undefined,
        },
        { items: { element: "div" } },
      )}
    </div>
  );
}
