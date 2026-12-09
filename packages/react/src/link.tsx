import { linkContract, linkDesign } from "@uiuxengine/components";
import type { InferProps } from "@uiuxengine/core";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { type IconSource, toIconRef, useIconRenderer } from "./icons.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof linkContract>;

export interface LinkProps
  extends Omit<ContractProps, "href" | "label" | "trailingIcon">,
    Omit<ComponentPropsWithRef<"a">, keyof ContractProps | "children"> {
  /** The URL. A spec names a destination instead, which `SpecRenderer` turns into one. */
  href?: string;
  /** The label, when there are no children. */
  label?: string;
  /** Shown only when the link isn't inline. */
  trailingIcon?: IconSource;
  /** The label. Takes precedence over `label`. */
  children?: ReactNode;
}

function hasContent(node: ReactNode): boolean {
  return node !== undefined && node !== null && node !== false && node !== "";
}

export function Link({
  href,
  label,
  inline,
  trailingIcon,
  children,
  className,
  ...rest
}: LinkProps) {
  const renderIcon = useIconRenderer();
  const content = hasContent(children) ? children : label;

  const { props, rootProps } = useComponent(
    linkContract,
    linkDesign,
    {
      href,
      label: hasContent(content) ? (typeof content === "string" ? content : "label") : undefined,
      inline,
      trailingIcon: trailingIcon === undefined ? undefined : toIconRef(trailingIcon),
    },
    className,
    { inline: inline ?? false },
  );

  return (
    <a {...rootProps} {...rest} href={href}>
      {renderParts(
        linkDesign,
        { props },
        {
          text: () => content,
          icon: () => renderIcon(trailingIcon),
        },
      )}
    </a>
  );
}
