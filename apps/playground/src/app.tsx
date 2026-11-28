import { Button, IconCatalogProvider } from "@uiuxengine/react";
import { IconCheck } from "@uiuxicons/react/icons/check";
import { IconChevronDown } from "@uiuxicons/react/icons/chevron-down";
import { IconFilter } from "@uiuxicons/react/icons/filter";
import { IconGear } from "@uiuxicons/react/icons/gear";
import { IconPlay } from "@uiuxicons/react/icons/play";
import { IconPlus } from "@uiuxicons/react/icons/plus";
import { IconSearch } from "@uiuxicons/react/icons/search";
import { IconX } from "@uiuxicons/react/icons/x";
import { useEffect, useState } from "react";
import { AgentSpecPanel } from "./agent-spec.tsx";
import { ComponentGallery } from "./gallery.tsx";
import { Section } from "./section.tsx";

const icons = {
  check: IconCheck,
  "chevron-down": IconChevronDown,
  filter: IconFilter,
  gear: IconGear,
  play: IconPlay,
  plus: IconPlus,
  search: IconSearch,
  x: IconX,
};

const themes = ["system", "light", "dark"] as const;
const densities = ["compact", "standard", "comfortable"] as const;

type Theme = (typeof themes)[number];
type Density = (typeof densities)[number];

function useRootAttribute(name: string, value: string | undefined) {
  useEffect(() => {
    const root = document.documentElement;
    if (value === undefined) root.removeAttribute(name);
    else root.setAttribute(name, value);
  }, [name, value]);
}

function Segmented<T extends string>(props: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="segmented">
      <legend>{props.label}</legend>
      {props.options.map((option) => (
        <Button
          key={option}
          size="sm"
          variant={option === props.value ? "primary" : "ghost"}
          aria-pressed={option === props.value}
          onPress={() => props.onChange(option)}
        >
          {option}
        </Button>
      ))}
    </fieldset>
  );
}

export function App() {
  const [theme, setTheme] = useState<Theme>("system");
  const [density, setDensity] = useState<Density>("standard");
  useRootAttribute("data-theme", theme === "system" ? undefined : theme);
  useRootAttribute("data-density", density);

  return (
    <IconCatalogProvider icons={icons}>
      <header className="toolbar">
        <h1>UI/UX Engine</h1>
        <Segmented label="Theme" options={themes} value={theme} onChange={setTheme} />
        <Segmented label="Density" options={densities} value={density} onChange={setDensity} />
      </header>
      <main>
        <ComponentGallery />

        <Section
          title="Icons"
          description="UI/UX Icons, line regular by default. Components, references and ids all work."
        >
          <div className="row">
            <Button variant="primary" label="Run" leadingIcon={IconPlay} />
            <Button label="Filter" leadingIcon="filter" trailingIcon="chevron-down" />
            <Button label="Add" leadingIcon={{ type: "icon", id: "plus", style: "solid" }} />
            <Button
              variant="ghost"
              label="Search"
              leadingIcon={{ type: "icon", id: "search", weight: "bold" }}
            />
            <Button accessibleLabel="Settings" leadingIcon="gear" />
            <Button variant="ghost" size="sm" accessibleLabel="Close" leadingIcon="x" />
            <Button variant="danger" size="lg" accessibleLabel="Delete" leadingIcon="x" />
          </div>
        </Section>

        <AgentSpecPanel />
      </main>
    </IconCatalogProvider>
  );
}
