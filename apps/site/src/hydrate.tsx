import { createElement } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderedCode } from "./islands/code.tsx";
import { renderedContent } from "./islands/content.tsx";
import { type IslandName, IslandRoot, islands } from "./islands/index.tsx";

/** What an island reads from its HTML, because its props don't repeat it. */
const RENDERED: Partial<Record<IslandName, (island: Element) => object>> = {
  code: renderedCode,
  tokenEditor: (island) => ({ content: renderedContent(island) }),
  workbench: (island) => ({ content: renderedContent(island) }),
};

let pending = 0;

/** Marks the document while every island in it has hydrated, for tests that wait for it. */
function settle(change: number): void {
  pending += change;
  if (pending > 0) delete document.documentElement.dataset.hydrated;
  else document.documentElement.dataset.hydrated = "true";
}

/** Hydrates the islands in a part of the document, outer ones first. */
export function hydrateIslands(container: ParentNode): Root[] {
  const elements = [...container.querySelectorAll<HTMLElement>("[data-island]")];
  settle(elements.length);
  // What an island reads is read before any island inside it can change it.
  const found = elements.map((element) => {
    const name = element.dataset.island as IslandName;
    const sent = JSON.parse(element.dataset.props ?? "{}") as object;
    return { element, name, props: { ...sent, ...RENDERED[name]?.(element) } };
  });
  return found.map(({ element, name, props }) =>
    hydrateRoot(
      element,
      <IslandRoot
        onHydrated={() => {
          // An island's controls that need script show once their handlers are ready.
          element.dataset.ready = "true";
          settle(-1);
        }}
      >
        {createElement(islands[name] as React.FC<object>, props)}
      </IslandRoot>,
      { identifierPrefix: element.dataset.prefix ?? "" },
    ),
  );
}
