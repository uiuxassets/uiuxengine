import { linkButtonContract, linkButtonDesign } from "@uiuxengine/components";
import { type InferProps, isPresent } from "@uiuxengine/core";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { type IconSource, toIconRef, useIconRenderer } from "./icons.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof linkButtonContract>;

export interface LinkButtonProps
  extends Omit<ContractProps, "href" | "leadingIcon" | "trailingIcon">,
    Omit<ComponentPropsWithRef<"a">, keyof ContractProps | "children"> {
  /** The URL. A spec names a destination instead, which `SpecRenderer` turns into one. */
  href?: string;
  leadingIcon?: IconSource;
  trailingIcon?: IconSource;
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
  leadingIcon,
  trailingIcon,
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
      leadingIcon: leadingIcon === undefined ? undefined : toIconRef(leadingIcon),
      trailingIcon: trailingIcon === undefined ? undefined : toIconRef(trailingIcon),
    },
    className,
  );
  const slots: Record<string, IconSource | undefined> = { leadingIcon, trailingIcon };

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
