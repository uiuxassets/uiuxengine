import "@uiuxengine/react/styles.css";
import "./engine/engine.css";
import "./site.css";
import { createElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { type IslandName, IslandRoot, islands } from "./islands/index.tsx";

for (const element of document.querySelectorAll<HTMLElement>("[data-island]")) {
  const name = element.dataset.island as IslandName;
  const component = islands[name] as React.FC<object> | undefined;
  if (!component) continue;
  const props = JSON.parse(element.dataset.props ?? "{}") as object;
  hydrateRoot(element, <IslandRoot>{createElement(component, props)}</IslandRoot>, {
    identifierPrefix: element.dataset.prefix ?? "",
  });
}
