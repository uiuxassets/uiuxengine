import { barContract, barDesign } from "@uiuxengine/components";
import type { InferProps } from "@uiuxengine/core";
import { Children, type ComponentPropsWithRef, isValidElement, type ReactNode } from "react";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof barContract>;

export interface BarProps
  extends Omit<ContractProps, "start" | "center" | "end">,
    Omit<ComponentPropsWithRef<"div">, keyof ContractProps | "children"> {
  /** What it starts with. */
  start?: ReactNode;
  /** What is in its middle. */
  center?: ReactNode;
  /** What it ends with. */
  end?: ReactNode;
}

/** An area's items, or nothing for an empty one, so the design can tell. */
function area(content: ReactNode): ReactNode[] | undefined {
  const items = Children.toArray(content);
  return items.length > 0 ? items : undefined;
}

/** A row along an edge of an application or a panel (ADR 0068). */
export function Bar({ size, start, center, end, className, ...rest }: BarProps) {
  const { props, rootProps } = useComponent(
    barContract,
    barDesign,
    { size, start: area(start), center: area(center), end: area(end) },
    className,
  );
  const element = { element: "div" };
  return (
    <div {...rest} {...rootProps}>
      {renderParts(
        barDesign,
        { props: props as Record<string, unknown> },
        {
          text: () => null,
          icon: () => null,
          itemKey: (item) =>
            isValidElement(item) && item.key !== null ? String(item.key) : undefined,
        },
        { start: element, center: element, end: element },
      )}
    </div>
  );
}
