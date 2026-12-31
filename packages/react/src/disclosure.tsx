import { disclosureContract, disclosureDesign } from "@uiuxengine/components";
import { type InferProps, partAriaAttributes } from "@uiuxengine/core";
import {
  type ComponentPropsWithRef,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useControllableState } from "./behavior/controllable.ts";
import { useIconRenderer } from "./icons.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

const useIsomorphicLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;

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

  const details = useRef<HTMLDetailsElement | null>(null);
  const mounted = useRef(false);
  const [, renderAgain] = useState(0);
  const report = (element: HTMLDetailsElement) => {
    if (forced || element.open === value) return;
    request(element.open);
    renderAgain((count) => count + 1);
  };

  // A person may have opened it before it hydrated, which the first run reports. After that the
  // element follows the state.
  useIsomorphicLayoutEffect(() => {
    const element = details.current;
    if (!element) return;
    if (!mounted.current) {
      mounted.current = true;
      report(element);
    } else if (element.open !== open) element.open = open;
  });

  const { props, rootProps } = useComponent(
    disclosureContract,
    disclosureDesign,
    { label, content: children ?? content },
    className,
  );

  const setRef = (element: HTMLDetailsElement | null) => {
    details.current = element;
    if (typeof ref === "function") ref(element);
    else if (ref) (ref as { current: HTMLDetailsElement | null }).current = element;
  };

  return (
    <details
      {...rest}
      {...rootProps}
      ref={setRef}
      open={open}
      onToggle={(event: SyntheticEvent<HTMLDetailsElement>) => {
        if (event.target === event.currentTarget) report(event.currentTarget);
      }}
    >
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
              onClick: (event: MouseEvent<HTMLElement>) => {
                event.preventDefault();
                if (!forced) request(!value);
              },
            },
          },
          content: { element: "div" },
        },
      )}
    </details>
  );
}
