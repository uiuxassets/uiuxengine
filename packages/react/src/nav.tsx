import {
  navContract,
  navDesign,
  navGroupContract,
  navGroupDesign,
  navItemContract,
  navItemDesign,
} from "@uiuxengine/components";
import { type InferProps, partAriaAttributes } from "@uiuxengine/core";
import {
  Children,
  type ComponentPropsWithRef,
  isValidElement,
  type ReactNode,
  useEffect,
} from "react";
import { useControllableState } from "./behavior/controllable.ts";
import { useDetails } from "./behavior/details.ts";
import { isDev } from "./dev.ts";
import { type IconSource, toIconRef, useIconRenderer } from "./icons.tsx";
import { renderParts } from "./parts.tsx";
import { useComponent } from "./use-component.ts";

const itemKey = (item: unknown) =>
  isValidElement(item) && item.key !== null ? String(item.key) : undefined;

type NavContractProps = InferProps<typeof navContract>;

export interface NavProps
  extends Omit<NavContractProps, "items">,
    Omit<ComponentPropsWithRef<"nav">, keyof NavContractProps | "children"> {
  "aria-labelledby"?: string;
  /** The links and groups, as `<NavItem>` and `<NavGroup>` elements. */
  children?: ReactNode;
  /** The links and groups, as a renderer gives them. `children` take precedence. */
  items?: ReactNode;
}

/** The places in an application or a site, as real links (ADR 0068). Tab goes through them. */
export function Nav({ accessibleLabel, children, items, className, ...rest }: NavProps) {
  const { props, rootProps } = useComponent(
    navContract,
    navDesign,
    { accessibleLabel, items: Children.toArray(children ?? items) },
    className,
  );
  const unnamed = accessibleLabel === undefined && rest["aria-labelledby"] === undefined;
  useEffect(() => {
    if (isDev && unnamed) {
      console.error(
        "[uiuxengine] <Nav> has no accessible name. Set accessibleLabel or aria-labelledby.",
      );
    }
  }, [unnamed]);
  return (
    <nav {...rest} {...rootProps}>
      {renderParts(
        navDesign,
        { props: props as Record<string, unknown> },
        { text: () => null, icon: () => null, itemKey },
        { items: { element: "div" } },
      )}
    </nav>
  );
}

type NavGroupContractProps = InferProps<typeof navGroupContract>;

export interface NavGroupProps
  extends Omit<NavGroupContractProps, "items">,
    Omit<
      ComponentPropsWithRef<"details">,
      keyof NavGroupContractProps | "open" | "children" | "onToggle" | "name"
    > {
  /** Whether its links are shown. Passing it makes the group controlled. */
  open?: boolean;
  /** Defaults to `true`. */
  defaultOpen?: boolean;
  /** Called when a person opens or closes it, or the browser opens it to show text it found. */
  onOpenChange?: (payload: { open: boolean }) => void;
  /** The links, as `<NavItem>` elements. */
  children?: ReactNode;
  /** The links, as a renderer gives them. `children` take precedence. */
  items?: ReactNode;
}

/** A native `<details>`, as a Disclosure is, so it opens and closes before scripts run. */
export function NavGroup({
  label,
  open: controlledOpen,
  defaultOpen,
  onOpenChange,
  children,
  items,
  className,
  ref,
  ...rest
}: NavGroupProps) {
  const renderIcon = useIconRenderer();
  const { value, request } = useControllableState<boolean>({
    name: "NavGroup open",
    controlled: controlledOpen,
    defaultValue: defaultOpen,
    fallback: true,
    onChange: (next) => onOpenChange?.({ open: next }),
  });
  const forced = (rest as Record<string, unknown>)["data-uiux-open"] !== undefined;
  const open = forced || value;
  const { detailsProps, onTriggerClick } = useDetails({ open, forced, request, ref });
  const { props, rootProps } = useComponent(
    navGroupContract,
    navGroupDesign,
    { label, items: Children.toArray(children ?? items) },
    className,
  );
  return (
    <details {...rest} {...rootProps} {...detailsProps}>
      {renderParts(
        navGroupDesign,
        { props: props as Record<string, unknown> },
        {
          text: () => label,
          icon: (node) => ("icon" in node.source ? renderIcon(node.source.icon) : null),
          itemKey,
        },
        {
          trigger: {
            element: "summary",
            props: {
              ...partAriaAttributes(navGroupContract, "trigger", {
                props: props as Record<string, unknown>,
                state: { open },
                id: () => "",
              }),
              onClick: onTriggerClick,
            },
          },
          items: { element: "div" },
        },
      )}
    </details>
  );
}

type NavItemContractProps = InferProps<typeof navItemContract>;

export interface NavItemProps
  extends Omit<NavItemContractProps, "href" | "icon">,
    Omit<ComponentPropsWithRef<"a">, keyof NavItemContractProps | "children"> {
  /** The URL. A spec names a destination instead, which `SpecRenderer` turns into one. */
  href?: string;
  /** Icon before the label. */
  icon?: IconSource;
}

/** A native link, so it opens in a new tab and works before scripts run. */
export function NavItem({ href, label, current, icon, className, ...rest }: NavItemProps) {
  const renderIcon = useIconRenderer();
  const { props, rootProps } = useComponent(
    navItemContract,
    navItemDesign,
    { href, label, current, icon: icon === undefined ? undefined : toIconRef(icon) },
    className,
  );
  return (
    <a {...rest} {...rootProps} href={href}>
      {renderParts(navItemDesign, { props }, { text: () => label, icon: () => renderIcon(icon) })}
    </a>
  );
}
