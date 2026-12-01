import { type Issue, prop, specRegistry, validateSpec } from "@uiuxengine/core";
import { Button } from "@uiuxengine/react";
import {
  type ActionRegistry,
  createActionRegistry,
  describeRuntime,
  SpecRenderer,
  specComponents,
} from "@uiuxengine/react/runtime";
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
];

const approvedIcons = ["check", "chevron-down", "filter", "gear", "play", "plus", "search", "x"];
const hasIcon = (id: string) => approvedIcons.includes(id);

/** The spec, if it parses and validates as `SpecRenderer` would validate it, or its issues. */
function check(text: string, actions: ActionRegistry): { spec: unknown } | { issues: Issue[] } {
  let spec: unknown;
  try {
    spec = JSON.parse(text);
  } catch (error) {
    return { issues: [{ code: "invalid_type", path: "", message: (error as Error).message }] };
  }
  const result = validateSpec(
    spec,
    specRegistry({
      components: specComponents,
      icons: hasIcon,
      actions: (name) => actions.get(name),
    }),
  );
  return result.ok ? { spec } : { issues: result.issues };
}

export function AgentSpecPanel() {
  const [text, setText] = useState(() => JSON.stringify(initialSpec, null, 2));
  const [log, setLog] = useState<string[]>([]);
  const write = (entry: string) => setLog((entries) => [entry, ...entries].slice(0, 6));

  const actions = useMemo(() => {
    const record =
      (name: string) =>
      ({ source, author, payload }: { source: string; author?: string; payload: unknown }) =>
        setLog((entries) =>
          [
            `${source}${author ? ` in an ${author}'s spec` : ""} ran ${name}${payload === undefined ? "" : ` with ${JSON.stringify(payload)}`}`,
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

  // A workbench policy, not SpecRenderer's: while the text is invalid, the last valid spec stays
  // rendered, so the person's choice survives every keystroke in between.
  const checked = useMemo(() => check(text, actions), [text, actions]);
  const [accepted, setAccepted] = useState<unknown>(() => ("spec" in checked ? checked.spec : []));
  if ("spec" in checked && checked.spec !== accepted) setAccepted(checked.spec);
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
        actions. While it doesn't, the last valid spec stays rendered and the issues show beside it;
        SpecRenderer itself would render nothing. The runtime holds the Select's value, so editing
        the spec keeps the person's choice unless the spec changes it. Agents may dispatch
        analysis.run and report.setPeriod, whose payload is checked, but not dataset.delete, and
        their spec can't bind it either.
      </p>
      <div className="spec">
        <textarea
          aria-label="Spec JSON"
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="spec-output">
          <div className="row">
            <SpecRenderer
              spec={accepted}
              actions={actions}
              hasIcon={hasIcon}
              onActionOutcome={({ action, result }) => {
                if (!result.ok) write(`${action} failed: ${result.message}`);
              }}
              fallback={(issues) => <IssueList issues={issues} />}
            />
          </div>
          <div aria-live="polite">
            {"issues" in checked && <IssueList issues={checked.issues} />}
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
