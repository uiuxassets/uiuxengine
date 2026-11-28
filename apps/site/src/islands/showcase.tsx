import { Button } from "@uiuxengine/react";
import { IconChevronDown } from "@uiuxicons/react/icons/chevron-down";
import { IconFilter } from "@uiuxicons/react/icons/filter";
import { IconPlay } from "@uiuxicons/react/icons/play";
import { IconSearch } from "@uiuxicons/react/icons/search";
import { useState } from "react";

/** The Button as React: the same component a project installs from npm. */
export function Showcase() {
  const [running, setRunning] = useState(false);
  return (
    <div className="showcase">
      <Button
        variant="primary"
        label={running ? "Running" : "Run analysis"}
        leadingIcon={IconPlay}
        loading={running}
        onPress={() => {
          setRunning(true);
          window.setTimeout(() => setRunning(false), 1500);
        }}
      />
      <Button label="Filter" leadingIcon={IconFilter} trailingIcon={IconChevronDown} />
      <Button variant="ghost" accessibleLabel="Search" leadingIcon={IconSearch} />
      <Button variant="danger" label="Delete" />
    </div>
  );
}
