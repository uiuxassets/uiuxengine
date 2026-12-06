import { Button } from "@uiuxengine/react";
import { useEffect, useState } from "react";
import { RESET_TOKENS, useStoredTokens } from "./token-store.ts";

const THEMES = ["system", "light", "dark"] as const;
const DENSITIES = ["compact", "standard", "comfortable"] as const;

/** Keys in localStorage, also read by the script in each page's head before it paints. */
export const THEME_KEY = "uiuxengine.theme";
export const DENSITY_KEY = "uiuxengine.density";

/** Applies the saved theme and density before the page paints. Inlined into every page's head. */
export const APPLY_SETTINGS = `try{var t=localStorage.getItem("${THEME_KEY}"),d=localStorage.getItem("${DENSITY_KEY}"),r=document.documentElement;if(t==="light"||t==="dark")r.dataset.theme=t;if(d==="compact"||d==="comfortable")r.dataset.density=d}catch(e){}`;

function stored<T extends string>(key: string, options: readonly T[], fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return options.find((option) => option === value) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: string, fallback: string): void {
  try {
    if (value === fallback) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Private windows may refuse storage; the setting then lasts for this page.
  }
}

function Choice<T extends string>(props: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="choice">
      <legend>{props.label}</legend>
      {props.options.map((option) => (
        <Button
          key={option}
          size="sm"
          variant={option === props.value ? "secondary" : "ghost"}
          aria-pressed={option === props.value}
          label={option}
          onPress={() => props.onChange(option)}
        />
      ))}
    </fieldset>
  );
}

/** The theme and density switches. Both set attributes on the root element, as an app would. */
export function Settings() {
  const [theme, setTheme] = useState<(typeof THEMES)[number]>("system");
  const [density, setDensity] = useState<(typeof DENSITIES)[number]>("standard");
  const tokens = useStoredTokens();

  useEffect(() => {
    setTheme(stored(THEME_KEY, THEMES, "system"));
    setDensity(stored(DENSITY_KEY, DENSITIES, "standard"));
  }, []);

  const changeTheme = (value: (typeof THEMES)[number]) => {
    setTheme(value);
    save(THEME_KEY, value, "system");
    if (value === "system") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = value;
  };
  const changeDensity = (value: (typeof DENSITIES)[number]) => {
    setDensity(value);
    save(DENSITY_KEY, value, "standard");
    if (value === "standard") delete document.documentElement.dataset.density;
    else document.documentElement.dataset.density = value;
  };

  return (
    <div className="settings">
      <Choice label="Theme" options={THEMES} value={theme} onChange={changeTheme} />
      <Choice label="Density" options={DENSITIES} value={density} onChange={changeDensity} />
      {tokens.stored || tokens.notice ? (
        <p className="settings-tokens" role="status">
          {tokens.notice ? <span>{tokens.notice} </span> : null}
          {tokens.stored ? (
            <a
              href={RESET_TOKENS}
              title={
                tokens.stored.scope === "site"
                  ? "Token overrides apply to the whole site"
                  : "Token overrides apply to previews"
              }
            >
              Reset tokens
            </a>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
