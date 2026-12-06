import { ENGINE_VERSION } from "@uiuxengine/components";
import { type ModeSelection, TOKEN_OVERRIDES_FORMAT } from "@uiuxengine/tokens";
import { useEffect, useState } from "react";
import { loadStored, type StoredTokens, TOKENS_KEY } from "../workbench/overrides.ts";

const CHANGE = "uiuxengine:tokens";
const STYLE_ID = "token-overrides";

/** The address that clears saved overrides before the page paints, whatever they did. */
export const RESET_TOKENS = "?reset-tokens";

/**
 * Applies whole-site overrides before the page paints, or clears them for `?reset-tokens`. It
 * runs after the stylesheets, so its CSS follows the Engine's, and applies only what this Engine
 * version saved. The client checks what's stored again once it loads.
 */
export const APPLY_TOKENS = `try{var k="${TOKENS_KEY}",l=localStorage;if(/[?&]reset-tokens\\b/.test(location.search)){l.removeItem(k);history.replaceState(null,"",location.pathname+location.hash)}else{var s=JSON.parse(l.getItem(k)||"null");if(s&&s.format===${TOKEN_OVERRIDES_FORMAT}&&s.engine===${JSON.stringify(ENGINE_VERSION)}&&s.scope==="site"&&typeof s.css==="string"){var e=document.createElement("style");e.id="${STYLE_ID}";e.textContent=s.css;document.head.appendChild(e)}}}catch(e){}`;

let current: StoredTokens | undefined;
let notice: string | undefined;

/** Sets the whole-site CSS, last in the head so it follows the Engine's, or removes it. */
function applySite(stored: StoredTokens | undefined): void {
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

function write(stored: StoredTokens | undefined): void {
  try {
    if (stored) localStorage.setItem(TOKENS_KEY, JSON.stringify(stored));
    else localStorage.removeItem(TOKENS_KEY);
  } catch {
    // Private windows may refuse storage; the overrides then last for this page.
  }
}

/** Checks what's stored once per page load, and applies it to the whole site if it says so. */
export function initTokens(): void {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(TOKENS_KEY);
  } catch {
    // No storage, nothing saved.
  }
  const loaded = loadStored(raw, ENGINE_VERSION);
  current = loaded.stored;
  notice = loaded.notice;
  if (loaded.changed) write(current);
  applySite(current);
  window.addEventListener("storage", (event) => {
    if (event.key !== TOKENS_KEY) return;
    current = loadStored(event.newValue, ENGINE_VERSION).stored;
    applySite(current);
    window.dispatchEvent(new Event(CHANGE));
  });
}

/** Saves, applies and announces a change. `undefined` resets everything. */
export function saveTokens(stored: StoredTokens | undefined): void {
  current = stored;
  notice = undefined;
  write(stored);
  applySite(stored);
  window.dispatchEvent(new Event(CHANGE));
}

/** The saved overrides and the notice from checking them. Nothing while the page hydrates. */
export function useStoredTokens(): {
  stored: StoredTokens | undefined;
  notice: string | undefined;
} {
  const [state, setState] = useState<{ stored?: StoredTokens; notice?: string }>({});
  useEffect(() => {
    const update = () =>
      setState({ ...(current ? { stored: current } : {}), ...(notice ? { notice } : {}) });
    update();
    window.addEventListener(CHANGE, update);
    return () => window.removeEventListener(CHANGE, update);
  }, []);
  return { stored: state.stored, notice: state.notice };
}

function pageModes(): ModeSelection {
  const root = document.documentElement;
  const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  return {
    theme: root.dataset.theme ?? (dark ? "dark" : "light"),
    density: root.dataset.density ?? "standard",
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
      attributeFilter: ["data-theme", "data-density"],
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
