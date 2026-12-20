import { ENGINE_VERSION } from "@uiuxengine/components";
import { type ModeSelection, TOKEN_OVERRIDES_FORMAT } from "@uiuxengine/tokens";
import { useEffect, useState } from "react";
import { type Setting, store, useSetting } from "../store.ts";
import { loadStored, type StoredTokens, TOKENS_KEY } from "../workbench/overrides.ts";

const STYLE_ID = "token-overrides";

/** The address that clears saved overrides before the page paints, whatever they did. */
export const RESET_TOKENS = "?reset-tokens";

/**
 * Applies whole-site overrides before the page paints, or clears them for `?reset-tokens`. It
 * runs after the stylesheets, so its CSS follows the Engine's, and applies only what this Engine
 * version saved. The client checks what's stored again once it loads.
 */
export const APPLY_TOKENS = `try{var k="${TOKENS_KEY}",l=localStorage;if(/[?&]reset-tokens\\b/.test(location.search)){l.removeItem(k);history.replaceState(null,"",location.pathname+location.hash)}else{var s=JSON.parse(l.getItem(k)||"null");if(s&&s.format===${TOKEN_OVERRIDES_FORMAT}&&s.engine===${JSON.stringify(ENGINE_VERSION)}&&s.scope==="site"&&typeof s.css==="string"){var e=document.createElement("style");e.id="${STYLE_ID}";e.textContent=s.css;document.head.appendChild(e)}}}catch(e){}`;

export interface LoadedTokens {
  stored?: StoredTokens;
  /** Why what was saved was changed or cleared when it was read. */
  notice?: string;
}

/** The saved overrides, checked against this Engine version whenever they're read. */
export const tokens: Setting<LoadedTokens> = {
  key: TOKENS_KEY,
  fallback: {},
  parse(raw) {
    const { stored, notice } = loadStored(raw, ENGINE_VERSION);
    return { ...(stored ? { stored } : {}), ...(notice ? { notice } : {}) };
  },
  serialize: (value) => (value.stored ? JSON.stringify(value.stored) : ""),
};

/** Sets the whole-site CSS, last in the head so it follows the Engine's, or removes it. */
function applySite(): void {
  const { stored } = store.get(tokens);
  const existing = document.getElementById(STYLE_ID);
  if (stored?.scope !== "site") {
    existing?.remove();
    return;
  }
  const style = existing ?? document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = stored.css;
  document.head.append(style);
}

/** Applies what's saved to the whole site if it says so, now and whenever it changes. */
export function initTokens(): void {
  applySite();
  store.subscribe(tokens, applySite);
}

/** Saves and applies a change. `undefined` resets everything. */
export function saveTokens(stored: StoredTokens | undefined): void {
  store.set(tokens, stored ? { stored } : {});
}

/** The saved overrides and the notice from checking them. Nothing while the page hydrates. */
export function useStoredTokens(): LoadedTokens {
  return useSetting(tokens);
}

function pageModes(): ModeSelection {
  const root = document.documentElement;
  const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  return {
    theme: root.dataset.uiuxTheme ?? (dark ? "dark" : "light"),
    density: root.dataset.uiuxDensity ?? "standard",
  };
}

/** The theme and density the page shows, following the switches and the system. */
export function usePageModes(): ModeSelection {
  const [modes, setModes] = useState<ModeSelection>({ theme: "light", density: "standard" });
  useEffect(() => {
    const update = () => setModes(pageModes());
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-uiux-theme", "data-uiux-density"],
    });
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", update);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
    };
  }, []);
  return modes;
}
