import { DocumentTab, DocumentTabList, Popover, Search, SearchField } from "@uiuxengine/react";
import { IconPlus } from "@uiuxicons/react/icons/plus";
import { useRef, useState } from "react";
import { searchEntries } from "../search.ts";
import {
  addPage,
  closePage,
  keepPage,
  type ShellStart,
  type ShellState,
  showPage,
  useShell,
} from "../tabs/shell.ts";
import { loadSearch, Results, useSearchIndex } from "./search.tsx";

/** Finds a page that isn't open, and opens it in a kept tab after the one that is shown. */
function AddPage({ tabs, root }: Pick<ShellState, "tabs" | "root">) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const { entries } = useSearchIndex();
  const pages = entries.filter(
    ({ kind, path }) => kind === "page" && !tabs.tabs.some((tab) => tab.path === path),
  );
  return (
    <Popover
      icon={IconPlus}
      accessibleLabel="Open a page"
      variant="ghost"
      size="sm"
      open={open}
      onOpenChange={({ open: next }) => {
        if (next) {
          setText("");
          void loadSearch(root);
        }
        setOpen(next);
      }}
    >
      <Search
        value={text}
        onValueChange={({ value }) => {
          setText(value);
          void loadSearch(root);
        }}
      >
        <SearchField accessibleLabel="Find a page" placeholder="Find a page" />
        <div className="page-results">
          <Results
            label="Pages"
            entries={text.trim() === "" ? pages : searchEntries(pages, text)}
            root={root}
            onChoose={({ path }) => {
              setOpen(false);
              addPage(path);
            }}
          />
        </div>
      </Search>
    </Popover>
  );
}

/**
 * The open pages over the canvas (ADR 0069). It says which page is shown to assistive technology,
 * because showing one loads no document that a screen reader would announce.
 */
export function PageTabs({ start }: { start: ShellStart }) {
  const { page, tabs, root } = useShell(start);
  const moved = useRef(false);
  if (page.path !== start.page.path) moved.current = true;
  return (
    <>
      <DocumentTabList
        accessibleLabel="Open pages"
        value={tabs.active}
        onValueChange={({ value }) => {
          if (value) showPage(value);
        }}
        onTabKeep={({ value }) => keepPage(value)}
        onTabClose={({ value }) => closePage(value)}
        action={<AddPage tabs={tabs} root={root} />}
      >
        {tabs.tabs.map(({ path, title }) => (
          <DocumentTab key={path} value={path} label={title} preview={path === tabs.preview} />
        ))}
      </DocumentTabList>
      <p className="sr-only" role="status">
        {moved.current ? `${page.title}, page` : ""}
      </p>
    </>
  );
}
