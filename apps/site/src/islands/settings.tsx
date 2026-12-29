import {
  Button,
  type IconComponent,
  Menu,
  MenuItem,
  Segment,
  SegmentedControl,
} from "@uiuxengine/react";
import { IconPanelBottom } from "@uiuxicons/react/icons/panel-bottom";
import { IconPanelRight } from "@uiuxicons/react/icons/panel-right";
import { IconSidebar } from "@uiuxicons/react/icons/sidebar";
import { useState } from "react";
import {
  COLOR_MODES,
  colorMode,
  DENSITIES,
  density,
  layout,
  PANELS,
  type Panel,
  store,
  useSetting,
} from "../store.ts";
import {
  measurePanel,
  PANEL_IDS,
  type PanelExtent,
  resetPanelSizes,
  SIZE_STEP,
  setPanelSize,
} from "./panel-sizes.tsx";
import { RESET_TOKENS, useStoredTokens } from "./token-store.ts";

/** A panel in the top bar: its toggle, and whether the page lets a person resize it. */
export interface PagePanel {
  panel: Panel;
  label: string;
  resizable?: boolean;
}

const PANEL_ICONS: Readonly<Record<Panel, IconComponent>> = {
  sidebar: IconSidebar,
  inspector: IconPanelRight,
  bottom: IconPanelBottom,
};

/** A setting with a few values, as a segmented control named by its label. */
function Choice<T extends string>(props: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <SegmentedControl
      accessibleLabel={props.label}
      value={props.value}
      onValueChange={({ value }) => {
        const chosen = props.options.find((option) => option === value);
        if (chosen) props.onChange(chosen);
      }}
    >
      {props.options.map((option) => (
        <Segment
          key={option}
          value={option}
          label={option.charAt(0).toUpperCase() + option.slice(1)}
        />
      ))}
    </SegmentedControl>
  );
}

/** Buttons that collapse and expand the page's panels, and remember it. */
function PanelToggles({ panels }: { panels: readonly PagePanel[] }) {
  const { panels: open } = useSetting(layout);
  if (panels.length === 0) return null;
  return (
    <fieldset className="choice panel-toggles needs-script">
      <legend className="sr-only">Panels</legend>
      {panels.map(({ panel, label }) => (
        <Button
          key={panel}
          className={`panel-toggle panel-toggle-${panel}`}
          icon={PANEL_ICONS[panel]}
          label={label}
          aria-expanded={open[panel]}
          aria-controls={PANEL_IDS[panel]}
          onPress={() =>
            store.set(layout, {
              ...store.get(layout),
              panels: { ...store.get(layout).panels, [panel]: !open[panel] },
            })
          }
        />
      ))}
    </fieldset>
  );
}

const SIZE_ITEMS: readonly { panel: Panel; by: 1 | -1; label: string }[] = [
  { panel: "sidebar", by: 1, label: "Wider sidebar" },
  { panel: "sidebar", by: -1, label: "Narrower sidebar" },
  { panel: "inspector", by: 1, label: "Wider inspector" },
  { panel: "inspector", by: -1, label: "Narrower inspector" },
  { panel: "bottom", by: 1, label: "Taller output" },
  { panel: "bottom", by: -1, label: "Shorter output" },
];

const RESET_SIZES = "reset";

/**
 * Resizes the panels with single presses, the alternative to dragging their Splitters (WCAG
 * 2.5.7, ADR 0049). Each item moves a panel by `SIZE_STEP` from the size it has, within its
 * bounds, and is disabled where the panel isn't shown or is already at that bound.
 */
function SizesMenu({ panels }: { panels: readonly PagePanel[] }) {
  const { sizes } = useSetting(layout);
  const [extents, setExtents] = useState<Partial<Record<Panel, PanelExtent | null>>>({});
  const items = SIZE_ITEMS.filter((item) =>
    panels.some(({ panel, resizable }) => panel === item.panel && resizable),
  );
  if (items.length === 0) return null;
  const itemValue = (item: (typeof SIZE_ITEMS)[number]) =>
    `${item.panel}${item.by > 0 ? "+" : "-"}`;
  const atBound = (item: (typeof SIZE_ITEMS)[number], extent: PanelExtent) =>
    item.by > 0 ? extent.size >= extent.max : extent.size <= extent.min;
  // Measured as the trigger is pressed, so the menu opens with its items up to date.
  const measure = () =>
    setExtents(Object.fromEntries(PANELS.map((panel) => [panel, measurePanel(panel)])));
  return (
    <Menu
      className="panel-sizes needs-script"
      label="Sizes"
      onPointerDownCapture={measure}
      onKeyDownCapture={measure}
      onOpenChange={({ open }) => {
        if (open) measure();
      }}
      onItemPress={({ value }) => {
        if (value === RESET_SIZES) return resetPanelSizes();
        const item = items.find((candidate) => itemValue(candidate) === value);
        const extent = item && measurePanel(item.panel);
        if (!item || !extent) return;
        const next = extent.size + item.by * SIZE_STEP;
        setPanelSize(item.panel, Math.min(Math.max(next, extent.min), extent.max));
      }}
    >
      {items.map((item) => {
        const extent = extents[item.panel];
        return (
          <MenuItem
            key={itemValue(item)}
            value={itemValue(item)}
            label={item.label}
            disabled={!extent || atBound(item, extent)}
          />
        );
      })}
      <MenuItem
        value={RESET_SIZES}
        label="Reset sizes"
        disabled={PANELS.every((panel) => sizes[panel] === null)}
      />
    </Menu>
  );
}

/**
 * The top bar's controls: the color mode and density switches, which set attributes on the root
 * element as an app would, and the toggles of the panels the page has, with their sizes.
 */
export function Settings({ panels }: { panels: readonly PagePanel[] }) {
  const chosenMode = useSetting(colorMode);
  const chosenDensity = useSetting(density);
  const tokens = useStoredTokens();

  return (
    <div className="settings">
      <PanelToggles panels={panels} />
      <SizesMenu panels={panels} />
      <Choice
        label="Color mode"
        options={COLOR_MODES}
        value={chosenMode}
        onChange={(value) => store.set(colorMode, value)}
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
            <a href={RESET_TOKENS}>
              {tokens.stored.scope === "site" ? "Reset site tokens" : "Reset preview tokens"}
            </a>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
