import type { ContentItem, InferProps } from "@uiuxengine/core";
import {
  componentsById,
  type IconSource,
  renderParts,
  toIconRef,
  useComponent,
  useIconRenderer,
} from "@uiuxengine/react";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { emptyStateContract } from "./empty-state.contract.ts";
import { emptyStateDesign } from "./empty-state.design.ts";

type ContractProps = InferProps<typeof emptyStateContract>;

export interface EmptyStateProps
  extends Omit<ContractProps, "icon" | "action">,
    Omit<ComponentPropsWithRef<"div">, keyof ContractProps | "children"> {
  icon?: IconSource;
  /** The action that fills the view: a primary `Button`, or `{ component, props }` as data. */
  action?: ReactNode | ContentItem;
}

/** Engine components that slot items given as data (`{ component, props }`) render with. */
const engineComponents = componentsById();

/**
 * Renders the Empty State definition. This file is yours once installed: change behavior here, and
 * change structure and styling in the definition, then regenerate.
 */
export function EmptyState({
  size,
  title,
  description,
  icon,
  action,
  className,
  ...rest
}: EmptyStateProps) {
  const renderIcon = useIconRenderer();
  const { props, rootProps } = useComponent(
    emptyStateContract,
    emptyStateDesign,
    {
      size,
      title,
      description,
      icon: icon === undefined ? undefined : toIconRef(icon),
      action,
    },
    className,
  );
  const text: Record<string, string | undefined> = {
    title: props.title,
    description: props.description,
  };

  return (
    <div {...rootProps} {...rest} className={rootProps.className}>
      {renderParts(
        emptyStateDesign,
        { props },
        {
          text: (prop) => text[prop],
          icon: () => renderIcon(icon),
          component: (id, childProps, part) => {
            const Component = engineComponents.get(id)?.component;
            return Component ? <Component {...childProps} {...part} /> : null;
          },
        },
      )}
    </div>
  );
}
