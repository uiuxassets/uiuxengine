import { createActionRegistry, SpecRenderer } from "@uiuxengine/react/runtime";
import { useId, useMemo, useState } from "react";
import { blockComponents } from "../definitions.ts";

function parse(text: string): { spec?: unknown; error?: string } {
  try {
    return { spec: JSON.parse(text) };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

/**
 * A spec, as an agent would write it, and what it renders. Edit the JSON: it renders only when it
 * validates against the components, icons and actions the page approves.
 */
export function SpecDemo({ spec, label }: { spec: unknown; label: string }) {
  const [text, setText] = useState(() => JSON.stringify(spec, null, 2));
  const [log, setLog] = useState("No actions yet.");
  const id = useId();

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
  const parsed = useMemo(() => parse(text), [text]);

  return (
    <div className="spec">
      <div className="spec-input">
        <label htmlFor={`${id}-json`}>{label}</label>
        <textarea
          id={`${id}-json`}
          spellCheck={false}
          value={text}
          rows={Math.min(24, text.split("\n").length + 1)}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <div className="spec-output">
        <div className="spec-render" aria-live="polite">
          {parsed.error === undefined ? (
            <SpecRenderer
              spec={parsed.spec}
              actions={actions}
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
