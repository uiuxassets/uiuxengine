import "@uiuxengine/react/styles.css";
import "./uiuxengine/uiuxengine.css";
import "./shell.css";
import "./site.css";
import { hydrateIslands } from "./hydrate.tsx";
import { initTokens } from "./islands/token-store.ts";
import { applySettings, followOtherTabs } from "./store.ts";
import { startPages } from "./tabs/pages.ts";

followOtherTabs();
applySettings();
initTokens();

startPages(hydrateIslands);
for (const part of document.querySelectorAll(".shell > :not([data-page])")) hydrateIslands(part);
