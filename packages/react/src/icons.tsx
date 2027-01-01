import {
  type IconRef,
  iconRefProblem,
  type ResolvedIconRef,
  resolveIconRef,
} from "@uiuxengine/core";
import { iconDefaults } from "@uiuxengine/tokens";
import type { IconVariant, IconWeight } from "@uiuxicons/react";
import { IconChevronDown } from "@uiuxicons/react/icons/chevron-down";
import { IconSearch } from "@uiuxicons/react/icons/search";
import { IconSpinner } from "@uiuxicons/react/icons/spinner";
import { IconX } from "@uiuxicons/react/icons/x";
import {
  type ComponentType,
  createContext,
  type ReactNode,
  use,
  useCallback,
  useMemo,
} from "react";
import { warnOnce } from "./dev.ts";

/** Props the Engine passes to icon components. UI/UX Icons components accept them directly. */
export interface EngineIconProps {
  variant?: IconVariant;
  weight?: IconWeight;
  "aria-hidden"?: boolean;
  focusable?: "false";
}

export type IconComponent = ComponentType<EngineIconProps>;

/**
 * An icon passed to a component: a component such as `IconPlay`, a serializable `IconRef`, or an
 * icon id as shorthand for `{ type: "icon", id }`. References and ids resolve through the catalog.
 */
export type IconSource = IconComponent | IconRef | string;

/** Renders icons the catalog doesn't contain, for example from another icon library. */
export type IconResolver = (ref: ResolvedIconRef) => ReactNode | undefined;

interface IconCatalog {
  icons: Readonly<Record<string, IconComponent>>;
  resolve: IconResolver | undefined;
  defaults: { variant: string; weight: string };
}

const builtInIcons: Record<string, IconComponent> = {
  "chevron-down": IconChevronDown,
  spinner: IconSpinner,
  search: IconSearch,
  x: IconX,
};

const IconCatalogContext = createContext<IconCatalog>({
  icons: builtInIcons,
  resolve: undefined,
  defaults: iconDefaults(),
});

export interface IconCatalogProviderProps {
  /** Icon components by id. Merged over catalogs from enclosing providers. */
  icons?: Readonly<Record<string, IconComponent>>;
  /** Called for ids the catalog doesn't contain. */
  resolve?: IconResolver;
  /** Variant and weight for references that don't set them. Defaults to line and regular. */
  defaults?: { variant?: string; weight?: string };
  children: ReactNode;
}

export function IconCatalogProvider({
  icons,
  resolve,
  defaults,
  children,
}: IconCatalogProviderProps) {
  const parent = use(IconCatalogContext);
  const value = useMemo<IconCatalog>(
    () => ({
      icons: icons ? { ...parent.icons, ...icons } : parent.icons,
      resolve: resolve ? (ref) => resolve(ref) ?? parent.resolve?.(ref) : parent.resolve,
      defaults: { ...parent.defaults, ...defaults },
    }),
    [parent, icons, resolve, defaults],
  );
  return <IconCatalogContext value={value}>{children}</IconCatalogContext>;
}

const variants = new Set<string>(["line", "duotone", "solid"]);
const weights = new Set<string>(["light", "regular", "bold"]);

function iconProps(ref: ResolvedIconRef): EngineIconProps {
  const props: EngineIconProps = { "aria-hidden": true, focusable: "false" };
  if (variants.has(ref.variant)) props.variant = ref.variant as IconVariant;
  if (weights.has(ref.weight)) props.weight = ref.weight as IconWeight;
  return props;
}

export function isIconComponent(value: unknown): value is IconComponent {
  return (
    typeof value === "function" ||
    (typeof value === "object" && value !== null && "$$typeof" in value)
  );
}

/** Converts an icon source to the serializable form the contract validates. */
export function toIconRef(source: IconSource): IconRef {
  if (isIconComponent(source)) return { type: "icon", id: "component" };
  return typeof source === "string" ? { type: "icon", id: source } : source;
}

function renderIcon(source: IconSource | undefined, catalog: IconCatalog): ReactNode {
  if (source === undefined || source === null) return null;
  if (isIconComponent(source)) {
    const Component = source;
    return <Component {...iconProps(resolveIconRef(toIconRef(source), catalog.defaults))} />;
  }
  const ref = toIconRef(source);
  const problem = iconRefProblem(ref);
  if (problem) {
    warnOnce(`Ignoring an icon that ${problem}.`);
    return null;
  }
  const resolved = resolveIconRef(ref, catalog.defaults);
  const Component = Object.hasOwn(catalog.icons, resolved.id)
    ? catalog.icons[resolved.id]
    : undefined;
  if (Component) return <Component {...iconProps(resolved)} />;
  const custom = catalog.resolve?.(resolved);
  if (custom !== undefined && custom !== null) return custom;
  warnOnce(
    `Unknown icon "${resolved.id}". Pass a component, or register it with <IconCatalogProvider icons={{ ... }}> or a resolve function.`,
  );
  return null;
}

/** Returns whether the nearest catalog contains an icon id. Ids handled by `resolve` aren't included. */
export function useCatalogHasIcon(): (id: string) => boolean {
  const { icons } = use(IconCatalogContext);
  return useCallback((id) => Object.hasOwn(icons, id), [icons]);
}

/** Returns a function that renders icon sources with the nearest catalog. */
export function useIconRenderer(): (source: IconSource | undefined) => ReactNode {
  const catalog = use(IconCatalogContext);
  return (source) => renderIcon(source, catalog);
}
