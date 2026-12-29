import { ENGINE_VERSION } from "@uiuxengine/components";
import { Button, Field, Input, Option, Select, Toolbar } from "@uiuxengine/react";
import {
  aliasTarget,
  collections,
  createTokenResolver,
  isAlias,
  type TokenIssue,
  type TokenOverrides,
  type TokenType,
} from "@uiuxengine/tokens";
import { type ChangeEvent, useEffect, useId, useMemo, useState } from "react";
import { designs, siteComponents } from "../definitions.ts";
import {
  checkFile,
  EDITABLE,
  editableTokens,
  emptyOverrides,
  enginePrimitives,
  exportCSS,
  exportFile,
  isEmpty,
  overrideOf,
  previewResolver,
  primitiveOf,
  projectPrimitives,
  type Scope,
  siteProblems,
  stageProperties,
  toStored,
  withOverride,
  withoutPrimitive,
  withPrimitive,
  withRenamedPrimitive,
} from "../workbench/overrides.ts";
import {
  dependentsOf,
  displayName,
  formatValue,
  type ModeValue,
  modeValues,
  type TokenIndex,
  tokenIndex,
} from "../workbench/tokens.ts";
import { RESET_TOKENS, saveTokens, usePageModes, useStoredTokens } from "./token-store.ts";
import { Group } from "./workbench.tsx";

const DEFAULT = "(default)";
const FIRST = "color.action.primary.bg";
const COLOR_MODES = ["inherit", "light", "dark"] as const;
const DENSITIES = ["inherit", "compact", "standard", "comfortable"] as const;
const TYPED: readonly TokenType[] = ["color", "dimension", "duration"];
const TYPED_EXAMPLES: Partial<Record<TokenType, string>> = {
  color: "#5b3df5",
  dimension: "32",
  duration: "160",
};

const engine = createTokenResolver(collections);
const names = new Map(
  siteComponents.map(({ contract }) => [contract.id, displayName(contract.name)]),
);
const paths = new Set(editableTokens.map(({ path }) => path));

let index: TokenIndex | undefined;
const tokens = () => {
  index ??= tokenIndex(collections, designs.values());
  return index;
};

