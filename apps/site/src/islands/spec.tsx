import { Textarea } from "@uiuxengine/react";
import {
  createActionRegistry,
  createDestinationRegistry,
  SpecRenderer,
} from "@uiuxengine/react/runtime";
import { useMemo, useState } from "react";
import { blockComponents } from "../definitions.ts";
import { destinations, destinationURL } from "../destinations.ts";

function parse(text: string): { spec?: unknown; error?: string } {
  try {
    return { spec: JSON.parse(text) };
  } catch (error) {
    return { error: (error as Error).message };
  }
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
      createActionRegistry({
        "reports.create": {
          description: "Creates a report.",
          allowAgent: true,
          handler: ({ source }) => setLog(`reports.create ran, from ${source}.`),
        },
      }),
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
  const parsed = useMemo(() => parse(text), [text]);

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
        <div className="spec-render" aria-live="polite">
          {parsed.error === undefined ? (
            <SpecRenderer
              spec={parsed.spec}
              actions={actions}
              destinations={registered}
              components={blockComponents}
              fallback={(issues) => <Issues issues={issues} />}
            />
          ) : (
            <Issues issues={[{ code: "invalid_json", path: "", message: parsed.error }]} />
          )}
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
