import { ENGINE_VERSION } from "@uiuxengine/components";
import { type ModeSelection, TOKEN_OVERRIDES_VERSION } from "@uiuxengine/tokens";
import { useEffect, useState } from "react";
import { type Setting, store, useSetting } from "../store.ts";
import { loadStored, type StoredTokens, TOKENS_KEY } from "../workbench/overrides.ts";

/**
 * Marks the adopted stylesheet that holds whole-site overrides. It is a constructed stylesheet,
 * not a `<style>` element, since the site's content security policy allows no inline styles.
 */
export const TOKEN_SHEET = "uiuxTokens";

type TokenSheet = CSSStyleSheet & { [TOKEN_SHEET]?: true };

/** The address that clears saved overrides before the page paints, whatever they did. */
export const RESET_TOKENS = "?reset-tokens";

/**
 * Applies whole-site overrides before the page paints, or clears them for `?reset-tokens`.
 * Adopted stylesheets follow the document's, so its CSS follows the Engine's. It applies only what
 * this Engine version saved, and the client checks what's stored again once it loads.
 */
export const APPLY_TOKENS = `try{var k="${TOKENS_KEY}",l=localStorage;if(/[?&]reset-tokens\\b/.test(location.search)){l.removeItem(k);history.replaceState(null,"",location.pathname+location.hash)}else{var s=JSON.parse(l.getItem(k)||"null");if(s&&s.tokenOverridesVersion===${TOKEN_OVERRIDES_VERSION}&&s.engineVersion===${JSON.stringify(ENGINE_VERSION)}&&s.scope==="site"&&typeof s.css==="string"){var c=new CSSStyleSheet();c.replaceSync(s.css);c.${TOKEN_SHEET}=true;document.adoptedStyleSheets=document.adoptedStyleSheets.concat(c)}}}catch(e){}`;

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

/** Sets the whole-site CSS in the sheet `APPLY_TOKENS` adopted, or a new one, or removes it. */
function applySite(): void {
  const { stored } = store.get(tokens);
  const sheets = document.adoptedStyleSheets as TokenSheet[];
  const existing = sheets.find((sheet) => sheet[TOKEN_SHEET]);
  if (stored?.scope !== "site") {
    if (existing) document.adoptedStyleSheets = sheets.filter((sheet) => sheet !== existing);
    return;
  }
  const sheet: TokenSheet = existing ?? new CSSStyleSheet();
  sheet.replaceSync(stored.css);
  if (!existing) {
    sheet[TOKEN_SHEET] = true;
    document.adoptedStyleSheets = [...sheets, sheet];
  }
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
    "color-mode": root.dataset.uiuxColorMode ?? (dark ? "dark" : "light"),
    density: root.dataset.uiuxDensity ?? "standard",
  };
}

/** The color mode and density the page shows, following the switches and the system. */
export function usePageModes(): ModeSelection {
  const [modes, setModes] = useState<ModeSelection>({
    "color-mode": "light",
    density: "standard",
  });
  useEffect(() => {
    const update = () => setModes(pageModes());
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-uiux-color-mode", "data-uiux-density"],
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
