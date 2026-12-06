import { Button } from "@uiuxengine/react";
import { DENSITIES, density, store, THEMES, theme, useSetting } from "../store.ts";
import { RESET_TOKENS, useStoredTokens } from "./token-store.ts";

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
  const chosenTheme = useSetting(theme);
  const chosenDensity = useSetting(density);
  const tokens = useStoredTokens();

  return (
    <div className="settings">
      <Choice
        label="Theme"
        options={THEMES}
        value={chosenTheme}
        onChange={(value) => store.set(theme, value)}
      />
      <Choice
        label="Density"
        options={DENSITIES}
        value={chosenDensity}
        onChange={(value) => store.set(density, value)}
      />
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
