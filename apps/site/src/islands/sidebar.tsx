import { Nav, NavGroup, NavItem, Panel, Search, SearchField } from "@uiuxengine/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { searchEntries } from "../search.ts";
import { type SectionLists, sectionOf } from "../site.ts";
import { DOCKED, layout, store } from "../store.ts";
import { type ShellStart, shellLink, useShell } from "../tabs/shell.ts";
import { PANEL_IDS, PanelSplitter } from "./panel-sizes.tsx";
import { loadSearch, Results, sections, useSearchIndex } from "./search.tsx";
import { Modes } from "./title-bar.tsx";

/** The event that asks the script in `document.tsx` to restore where the list was scrolled to. */
export const RESTORE_LIST = "restore-list";

const sidebarElement = () => document.getElementById(PANEL_IDS.sidebar);

/** In one column the sidebar is a popover, which a link closes: what it goes to is under it. */
function closeMenu() {
  const sidebar = sidebarElement();
  if (sidebar?.matches(":popover-open")) sidebar.hidePopover();
}

/** Opens the sidebar where it's closed, docked or not. */
function openSidebar() {
  const sidebar = sidebarElement();
  if (!matchMedia(DOCKED).matches) {
    if (!sidebar?.matches(":popover-open")) sidebar?.showPopover();
    return;
  }
  const current = store.get(layout);
  if (!current.panels.sidebar) {
    store.set(layout, { ...current, panels: { ...current.panels, sidebar: true } });
  }
}

/** Ctrl or Cmd with K goes to the search from anywhere but a modal dialog. */
function useSearchShortcut(focus: () => void) {
  const latest = useRef(focus);
  latest.current = focus;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
      if (event.shiftKey || event.altKey || event.defaultPrevented) return;
      if (document.querySelector("dialog:modal")) return;
      event.preventDefault();
      latest.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}

/**
 * Where a person goes (ADR 0069): the search, the sections as icons, and beside them the pages of
 * the section that is shown, or what the search found.
 */
export function Sidebar({ start, lists }: { start: ShellStart; lists: SectionLists }) {
  const { page, root } = useShell(start);
  const [text, setText] = useState("");
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const { entries } = useSearchIndex();
  const field = useRef<HTMLInputElement>(null);
  const section = sectionOf(page.path);
  const searching = text.trim() !== "";

  useSearchShortcut(() => {
    openSidebar();
    field.current?.focus();
    field.current?.select();
  });

  // The HTML's own script did it for the page that was loaded.
  const listed = useRef(`${page.path} ${searching}`);
  useLayoutEffect(() => {
    const now = `${page.path} ${searching}`;
    if (listed.current === now) return;
    listed.current = now;
    sidebarElement()?.dispatchEvent(new Event(RESTORE_LIST));
  }, [page.path, searching]);

  const link = (path: string, current: boolean) => ({
    href: shellLink(root, path),
    current,
    onClick: closeMenu,
  });
  const names = sections.map(({ path, title, icon }) => (
    <NavItem key={path} label={title} icon={icon} {...link(path, path === section)} />
  ));
  // A page at no address of the site, such as the 404 page, has the first section's list.
  const shown = section ?? "/";
  const title = sections.find(({ path }) => path === shown)?.title ?? "";
  return (
    <>
      <Search
        value={text}
        onValueChange={({ value }) => {
          setText(value);
          void loadSearch(root);
        }}
      >
        <div className="sidebar" {...(searching ? { "data-searching": "" } : {})}>
          <div className="sidebar-modes">
            <Modes />
          </div>
          <div className="sidebar-search">
            <SearchField
              ref={field}
              size="sm"
              accessibleLabel="Search the site"
              placeholder="Search"
              aria-keyshortcuts="Meta+K Control+K"
              onFocus={() => void loadSearch(root)}
            />
          </div>
          {/* Both are in the HTML and CSS shows one, so the setting applies before the page paints. */}
          <div className="sidebar-sections">
            <Nav accessibleLabel="Sections" iconOnly className="sidebar-icons">
              {names}
            </Nav>
            <Nav accessibleLabel="Sections" className="sidebar-labels">
              {names}
            </Nav>
          </div>
          {searching ? (
            <div className="sidebar-list">
              <Panel padding="sm">
                <Results
                  label="Results"
                  entries={searchEntries(entries, text)}
                  root={root}
                  narrow
                />
              </Panel>
            </div>
          ) : (
            <div className="sidebar-list" key={shown} data-section={shown}>
              <Panel padding="sm">
                <Nav accessibleLabel={title}>
                  {(lists[shown] ?? []).flatMap(({ title: group, entries }) => {
                    const items = entries.map((entry) => (
                      <NavItem
                        key={entry.path}
                        label={entry.title}
                        {...link(entry.path, entry.path === page.path)}
                      />
                    ));
                    if (group === undefined) return items;
                    return (
                      <NavGroup
                        key={group}
                        label={group}
                        open={!closed.has(group)}
                        onOpenChange={({ open }) => {
                          const next = new Set(closed);
                          if (open) next.delete(group);
                          else next.add(group);
                          setClosed(next);
                        }}
                      >
                        {items}
                      </NavGroup>
                    );
                  })}
                </Nav>
              </Panel>
            </div>
          )}
        </div>
      </Search>
      <PanelSplitter panel="sidebar" />
    </>
  );
}
