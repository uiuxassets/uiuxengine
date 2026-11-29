import { type Issue, prop } from "@uiuxengine/core";
import { Button } from "@uiuxengine/react";
import { createActionRegistry, describeRuntime, SpecRenderer } from "@uiuxengine/react/runtime";
import { useMemo, useState } from "react";

const initialSpec = [
  {
    component: "select",
    key: "period",
    props: { accessibleLabel: "Period", placeholder: "Choose a period" },
    state: { value: "month" },
    slots: {
      options: [
        { component: "option", props: { value: "week", label: "This week" } },
        { component: "option", props: { value: "month", label: "This month" } },
        { component: "option", props: { value: "quarter", label: "This quarter" } },
      ],
    },
    events: { valueChange: { action: "report.setPeriod" } },
  },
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
  const write = (entry: string) => setLog((entries) => [entry, ...entries].slice(0, 6));

  const actions = useMemo(() => {
    const record =
      (name: string) =>
      ({ source, payload }: { source: string; payload: unknown }) =>
        setLog((entries) =>
          [
            `${source} ran ${name}${payload === undefined ? "" : ` with ${JSON.stringify(payload)}`}`,
            ...entries,
          ].slice(0, 6),
        );
    return createActionRegistry({
      "report.setPeriod": {
        description: "Sets the period the report covers.",
        payload: { value: prop.text({ nullable: true }) },
        allowAgent: true,
        handler: record("report.setPeriod"),
      },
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

  const dispatchAsAgent = async (name: string, payload?: unknown) => {
    const result = await actions.dispatch(name, {
      source: "agent",
      ...(payload === undefined ? {} : { payload }),
    });
    if (!result.ok) write(`agent blocked: ${result.message}`);
  };

  return (
    <section className="section">
      <h2>Agent spec</h2>
      <p className="muted">
        Edit the spec. It renders only if it validates against the approved components, icons and
        actions. The runtime holds the Select's value, so editing the spec keeps the person's choice
        unless the spec changes it. Agents may dispatch analysis.run and report.setPeriod, whose
        payload is checked, but not dataset.delete.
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
              label="Agent: set the period"
              onPress={() => dispatchAsAgent("report.setPeriod", { value: "quarter" })}
            />
            <Button
              size="sm"
              label="Agent: send a bad payload"
              onPress={() => dispatchAsAgent("report.setPeriod", { value: 7, extra: true })}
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
