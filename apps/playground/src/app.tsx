import { Button, IconCatalogProvider, Option, Select } from "@uiuxengine/react";
import { IconCheck } from "@uiuxicons/react/icons/check";
import { IconChevronDown } from "@uiuxicons/react/icons/chevron-down";
import { IconFilter } from "@uiuxicons/react/icons/filter";
import { IconGear } from "@uiuxicons/react/icons/gear";
import { IconPlay } from "@uiuxicons/react/icons/play";
import { IconPlus } from "@uiuxicons/react/icons/plus";
import { IconSearch } from "@uiuxicons/react/icons/search";
import { IconX } from "@uiuxicons/react/icons/x";
import { useEffect, useRef, useState } from "react";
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

const fruit = [
  { value: "apple", label: "Apple" },
  { value: "apricot", label: "Apricot" },
  { value: "banana", label: "Banana", disabled: true },
  { value: "blueberry", label: "Blueberry" },
  { value: "cherry", label: "Cherry" },
];

function SelectDemo() {
  const [value, setValue] = useState<string | null>("cherry");
  const [submitted, setSubmitted] = useState<string>("");
  const [missing, setMissing] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const element = form.current;
    const onInvalid = () => setMissing(true);
    // `invalid` doesn't bubble, so the form hears it while capturing.
    element?.addEventListener("invalid", onInvalid, true);
    return () => element?.removeEventListener("invalid", onInvalid, true);
  }, []);
  const options = fruit.map((option) => <Option key={option.value} {...option} />);
  return (
    <Section
      title="Select in use"
      description="Keyboard, pointer, typeahead, a native label, and form submission, validation and reset."
    >
      <form
        ref={form}
        className="row"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))));
        }}
        onReset={() => setMissing(false)}
      >
        <label htmlFor="playground-fruit">Fruit</label>
        <Select
          id="playground-fruit"
          name="fruit"
          required
          placeholder="Choose a fruit"
          invalid={missing}
          {...(missing ? { "aria-describedby": "playground-fruit-error" } : {})}
          onValueChange={() => setMissing(false)}
        >
          {options}
        </Select>
        <Button type="submit" label="Submit" />
        <Button type="reset" variant="ghost" label="Reset" />
        {missing && <p id="playground-fruit-error">Choose a fruit to submit the form.</p>}
        <output>{submitted}</output>
      </form>
      <div className="row">
        <Select
          accessibleLabel="Controlled fruit"
          value={value}
          onValueChange={(event) => setValue(event.value)}
        >
          {options}
        </Select>
        <Button variant="ghost" label="Clear" onPress={() => setValue(null)} />
        <output>{value ?? "No value"}</output>
      </div>
    </Section>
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

        <SelectDemo />

        <AgentSpecPanel />
      </main>
    </IconCatalogProvider>
  );
}
