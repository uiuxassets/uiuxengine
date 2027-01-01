import { IconCatalogProvider } from "@uiuxengine/react";
import { type ReactNode, useEffect } from "react";
import { icons } from "../icons.ts";
import { Code } from "./code.tsx";
import { Matrix } from "./matrix.tsx";
import { PageTabs } from "./page-tabs.tsx";
import { PanelSplitter } from "./panel-sizes.tsx";
import { Showcase } from "./showcase.tsx";
import { Sidebar } from "./sidebar.tsx";
import { SpecDemo } from "./spec.tsx";
import { TitleBar } from "./title-bar.tsx";
import { TokenEditor } from "./tokens.tsx";
import { Workbench } from "./workbench.tsx";

/**
 * The interactive parts of the pages. The build renders each to HTML, and the client hydrates
 * them with the same props, which are JSON.
 */
export const islands = {
  code: Code,
  matrix: Matrix,
  pageTabs: PageTabs,
  panelSplitter: PanelSplitter,
  showcase: Showcase,
  sidebar: Sidebar,
  spec: SpecDemo,
  titleBar: TitleBar,
  tokenEditor: TokenEditor,
  workbench: Workbench,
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
