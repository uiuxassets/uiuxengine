import { type Issue, specRegistry, validateSpec } from "@uiuxengine/core";
import { Textarea } from "@uiuxengine/react";
import {
  type ActionContext,
  type ActionRegistry,
  createActionRegistry,
  createDestinationRegistry,
  type DestinationRegistry,
  SpecRenderer,
} from "@uiuxengine/react/runtime";
import { useMemo, useState } from "react";
import { blockComponents, siteComponents } from "../definitions.ts";
import { destinations, destinationURL } from "../destinations.ts";
import { icons } from "../icons.ts";
import { screenActions } from "../screens.ts";

const contracts = siteComponents.map(({ contract }) => contract);

/** The spec, if it parses and validates as `SpecRenderer` would validate it, or its issues. */
function check(
  text: string,
  actions: ActionRegistry,
  registered: DestinationRegistry,
): { spec: unknown } | { issues: readonly Pick<Issue, "code" | "path" | "message">[] } {
  let spec: unknown;
  try {
    spec = JSON.parse(text);
  } catch (error) {
    return { issues: [{ code: "invalid_type", path: "", message: (error as Error).message }] };
  }
  const result = validateSpec(
    spec,
    specRegistry({
      components: contracts,
      icons: Object.keys(icons),
      actions: (name) => actions.get(name),
      destinations: (name) => registered.get(name),
    }),
  );
  return result.ok ? { spec } : { issues: result.issues };
}

/**
 * A spec, as an agent would write it, and what it renders. Edit the JSON: it renders only when it
 * validates against the components, icons, actions and destinations the page approves. `root` is
 * the site's root from this page.
 */
export function SpecDemo({
  spec,
  label,
  root = "./",
}: {
  spec: unknown;
  label: string;
  root?: string;
}) {
  const [text, setText] = useState(() => JSON.stringify(spec, null, 2));
  const [log, setLog] = useState("No actions yet.");
  const actions = useMemo(
    () =>
      createActionRegistry(
        Object.fromEntries(
          Object.entries(screenActions).map(([name, action]) => [
            name,
            {
              ...action,
              handler: ({ source, payload }: ActionContext) =>
                setLog(
                  `${name} ran, from ${source}${payload ? `, with ${JSON.stringify(payload)}` : ""}.`,
                ),
            },
          ]),
        ),
      ),
    [],
  );
  const registered = useMemo(
    () =>
      createDestinationRegistry(
        Object.fromEntries(
          Object.entries(destinations).map(([name, { description, allowAgent }]) => [
            name,
            { href: destinationURL(root, name) ?? root, description, allowAgent },
          ]),
        ),
      ),
    [root],
  );
  // An editor's policy, not SpecRenderer's, which renders nothing: while the text is invalid the
  // last valid spec stays, so what a person entered in it survives the keystrokes in between.
  const checked = useMemo(() => check(text, actions, registered), [text, actions, registered]);
  const [accepted, setAccepted] = useState<unknown>(() => ("spec" in checked ? checked.spec : []));
  if ("spec" in checked && checked.spec !== accepted) setAccepted(checked.spec);

  return (
    <div className="spec">
      <Textarea
        accessibleLabel={label}
        font="code"
        spellCheck={false}
        value={text}
        rows={Math.min(24, Math.max(12, text.split("\n").length + 1))}
        onValueChange={({ value }) => setText(value)}
      />
      <div className="spec-output">
        <div className="spec-render">
          <SpecRenderer
            spec={accepted}
            actions={actions}
            destinations={registered}
            components={blockComponents}
          />
        </div>
        <div role="status">
          {"issues" in checked ? (
            <>
              <p className="spec-log">The last valid spec stays until this one is valid.</p>
              <Issues issues={checked.issues} />
            </>
          ) : null}
        </div>
        <p className="spec-log" role="status">
          {log}
        </p>
      </div>
    </div>
  );
}

export function Issues({
  issues,
}: {
  issues: readonly { code: string; path: string; message: string }[];
}) {
  return (
    <ul className="issues">
      {issues.map((issue) => (
        <li key={`${issue.path}:${issue.code}`}>
          <code>{issue.path || "spec"}</code> {issue.message}
        </li>
      ))}
    </ul>
  );
}
