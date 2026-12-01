import { IconCatalogProvider } from "@uiuxengine/react";
import { IconChevronDown } from "@uiuxicons/react/icons/chevron-down";
import { IconEnvelope } from "@uiuxicons/react/icons/envelope";
import { IconFilter } from "@uiuxicons/react/icons/filter";
import { IconInbox } from "@uiuxicons/react/icons/inbox";
import { IconPlay } from "@uiuxicons/react/icons/play";
import { IconPlus } from "@uiuxicons/react/icons/plus";
import { IconSearch } from "@uiuxicons/react/icons/search";
import { type ReactNode, useEffect } from "react";
import { CopyButton } from "./copy.tsx";
import { Matrix } from "./matrix.tsx";
import { Settings } from "./settings.tsx";
import { Showcase } from "./showcase.tsx";
import { SpecDemo } from "./spec.tsx";

/** The icons specs and previews on the site may use: the host's approved catalog. */
const icons = {
  "chevron-down": IconChevronDown,
  envelope: IconEnvelope,
  filter: IconFilter,
  inbox: IconInbox,
  play: IconPlay,
  plus: IconPlus,
  search: IconSearch,
};

/**
 * The interactive parts of the pages. The build renders each to HTML, and the client hydrates
 * them with the same props, which are JSON.
 */
export const islands = {
  copy: CopyButton,
  matrix: Matrix,
  settings: Settings,
  showcase: Showcase,
  spec: SpecDemo,
} as const;

export type IslandName = keyof typeof islands;
type PropsOf<C> = C extends () => unknown
  ? Record<string, never>
  : C extends (props: infer P) => unknown
    ? P
    : never;

export type IslandProps<N extends IslandName> = PropsOf<(typeof islands)[N]>;

/** What every island renders in. `onHydrated` runs in the browser, once the island hydrated. */
export function IslandRoot({
  children,
  onHydrated,
}: {
  children: ReactNode;
  onHydrated?: () => void;
}) {
  useEffect(() => onHydrated?.(), [onHydrated]);
  return <IconCatalogProvider icons={icons}>{children}</IconCatalogProvider>;
}
