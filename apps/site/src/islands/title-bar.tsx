import {
  Bar,
  Button,
  type IconComponent,
  Menu,
  MenuItem,
  Segment,
  SegmentedControl,
  Text,
  Tooltip,
} from "@uiuxengine/react";
import { IconMenu } from "@uiuxicons/react/icons/menu";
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
  ROOM_FOR_LABELS,
  sectionLabels,
  store,
  useSetting,
} from "../store.ts";
import { type ShellStart, useShell } from "../tabs/shell.ts";
import {
  measurePanel,
  PANEL_IDS,
  type PanelExtent,
  resetPanelSizes,
  SIZE_STEP,
  setPanelSize,
} from "./panel-sizes.tsx";
import { SignIn } from "./sign-in.tsx";
import { RESET_TOKENS, useStoredTokens } from "./token-store.ts";

const PANEL_LABELS: Readonly<Record<Panel, { label: string; icon: IconComponent }>> = {
  sidebar: { label: "Sidebar", icon: IconSidebar },
  inspector: { label: "Inspector", icon: IconPanelRight },
  bottom: { label: "Output", icon: IconPanelBottom },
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
      size="sm"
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

/**
 * The color mode and density switches, which set attributes on the root element as an app would.
 * They're in the title bar, and in the navigation where the title bar has no room for them.
 */
export function Modes() {
  const chosenMode = useSetting(colorMode);
  const chosenDensity = useSetting(density);
  return (
    <>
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
    </>
  );
}

/** Closes and opens a panel, and remembers it. It's off on a page without that panel. */
function PanelToggle({ panel, available }: { panel: Panel; available: boolean }) {
  const { panels: open } = useSetting(layout);
  const { label, icon } = PANEL_LABELS[panel];
  return (
    <div className="panel-toggle needs-script">
      <Tooltip label={label}>
        <Button
          size="sm"
          icon={icon}
          disabled={!available}
          aria-expanded={available && open[panel]}
          aria-controls={available ? PANEL_IDS[panel] : undefined}
          onPress={() => {
            const current = store.get(layout);
            store.set(layout, {
              ...current,
              panels: { ...current.panels, [panel]: !current.panels[panel] },
            });
          }}
        />
      </Tooltip>
    </div>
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
const LABELS = "labels";

/**
 * What the application shows and how large. Its sizes are the alternative to dragging the panels'
 * Splitters (WCAG 2.5.7, ADR 0049): each item moves a panel by `SIZE_STEP` from the size it has,
 * within its bounds, and is disabled where the panel isn't shown or is already at that bound.
 */
function ViewMenu({ panels }: { panels: readonly Panel[] }) {
  const { sizes, panels: open } = useSetting(layout);
  const labels = useSetting(sectionLabels);
  const [hasRoom, setHasRoom] = useState(true);
  const [extents, setExtents] = useState<Partial<Record<Panel, PanelExtent | null>>>({});
  const items = SIZE_ITEMS.filter((item) => panels.includes(item.panel));
  const itemValue = (item: (typeof SIZE_ITEMS)[number]) =>
    `${item.panel}${item.by > 0 ? "+" : "-"}`;
  const atBound = (item: (typeof SIZE_ITEMS)[number], extent: PanelExtent) =>
    item.by > 0 ? extent.size >= extent.max : extent.size <= extent.min;
  // Measured as the trigger is pressed, so the menu opens with its items up to date.
  const measure = () => {
    setExtents(Object.fromEntries(PANELS.map((panel) => [panel, measurePanel(panel)])));
    setHasRoom(matchMedia(ROOM_FOR_LABELS).matches);
  };
  return (
    <Menu
      className="view-menu needs-script"
      size="sm"
      label="View"
      onPointerDownCapture={measure}
      onKeyDownCapture={measure}
      onOpenChange={({ open }) => {
        if (open) measure();
      }}
      onItemPress={({ value }) => {
        if (value === RESET_SIZES) return resetPanelSizes();
        if (value === LABELS) {
          return store.set(sectionLabels, labels === "shown" ? "hidden" : "shown");
        }
        const item = items.find((candidate) => itemValue(candidate) === value);
        const extent = item && measurePanel(item.panel);
        if (!item || !extent) return;
        const next = extent.size + item.by * SIZE_STEP;
        setPanelSize(item.panel, Math.min(Math.max(next, extent.min), extent.max));
      }}
    >
      <MenuItem
        value={LABELS}
        label={labels === "shown" ? "Hide section labels" : "Show section labels"}
        disabled={!hasRoom || !open.sidebar}
      />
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

/** Says that a person's own tokens are on, with the link that turns them off. */
function TokensNotice() {
  const tokens = useStoredTokens();
  if (!tokens.stored && !tokens.notice) return null;
  return (
    <p className="title-bar-tokens" role="status">
      {tokens.notice ? <span>{tokens.notice} </span> : null}
      {tokens.stored ? (
        <a href={RESET_TOKENS}>
          {tokens.stored.scope === "site" ? "Reset site tokens" : "Reset preview tokens"}
        </a>
      ) : null}
    </p>
  );
}

export interface TitleBarProps {
  start: ShellStart;
  title: string;
  /** Whether it links to accounts (ADR 0056). */
  accounts: boolean;
}

/** The title bar: what opens and closes the panels, and the settings of the whole application. */
export function TitleBar({ start, title, accounts }: TitleBarProps) {
  const { page } = useShell(start);
  const has = (panel: Panel) => page.panels.includes(panel);
  return (
    <Bar
      size="lg"
      start={
        <div className="title-bar-group">
          <div className="menu-button">
            <Button
              size="sm"
              icon={IconMenu}
              accessibleLabel="Menu"
              popoverTarget={PANEL_IDS.sidebar}
            />
          </div>
          <PanelToggle panel="sidebar" available />
        </div>
      }
      center={
        <div className="title-bar-title">
          <Text text={title} size="sm" tone="muted" truncate />
        </div>
      }
      end={
        <div className="title-bar-group">
          <TokensNotice />
          <ViewMenu panels={["sidebar", ...page.panels]} />
          <PanelToggle panel="bottom" available={has("bottom")} />
          <PanelToggle panel="inspector" available={has("inspector")} />
          <div className="title-bar-modes">
            <Modes />
          </div>
          {accounts ? <SignIn /> : null}
        </div>
      }
    />
  );
}
