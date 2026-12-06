import { Button, type IconComponent } from "@uiuxengine/react";
import { IconPanelBottom } from "@uiuxicons/react/icons/panel-bottom";
import { IconPanelRight } from "@uiuxicons/react/icons/panel-right";
import { IconSidebar } from "@uiuxicons/react/icons/sidebar";
import {
  DENSITIES,
  density,
  layout,
  type Panel,
  store,
  THEMES,
  theme,
  useSetting,
} from "../store.ts";
import { RESET_TOKENS, useStoredTokens } from "./token-store.ts";

/** The element each panel toggle controls. */
export const PANEL_IDS: Readonly<Record<Panel, string>> = {
  sidebar: "sidebar",
  inspector: "inspector",
  bottom: "bottom-panel",
};

const PANEL_ICONS: Readonly<Record<Panel, IconComponent>> = {
  sidebar: IconSidebar,
  inspector: IconPanelRight,
  bottom: IconPanelBottom,
};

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

/** Buttons that collapse and expand the page's panels, and remember it. */
function PanelToggles({ panels }: { panels: readonly { panel: Panel; label: string }[] }) {
  const { panels: open } = useSetting(layout);
  if (panels.length === 0) return null;
  return (
    <fieldset className="choice panel-toggles needs-script">
      <legend className="sr-only">Panels</legend>
      {panels.map(({ panel, label }) => (
        <Button
          key={panel}
          size="sm"
          variant="ghost"
          className={`panel-toggle panel-toggle-${panel}`}
          leadingIcon={PANEL_ICONS[panel]}
          label={label}
          aria-expanded={open[panel]}
          aria-controls={PANEL_IDS[panel]}
          onPress={() =>
            store.set(layout, { panels: { ...store.get(layout).panels, [panel]: !open[panel] } })
          }
        />
      ))}
    </fieldset>
  );
}

/**
 * The top bar's controls: the theme and density switches, which set attributes on the root
 * element as an app would, and the toggles of the panels the page has.
 */
export function Settings({ panels }: { panels: readonly { panel: Panel; label: string }[] }) {
  const chosenTheme = useSetting(theme);
  const chosenDensity = useSetting(density);
  const tokens = useStoredTokens();

  return (
    <div className="settings">
      <PanelToggles panels={panels} />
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