function download(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function Shown({ value }: { value: ModeValue | undefined }) {
  if (!value) return null;
  return (
    <>
      {value.color ? (
        <span className="swatch" style={{ background: value.color }} aria-hidden="true" />
      ) : null}
      <code>{value.value}</code>
    </>
  );
}

function IssueList({ issues, label }: { issues: readonly TokenIssue[]; label: string }) {
  if (issues.length === 0) return null;
  return (
    <ul className="inspector-events token-issues" aria-label={label}>
      {issues.map((issue) => (
        <li key={`${issue.path} ${issue.message}`}>
          <code>{issue.path}</code> {issue.message}
        </li>
      ))}
    </ul>
  );
}

export interface TokenEditorProps {
  /** The theming guide, relative to this page. */
  guide: string;
}

/**
 * Points the Engine's semantic tokens at primitives per mode, previews the result, and exports it
 * as the override file and CSS a project uses. Every edit is checked as a whole file, the way
 * `generate` checks it.
 */
export function TokenEditor({ guide }: TokenEditorProps) {
  const baseId = useId();
  const { stored, notice } = useStoredTokens();
  const page = usePageModes();
  const file = useMemo(() => stored?.file ?? emptyOverrides(ENGINE_VERSION), [stored]);
  const scope: Scope = stored?.scope ?? "preview";
  const [path, setPath] = useState(FIRST);
  const [issues, setIssues] = useState<TokenIssue[]>([]);
  const [message, setMessage] = useState<string>();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [colorMode, setColorMode] = useState<string>("inherit");
  const [density, setDensity] = useState<string>("inherit");

  useEffect(() => {
    const follow = () => {
      const target = decodeURIComponent(window.location.hash.slice(1));
      if (paths.has(target)) setPath(target);
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  const warnings = useMemo(() => checkFile(file, ENGINE_VERSION).warnings, [file]);
  const problems = useMemo(() => siteProblems(file), [file]);
  const applied = useMemo(() => previewResolver(file), [file]);

  const draft = (key: string) => drafts[key] ?? "";
  const setDraft = (key: string, value: string) => setDrafts((all) => ({ ...all, [key]: value }));

  /** Saves a candidate file if the Engine accepts it, or shows why not. */
  const commit = (candidate: unknown, nextScope: Scope = scope, done?: string): boolean => {
    const result = checkFile(candidate, ENGINE_VERSION);
    if (!result.overrides) {
      setIssues(result.issues);
      setMessage(undefined);
      return false;
    }
    let target = nextScope;
    let note = done;
    if (target === "site" && siteProblems(result.overrides).length > 0) {
      target = "preview";
      note = "These overrides fail the docs' contrast, so they're shown in previews only.";
    }
    setIssues([]);
    setMessage(note);
    saveTokens(
      isEmpty(result.overrides) && target === "preview"
        ? undefined
        : toStored(result.overrides, target, ENGINE_VERSION),
    );
    return true;
  };

  const entry = editableTokens.find((candidate) => candidate.path === path) ?? editableTokens[0];
  if (!entry) return null;
  const collection = EDITABLE.find(({ id }) => id === entry.collection);
  if (!collection) return null;
  const defaults = modeValues(engine, collection, entry.path);
  const current = modeValues(applied, collection, entry.path);
  const own = projectPrimitives(file).filter(({ token }) => token.$type === entry.type);
  const choices = [...own.map(({ path: value }) => value), ...enginePrimitives(entry.type)];
  const reached = dependentsOf(tokens(), entry.path);
  const typed = TYPED.includes(entry.type);

  /** A label for one mode's control. A collection with one mode has nothing to tell apart. */
  const inMode = (label: string, mode: string) =>
    collection.modes.length > 1 ? `${label}, ${mode}` : label;

  const applyValue = (mode: string) => {
    const parsed = primitiveOf(entry.type, draft(`mode:${entry.path}:${mode}`));
    if ("error" in parsed) {
      setIssues([{ path: inMode(entry.path, mode), message: parsed.error }]);
      return;
    }
    const name = `custom.${[...entry.path.split("."), ...(collection.modes.length > 1 ? [mode] : [])].join("-")}`;
    const withValue = withPrimitive(file, name, parsed.token) as unknown as TokenOverrides;
    const next = withOverride(
      withValue,
      collection.id,
      mode,
      entry.path,
      `${file.namespace}.${name}`,
    );
    if (commit(next)) setDraft(`mode:${entry.path}:${mode}`, "");
  };

  const addPrimitive = () => {
    const name = draft("new:name").trim();
    const type = (draft("new:type") || "color") as TokenType;
    const parsed = primitiveOf(type, draft("new:value"));
    if ("error" in parsed) {
      setIssues([{ path: name || "New primitive", message: parsed.error }]);
      return;
    }
    if (
      commit(withPrimitive(file, name, parsed.token), scope, `Added ${file.namespace}.${name}.`)
    ) {
      setDrafts((all) => ({ ...all, "new:name": "", "new:value": "" }));
    }
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const chosen = input.files?.[0];
    input.value = "";
    if (!chosen) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(await chosen.text());
    } catch {
      setIssues([{ path: chosen.name, message: "isn't JSON." }]);
      return;
    }
    commit(parsed, scope, `Imported ${chosen.name}.`);
  };

  const stageModes = {
    "color-mode": colorMode === "inherit" ? (page["color-mode"] as string) : colorMode,
    density: density === "inherit" ? (page.density as string) : density,
  };
  const properties = scope === "preview" ? stageProperties(file, stageModes) : {};

  return (
    <>
      <section className="stage-area" aria-labelledby={`${baseId}stage`}>
        <h2 id={`${baseId}stage`} className="sr-only">
          Preview
        </h2>
        <Toolbar className="stage-bar" accessibleLabel="Stage">
          <Field label="Stage color mode">
            <Select
              value={colorMode}
              onValueChange={({ value }) => setColorMode(value ?? "inherit")}
            >
              {COLOR_MODES.map((value) => (
                <Option
                  key={value}
                  value={value}
                  label={value === "inherit" ? "As the page" : value}
                />
              ))}
            </Select>
          </Field>
          <Field label="Stage density">
            <Select value={density} onValueChange={({ value }) => setDensity(value ?? "inherit")}>
              {DENSITIES.map((value) => (
                <Option
                  key={value}
                  value={value}
                  label={value === "inherit" ? "As the page" : value}
                />
              ))}
            </Select>
          </Field>
        </Toolbar>
        <div
          className="stage token-stage"
          data-uiux-color-mode={colorMode === "inherit" ? undefined : colorMode}
          data-uiux-density={density === "inherit" ? undefined : density}
          style={properties}
        >
          <Button variant="primary" label="Save" />
          <Button variant="secondary" label="Cancel" />
          <Button variant="ghost" label="More" />
          <Button variant="danger" label="Delete" />
          <Field label="Email" description="We never share it.">
            <Input type="email" placeholder="ada@example.com" />
          </Field>
          <Field label="Plan">
            <Select defaultValue="team">
              <Option value="free" label="Free" />
              <Option value="team" label="Team" />
            </Select>
          </Field>
        </div>
        <p className="muted stage-note">
          {scope === "site"
            ? "The overrides apply to every page of this site, in this browser."
            : "The overrides apply to this preview and the component workbenches only."}
        </p>
      </section>
      <section
        className="inspector token-editor"
        id="inspector"
        aria-labelledby={`${baseId}editor`}
      >
        <h2 id={`${baseId}editor`}>Token editor</h2>
        {notice || message ? (
          <p className="inspector-note" role="status">
            {[notice, message].filter(Boolean).join(" ")}
          </p>
        ) : null}
        <IssueList issues={issues} label="Why the change was refused" />

        <Group title="Token">
          <Field label="Semantic token">
            <Select value={entry.path} onValueChange={({ value }) => value && setPath(value)}>
              {editableTokens.map(({ path: value }) => (
                <Option key={value} value={value} label={value} />
              ))}
            </Select>
          </Field>
          <p className="inspector-note muted">
            {`Reaches ${
              reached.components.length > 0
                ? reached.components.map((id) => names.get(id) ?? id).join(", ")
                : "no component yet"
            }${
              reached.tokens.length > 0
                ? ` and ${reached.tokens.length} ${reached.tokens.length === 1 ? "token" : "tokens"}`
                : ""
            }.`}
          </p>
          {collection.modes.map((mode, position) => {
            const reference = overrideOf(file, collection.id, mode, entry.path);
            const original = engine.get(entry.path, { [collection.id]: mode })?.$value;
            const fallback = isAlias(original) ? aliasTarget(original) : "its value";
            const key = `mode:${entry.path}:${mode}`;
            return (
              <div key={mode} className="token-edit-mode">
                {collection.modes.length > 1 ? <p className="inspector-name">{mode}</p> : null}
                <dl className="token-modes">
                  <div>
                    <dt>Default</dt>
                    <dd>
                      <Shown value={defaults[position]} />{" "}
                      <span className="muted token-chain">{fallback}</span>
                    </dd>
                  </div>
                  <div>
                    <dt>Now</dt>
                    <dd>
                      <Shown value={current[position]} />
                      {reference ? <span className="muted token-chain"> {reference}</span> : null}
                    </dd>
                  </div>
                </dl>
                <Field label={inMode("Points at", mode)}>
                  <Select
                    value={reference ?? DEFAULT}
                    onValueChange={({ value }) =>
                      commit(
                        withOverride(
                          file,
                          collection.id,
                          mode,
                          entry.path,
                          !value || value === DEFAULT ? undefined : value,
                        ),
                      )
                    }
                  >
                    <Option value={DEFAULT} label={`Default: ${fallback}`} />
                    {choices.map((choice) => (
                      <Option key={choice} value={choice} label={choice} />
                    ))}
                  </Select>
                </Field>
                {typed ? (
                  <div className="token-value">
                    <Field label={inMode("New value", mode)}>
                      <Input
                        value={draft(key)}
                        placeholder={TYPED_EXAMPLES[entry.type] ?? ""}
                        onValueChange={({ value }) => setDraft(key, value)}
                      />
                    </Field>
                    <Button variant="secondary" label="Use" onPress={() => applyValue(mode)} />
                  </div>
                ) : null}
              </div>
            );
          })}
          <IssueList issues={warnings} label="Warnings" />
        </Group>

        <Group title="Project primitives">
          {projectPrimitives(file).length === 0 ? (
            <p className="inspector-note muted">
              None yet. A new value creates one, named after the token and mode.
            </p>
          ) : (
            <ul className="token-list">
              {projectPrimitives(file).map(({ path: full, token }) => {
                const name = full.slice(file.namespace.length + 1);
                const value = {
                  mode: "value",
                  chain: [full],
                  ...formatValue(token.$type, token.$value),
                };
                return (
                  <li key={full}>
                    <details className="token-primitive">
                      <summary>
                        <Shown value={value} /> <code>{full}</code>
                      </summary>
                      <div className="token-value">
                        <Field label="Value">
                          <Input
                            value={draft(`value:${full}`)}
                            placeholder={value?.value}
                            onValueChange={({ value: next }) => setDraft(`value:${full}`, next)}
                          />
                        </Field>
                        <Button
                          variant="secondary"
                          label="Set"
                          onPress={() => {
                            const parsed = primitiveOf(token.$type, draft(`value:${full}`));
                            if ("error" in parsed)
                              setIssues([{ path: full, message: parsed.error }]);
                            else if (
                              commit(withPrimitive(file, name, { ...token, ...parsed.token }))
                            ) {
                              setDraft(`value:${full}`, "");
                            }
                          }}
                        />
                      </div>
                      <div className="token-value">
                        <Field label="Name">
                          <Input
                            value={draft(`name:${full}`)}
                            placeholder={name}
                            onValueChange={({ value: next }) => setDraft(`name:${full}`, next)}
                          />
                        </Field>
                        <Button
                          variant="secondary"
                          label="Rename"
                          onPress={() =>
                            commit(withRenamedPrimitive(file, name, draft(`name:${full}`).trim()))
                          }
                        />
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        label={`Remove ${full}`}
                        onPress={() =>
                          commit(withoutPrimitive(file, name), scope, `Removed ${full}.`)
                        }
                      />
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
          <details className="token-primitive">
            <summary>Add a primitive</summary>
            <Field label="Name" description={`After ${file.namespace}., like brand.600.`}>
              <Input
                value={draft("new:name")}
                onValueChange={({ value }) => setDraft("new:name", value)}
              />
            </Field>
            <Field label="Type">
              <Select
                value={draft("new:type") || "color"}
                onValueChange={({ value }) => setDraft("new:type", value ?? "color")}
              >
                {TYPED.map((type) => (
                  <Option key={type} value={type} label={type} />
                ))}
              </Select>
            </Field>
            <Field label="Value">
              <Input
                value={draft("new:value")}
                onValueChange={({ value }) => setDraft("new:value", value)}
              />
            </Field>
            <Button size="sm" variant="secondary" label="Add" onPress={addPrimitive} />
          </details>
        </Group>

        <Group title="Apply to">
          <fieldset className="choice">
            <legend className="sr-only">Apply to</legend>
            {(["preview", "site"] as const).map((value) => (
              <Button
                key={value}
                size="sm"
                variant={scope === value ? "secondary" : "ghost"}
                aria-pressed={scope === value}
                disabled={value === "site" && problems.length > 0}
                label={value === "preview" ? "Previews only" : "Whole site"}
                onPress={() => commit(file, value)}
              />
            ))}
          </fieldset>
          {problems.length > 0 ? (
            <ul className="inspector-events" aria-label="Why the whole site is off">
              {problems.map((problem) => (
                <li key={`${problem.mode} ${problem.foreground} ${problem.background}`}>
                  <code>{problem.foreground}</code> on <code>{problem.background}</code> in{" "}
                  {problem.mode} is {problem.ratio.toFixed(2)}:1. The docs need {problem.minimum}:1.
                </li>
              ))}
            </ul>
          ) : null}
          <div className="token-actions">
            <Button
              size="sm"
              variant="ghost"
              label="Reset everything"
              disabled={!stored}
              onPress={() => {
                setIssues([]);
                setMessage("Back to the Engine's tokens.");
                saveTokens(undefined);
              }}
            />
          </div>
          <p className="inspector-note muted">
            If a change makes the site unreadable, open any page with{" "}
            <a href={RESET_TOKENS}>{RESET_TOKENS}</a>.
          </p>
        </Group>

        <Group title="File">
          <div className="token-actions">
            <Button
              size="sm"
              variant="secondary"
              label="Export uiuxengine.tokens.json"
              onPress={() =>
                download("uiuxengine.tokens.json", exportFile(file), "application/json")
              }
            />
            <Button
              size="sm"
              variant="ghost"
              label="Export CSS"
              disabled={isEmpty(file)}
              onPress={() => download("uiuxengine.tokens.css", exportCSS(file), "text/css")}
            />
          </div>
          <label className="file-input">
            <span>Import a file</span>
            <input type="file" accept=".json,application/json" onChange={importFile} />
          </label>
          <p className="inspector-note muted">
            Set <code>tokens</code> in <code>uiuxengine.config.ts</code> to the file, and{" "}
            <code>generate</code> adds it to your CSS, manifest and Figma sync.{" "}
            <a href={guide}>Theming and density</a>.
          </p>
        </Group>
      </section>
    </>
  );
}
