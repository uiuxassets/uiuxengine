import type { Issue } from "@uiuxengine/core";
import { Button } from "@uiuxengine/react";
import { createActionRegistry, describeRuntime, SpecRenderer } from "@uiuxengine/react/runtime";
import { useMemo, useState } from "react";

const initialSpec = [
  {
    component: "button",
    props: { variant: "primary", label: "Run analysis" },
    slots: { leadingIcon: { type: "icon", id: "play" } },
    events: { press: { action: "analysis.run" } },
  },
  {
    component: "button",
    props: { variant: "ghost", accessibleLabel: "Filter results" },
    slots: { leadingIcon: { type: "icon", id: "filter" } },
    events: { press: { action: "results.filter" } },
  },
  {
    component: "button",
    props: { variant: "danger", label: "Delete dataset" },
    events: { press: { action: "dataset.delete" } },
  },
];

const approvedIcons = ["check", "chevron-down", "filter", "gear", "play", "plus", "search", "x"];

function parse(text: string): { spec: unknown; error?: string } {
  try {
    return { spec: JSON.parse(text) };
  } catch (error) {
    return { spec: undefined, error: (error as Error).message };
  }
}

export function AgentSpecPanel() {
  const [text, setText] = useState(() => JSON.stringify(initialSpec, null, 2));
  const [log, setLog] = useState<string[]>([]);

  const actions = useMemo(() => {
    const record =
      (name: string) =>
      ({ source }: { source: string }) =>
        setLog((entries) => [`${source} ran ${name}`, ...entries].slice(0, 6));
    return createActionRegistry({
      "analysis.run": {
        description: "Runs the analysis.",
        allowAgent: true,
        handler: record("analysis.run"),
      },
      "results.filter": {
        description: "Opens the result filters.",
        allowAgent: true,
        handler: record("results.filter"),
      },
      "dataset.delete": { description: "Deletes the dataset.", handler: record("dataset.delete") },
    });
  }, []);

  const parsed = useMemo(() => parse(text), [text]);
  const description = useMemo(() => describeRuntime({ actions, icons: approvedIcons }), [actions]);

  const dispatchAsAgent = async (name: string) => {
    const result = await actions.dispatch(name, { source: "agent" });
    if (!result.ok)
      setLog((entries) => [`agent blocked: ${result.message}`, ...entries].slice(0, 6));
  };

  return (
    <section className="section">
      <h2>Agent spec</h2>
      <p className="muted">
        Edit the spec. It renders only if it validates against the approved components, icons and
        actions. Agents may dispatch analysis.run but not dataset.delete.
      </p>
      <div className="spec">
        <textarea
          aria-label="Spec JSON"
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="spec-output">
          <div className="row" aria-live="polite">
            {parsed.error === undefined ? (
              <SpecRenderer
                spec={parsed.spec}
                actions={actions}
                fallback={(issues) => <IssueList issues={issues} />}
              />
            ) : (
              <IssueList issues={[{ code: "invalid_type", path: "", message: parsed.error }]} />
            )}
          </div>
          <div className="row">
            <Button
              size="sm"
              label="Agent: run analysis"
              onPress={() => dispatchAsAgent("analysis.run")}
            />
            <Button
              size="sm"
              label="Agent: delete dataset"
              onPress={() => dispatchAsAgent("dataset.delete")}
            />
          </div>
          <pre className="log">{log.join("\n") || "No actions yet."}</pre>
          <details>
            <summary>describeRuntime() output</summary>
            <pre className="log">
              {JSON.stringify({ ...description, specSchema: "…" }, null, 2)}
            </pre>
          </details>
        </div>
      </div>
    </section>
  );
}

function IssueList({ issues }: { issues: Issue[] }) {
  return (
    <ul className="issues">
      {issues.map((issue) => (
        <li key={`${issue.path}:${issue.code}`}>
          {issue.path || "(root)"}: {issue.message}
        </li>
      ))}
    </ul>
  );
}
