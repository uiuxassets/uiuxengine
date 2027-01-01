import { type IconComponent, Nav, NavGroup, NavItem, Panel } from "@uiuxengine/react";
import { IconBookOpen } from "@uiuxicons/react/icons/book-open";
import { IconClock } from "@uiuxicons/react/icons/clock";
import { IconCube } from "@uiuxicons/react/icons/cube";
import { IconHouse } from "@uiuxicons/react/icons/house";
import { IconLayers } from "@uiuxicons/react/icons/layers";
import { IconPalette } from "@uiuxicons/react/icons/palette";
import { type NavGroup as Group, SECTIONS } from "../site.ts";
import { type ShellStart, shellLink, useShell } from "../tabs/shell.ts";
import { PanelSplitter } from "./panel-sizes.tsx";
import { Modes } from "./title-bar.tsx";

const ICONS: Readonly<Record<(typeof SECTIONS)[number]["icon"], IconComponent>> = {
  house: IconHouse,
  "book-open": IconBookOpen,
  cube: IconCube,
  layers: IconLayers,
  palette: IconPalette,
  clock: IconClock,
};

/** Every page of the site: the sections' own, and then the others in groups. */
export function Sidebar({ start, groups }: { start: ShellStart; groups: readonly Group[] }) {
  const { page, root } = useShell(start);
  const link = (path: string) => ({
    href: shellLink(root, path),
    current: path === page.path,
  });
  return (
    <>
      <Panel padding="sm">
        <div className="sidebar-modes">
          <Modes />
        </div>
        <Nav accessibleLabel="Site">
          {SECTIONS.map(({ path, title, icon }) => (
            <NavItem key={path} label={title} icon={ICONS[icon]} {...link(path)} />
          ))}
          {groups.map(({ title, entries }) => (
            <NavGroup key={title} label={title}>
              {entries.map((entry) => (
                <NavItem key={entry.path} label={entry.title} {...link(entry.path)} />
              ))}
            </NavGroup>
          ))}
        </Nav>
      </Panel>
      <PanelSplitter panel="sidebar" />
    </>
  );
}
