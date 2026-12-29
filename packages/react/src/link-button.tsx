import { linkButtonContract, linkButtonDesign } from "@uiuxengine/components";
import { type InferProps, isPresent } from "@uiuxengine/core";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { type IconSource, toIconRef, useIconRenderer } from "./icons.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof linkButtonContract>;

export interface LinkButtonProps
  extends Omit<ContractProps, "href" | "icon" | "iconEnd">,
    Omit<ComponentPropsWithRef<"a">, keyof ContractProps | "children"> {
  /** The URL. A spec names a destination instead, which `SpecRenderer` turns into one. */
  href?: string;
  icon?: IconSource;
  iconEnd?: IconSource;
  /** The label. Takes precedence over `label`. */
  children?: ReactNode;
}

function hasContent(node: ReactNode): boolean {
  return node !== undefined && node !== null && node !== false && node !== "";
}

export function LinkButton({
  href,
  variant,
  size,
  label,
  accessibleLabel,
  icon,
  iconEnd,
  children,
  className,
  ...rest
}: LinkButtonProps) {
  const renderIcon = useIconRenderer();
  const content = hasContent(children) ? children : label;
  const labelled = hasContent(children) || isPresent(label);

  const { props, rootProps } = useComponent(
    linkButtonContract,
    linkButtonDesign,
    {
      href,
      variant,
      size,
      label: labelled ? (typeof content === "string" ? content : "label") : undefined,
      accessibleLabel,
      icon: icon === undefined ? undefined : toIconRef(icon),
      iconEnd: iconEnd === undefined ? undefined : toIconRef(iconEnd),
    },
    className,
  );
  const slots: Record<string, IconSource | undefined> = { icon, iconEnd };

  return (
    <a {...rootProps} aria-label={accessibleLabel} {...rest} href={href}>
      {renderParts(
        linkButtonDesign,
        { props },
        {
          text: () => content,
          icon: (node) =>
            "slot" in node.source
              ? renderIcon(slots[node.source.slot])
              : renderIcon(node.source.icon),
        },
      )}
    </a>
  );
}
