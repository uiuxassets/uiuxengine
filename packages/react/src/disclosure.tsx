import { disclosureContract, disclosureDesign } from "@uiuxengine/components";
import { type InferProps, partAriaAttributes } from "@uiuxengine/core";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { useControllableState } from "./behavior/controllable.ts";
import { useDetails } from "./behavior/details.ts";
import { useIconRenderer } from "./icons.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

type ContractProps = InferProps<typeof disclosureContract>;

export interface DisclosureProps
  extends Omit<ContractProps, "content">,
    Omit<
      ComponentPropsWithRef<"details">,
      keyof ContractProps | "open" | "children" | "onToggle" | "name"
    > {
  /** Whether the content is shown. Passing it makes the disclosure controlled. */
  open?: boolean;
  defaultOpen?: boolean;
  /** Called when a person opens or closes it, or the browser opens it to show text it found. */
  onOpenChange?: (payload: { open: boolean }) => void;
  /** What it shows while open. */
  children?: ReactNode;
  /** What it shows while open, as a spec would render it. `children` take precedence. */
  content?: ReactNode;
}

/**
 * A native `<details>` (ADR 0061), so it opens before scripts run and the browser's find in page
 * opens it. A press on the label is a request to open or close it. What the browser changed by
 * itself is reported, and undone when a controlled host doesn't accept it.
 */
export function Disclosure({
  label,
  open: controlledOpen,
  defaultOpen,
  onOpenChange,
  children,
  content,
  className,
  ref,
  ...rest
}: DisclosureProps) {
  const renderIcon = useIconRenderer();
  const { value, request } = useControllableState<boolean>({
    name: "Disclosure open",
    controlled: controlledOpen,
    defaultValue: defaultOpen,
    fallback: false,
    onChange: (next) => onOpenChange?.({ open: next }),
  });
  const forced = (rest as Record<string, unknown>)["data-uiux-open"] !== undefined;
  const open = forced || value;

  const { detailsProps, onTriggerClick } = useDetails({ open, forced, request, ref });

  const { props, rootProps } = useComponent(
    disclosureContract,
    disclosureDesign,
    { label, content: children ?? content },
    className,
  );

  return (
    <details {...rest} {...rootProps} {...detailsProps}>
      {renderParts(
        disclosureDesign,
        { props },
        {
          text: () => label,
          icon: (node) => ("icon" in node.source ? renderIcon(node.source.icon) : null),
        },
        {
          trigger: {
            element: "summary",
            props: {
              ...partAriaAttributes(disclosureContract, "trigger", {
                props,
                state: { open },
                id: () => "",
              }),
              onClick: onTriggerClick,
            },
          },
          content: { element: "div" },
        },
      )}
    </details>
  );
}
