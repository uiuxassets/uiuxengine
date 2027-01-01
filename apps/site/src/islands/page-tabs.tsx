import { DocumentTab, DocumentTabList } from "@uiuxengine/react";
import { useRef } from "react";
import { closePage, keepPage, type ShellStart, showPage, useShell } from "../tabs/shell.ts";

/**
 * The open pages over the canvas (ADR 0069). It says which page is shown to assistive technology,
 * because showing one loads no document that a screen reader would announce.
 */
export function PageTabs({ start }: { start: ShellStart }) {
  const { page, tabs } = useShell(start);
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
