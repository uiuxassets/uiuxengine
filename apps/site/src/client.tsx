import "@uiuxengine/react/styles.css";
import "./uiuxengine/uiuxengine.css";
import "./site.css";
import { createElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderedCode } from "./islands/code.tsx";
import { type IslandName, IslandRoot, islands } from "./islands/index.tsx";
import { initTokens } from "./islands/token-store.ts";
import { applySettings, followOtherTabs } from "./store.ts";

followOtherTabs();
applySettings();
initTokens();

const elements = [...document.querySelectorAll<HTMLElement>("[data-island]")];
let pending = elements.length;

/** Marks the page once every island has hydrated, for styles and tests that wait for it. */
function markHydrated(): void {
  pending -= 1;
  if (pending <= 0) document.documentElement.dataset.hydrated = "true";
}

if (elements.length === 0) markHydrated();
for (const element of elements) {
  const name = element.dataset.island as IslandName;
  const component = islands[name] as React.FC<object> | undefined;
  if (!component) {
    markHydrated();
    continue;
  }
  const props = {
    ...(JSON.parse(element.dataset.props ?? "{}") as object),
    ...(name === "code" ? renderedCode(element) : {}),
  };
  // An island's controls that need script show once their handlers are ready (see site.css).
  const ready = () => {
    element.dataset.ready = "true";
    markHydrated();
  };
  hydrateRoot(
    element,
    <IslandRoot onHydrated={ready}>{createElement(component, props)}</IslandRoot>,
    { identifierPrefix: element.dataset.prefix ?? "" },
  );
}
