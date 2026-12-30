import { IconCatalogProvider } from "@uiuxengine/react";
import { type ReactNode, useEffect } from "react";
import { icons } from "../icons.ts";
import { CopyButton } from "./copy.tsx";
import { Matrix } from "./matrix.tsx";
import { PanelSplitter } from "./panel-sizes.tsx";
import { ProItem } from "./pro-item.tsx";
import { Settings } from "./settings.tsx";
import { Showcase } from "./showcase.tsx";
import { SignIn } from "./sign-in.tsx";
import { SpecDemo } from "./spec.tsx";
import { TokenEditor } from "./tokens.tsx";
import { Workbench } from "./workbench.tsx";

/**
 * The interactive parts of the pages. The build renders each to HTML, and the client hydrates
 * them with the same props, which are JSON.
 */
export const islands = {
  copy: CopyButton,
  matrix: Matrix,
  panelSplitter: PanelSplitter,
  proItem: ProItem,
  settings: Settings,
  showcase: Showcase,
  signIn: SignIn,
  spec: SpecDemo,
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
