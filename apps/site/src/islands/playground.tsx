import { CodeBlock, Disclosure, Field, Option, Select } from "@uiuxengine/react";
import { useState } from "react";
import { icons } from "../icons.ts";
import { type Screen, screenActions, screens } from "../screens.ts";
import { SpecDemo } from "./spec.tsx";

/** What to give an agent, so that its answer validates here. */
function instructions(request: string, guide: string): string {
  return [
    `Write this screen as a UI/UX Engine spec: ${request}`,
    `Read ${guide} first. It lists the components and says how a spec is written.`,
    `Use only these icons: ${Object.keys(icons).join(", ")}.`,
    `Use only these actions, each with exactly its payload:\n${JSON.stringify(screenActions, null, 2)}`,
    "Answer with the JSON of the spec and nothing else, without indentation or line breaks.",
  ].join("\n\n");
}

/**
 * Where a person tries what an agent writes: it starts from the page's component or a whole screen,
 * has the instructions to give an agent, and renders the answer under an agent's rules. The site
 * calls no model.
 */
export function Playground({
  own,
  root,
}: {
  /** The page's own component as a spec, when specs can use it and the site has it. */
  own?: { title: string; spec: unknown } | undefined;
  root: string;
}) {
  const options: readonly (Omit<Screen, "spec"> & { spec: unknown })[] = [
    ...(own
      ? [{ name: "own", request: `A screen that uses the ${own.title} component.`, ...own }]
      : []),
    ...screens,
  ];
  const [name, setName] = useState(options[0]?.name);
  const screen = options.find((option) => option.name === name) ?? options[0];
  if (!screen) return null;
  const guide = new URL(`${root}llms.txt`, window.location.href).href;

  return (
    <div className="playground">
      <div className="playground-screen">
        <Field label="Screen">
          <Select value={screen.name} onValueChange={({ value }) => setName(value ?? undefined)}>
            {options.map((option) => (
              <Option key={option.name} value={option.name} label={option.title} />
            ))}
          </Select>
        </Field>
      </div>
      <Disclosure label="Instructions for an agent">
        <CodeBlock
          accessibleLabel="Instructions for an agent"
          code={instructions(screen.request, guide)}
        />
      </Disclosure>
      <SpecDemo key={screen.name} spec={screen.spec} label={`${screen.title} spec`} root={root} />
    </div>
  );
}
