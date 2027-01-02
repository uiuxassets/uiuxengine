import {
  Button,
  Checkbox,
  Popover,
  Segment,
  SegmentedControl,
  Text,
  Tooltip,
} from "@uiuxengine/react";
import { IconMinus } from "@uiuxicons/react/icons/minus";
import { IconPlus } from "@uiuxicons/react/icons/plus";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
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
import { resetPanelSizes, SIZE_STEP, setPanelSize, useExtent } from "./panel-sizes.tsx";

/** A setting under its name. */
function Setting({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="view-setting">
      <Text text={label} size="sm" tone="muted" />
      {children}
    </div>
  );
}

/** A setting with a few values, as a segmented control named by its label. */
function Choice<T extends string>(props: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <Setting label={props.label}>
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
    </Setting>
  );
}

const SIZES: Readonly<Record<Panel, { label: string; smaller: string; larger: string }>> = {
  sidebar: { label: "Sidebar", smaller: "Narrower sidebar", larger: "Wider sidebar" },
  inspector: { label: "Inspector", smaller: "Narrower inspector", larger: "Wider inspector" },
  bottom: { label: "Output", smaller: "Shorter output", larger: "Taller output" },
};

/**
 * A panel's size, with a button for each direction. Each press moves it by `SIZE_STEP` from the
 * size it has, within its bounds, and a button is disabled at its bound or while the panel is closed.
 */
function PanelSize({ panel, onPress }: { panel: Panel; onPress: () => void }) {
  const extent = useExtent(panel);
  const { label, smaller, larger } = SIZES[panel];
  const move = (by: 1 | -1) => {
    if (!extent) return;
    onPress();
    const next = extent.size + by * SIZE_STEP;
    setPanelSize(panel, Math.min(Math.max(next, extent.min), extent.max));
  };
  return (
    <div className="view-size">
      <Text text={label} size="sm" />
      <output>{extent ? `${extent.size} px` : "Closed"}</output>
      <Tooltip label={smaller}>
        <Button
          size="sm"
          icon={IconMinus}
          disabled={!extent || extent.size <= extent.min}
          onPress={() => move(-1)}
        />
      </Tooltip>
      <Tooltip label={larger}>
        <Button
          size="sm"
          icon={IconPlus}
          disabled={!extent || extent.size >= extent.max}
          onPress={() => move(1)}
        />
      </Tooltip>
    </div>
  );
}

/**
 * The sizes of the page's panels, which are the alternative to dragging their Splitters
 * (WCAG 2.5.7, ADR 0049).
 */
function PanelSizes({ panels }: { panels: readonly Panel[] }) {
  const { sizes } = useSetting(layout);
  const area = useRef<HTMLDivElement>(null);
  const pressed = useRef<Element | null>(null);
  const remember = () => {
    pressed.current = document.activeElement;
  };
  // A button that its own press disables would lose the focus, so the nearest enabled one gets it.
  useLayoutEffect(() => {
    const observer = new MutationObserver(() => {
      const button = pressed.current;
      if (!(button instanceof HTMLButtonElement) || !button.disabled) return;
      pressed.current = null;
      const near = button.closest(".view-size") ?? area.current;
      near?.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
    });
    if (area.current) {
      observer.observe(area.current, { subtree: true, attributeFilter: ["disabled"] });
    }
    return () => observer.disconnect();
  }, []);
  return (
    <div className="view-sizes" ref={area}>
      <Text text="Panel sizes" size="sm" tone="muted" />
      {PANELS.filter((panel) => panels.includes(panel)).map((panel) => (
        <PanelSize key={panel} panel={panel} onPress={remember} />
      ))}
      <div>
        <Button
          size="sm"
          label="Reset sizes"
          disabled={PANELS.every((panel) => sizes[panel] === null)}
          onPress={() => {
            remember();
            resetPanelSizes();
          }}
        />
      </div>
    </div>
  );
}

/** What is under View. It is there only while that is open, so the page isn't measured for it. */
function Content({ open, panels }: { open: boolean; panels: readonly Panel[] }) {
  return open ? <Settings panels={panels} /> : null;
}

function Settings({ panels }: { panels: readonly Panel[] }) {
  const chosenMode = useSetting(colorMode);
  const chosenDensity = useSetting(density);
  const labels = useSetting(sectionLabels);
  const { panels: open } = useSetting(layout);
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
      <div className="view-docked">
        <Checkbox
          label="Section labels"
          checked={labels === "shown"}
          disabled={!open.sidebar || !matchMedia(ROOM_FOR_LABELS).matches}
          onCheckedChange={({ checked }) => store.set(sectionLabels, checked ? "shown" : "hidden")}
        />
        <PanelSizes panels={panels} />
      </div>
    </>
  );
}

/**
 * How the whole application looks: color mode and density, which set attributes on the root element
 * as an app would, and where the areas are docked the sections' names and the panels' sizes.
 */
export function ViewSettings({ panels }: { panels: readonly Panel[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      className="view-settings needs-script"
      size="sm"
      label="View"
      align="end"
      open={open}
      onOpenChange={(payload) => setOpen(payload.open)}
    >
      <Content open={open} panels={panels} />
    </Popover>
  );
}
