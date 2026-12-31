import {
  acceptedIds,
  acceptsComponent,
  applyDefaults,
  type ComponentContract,
  type ContentItem,
  type DesignContext,
  type DesignDefinition,
  inSpecs,
  isContentItem,
  isPartVisible,
  type StateValues,
  slotItems,
} from "@uiuxengine/core";
import {
  Button,
  Checkbox,
  CodeBlock,
  Disclosure,
  Field,
  Input,
  Option,
  reactComponents,
  Select,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Toolbar,
} from "@uiuxengine/react";
import { collections } from "@uiuxengine/tokens";
import {
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { designs, siteComponents, words } from "../definitions.ts";
import { destinations, destinationURL, withURLs } from "../destinations.ts";
import { icons } from "../icons.ts";
import { layout, type NarrowView, type OutputView, store, useSetting } from "../store.ts";
import { reactExample } from "../workbench/code.ts";
import { type Controls, controlsOf, type StateControl } from "../workbench/controls.ts";
import {
  type Contracts,
  forcedAttributes,
  nodeIssues,
  nodeSpec,
  type SpecNode,
  shownSpec,
  startNode,
  type WorkbenchNode,
  withScenario,
} from "../workbench/node.ts";
import { stageProperties } from "../workbench/overrides.ts";
import { scenarios } from "../workbench/scenarios.ts";
import {
  type PartToken,
  partTokens,
  type TokenEntry,
  type TokenIndex,
  tokenIndex,
} from "../workbench/tokens.ts";
import { PanelSplitter } from "./panel-sizes.tsx";
import { Playground } from "./playground.tsx";
import { type SourceLocation, SourceView } from "./source.tsx";
import { Issues } from "./spec.tsx";
import {
  type ItemImages,
  OWN_SIZE,
  PreviewFrame,
  previewAddress,
  STAGE_WIDTHS,
  Stage,
  type StageSize,
  type StageWidth,
} from "./stage.tsx";
import { usePageModes, useStoredTokens } from "./token-store.ts";

const byId = new Map(siteComponents.map((entry) => [entry.contract.id, entry]));
const siteContracts: Contracts = new Map(
  siteComponents.map(({ contract }) => [contract.id, contract]),
);
const npm = new Set(reactComponents.map(({ contract }) => contract.id));

const COLOR_MODES = ["inherit", "light", "dark"] as const;
const DENSITIES = ["inherit", "compact", "standard", "comfortable"] as const;
const NONE = "(none)";
const EXAMPLE = "example";
/** What a framed preview's prop is until a person sets it, since its example may compute it. */
const AS_EXAMPLE = "(as the example)";

const WIDTH_LABELS: Readonly<Record<StageWidth, string>> = {
  full: "Full width",
  tablet: "Tablet",
  phone: "Phone",
};

/** What the bottom panel shows. */
const VIEW_LABELS: Readonly<Record<OutputView, string>> = {
  react: "React",
  spec: "Spec",
  agent: "Agent",
  events: "Events",
  source: "Source",
};

/** The narrow tier, where the inspector and the output take turns below the stage. */
const NARROW = "(max-width: 56em)";

/** Whether the page is on the narrow tier. While it hydrates it isn't, as on the server. */
function useNarrow(): boolean {
  return useSyncExternalStore(
    (listener) => {
      const query = window.matchMedia(NARROW);
      query.addEventListener("change", listener);
      return () => query.removeEventListener("change", listener);
    },
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}

/** Remembers a tab a person chose in the layout. */
function chooseTab(tabs: Partial<{ output: OutputView; narrow: NarrowView }>) {
  const current = store.get(layout);
  store.set(layout, { ...current, tabs: { ...current.tabs, ...tabs } });
}

/** The React prop of a contract event: `valueChange` is `onValueChange`. */
const eventProp = (event: string) => `on${event.charAt(0).toUpperCase()}${event.slice(1)}`;

/** Props with content slot items rendered as components, items within items included. */
function withElements(
  contract: ComponentContract,
  props: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...props };
  for (const [name, slot] of Object.entries(contract.slots ?? {})) {
    if (slot.kind !== "content" || props[name] === undefined) continue;
    const items = slotItems(props[name]).map((item, index) =>
      isContentItem(item) ? element(item, index) : (item as ReactNode),
    );
    result[name] = slot.multiple ? items : items[0];
  }
  return result;
}

function element(item: ContentItem, index: number): ReactNode {
  const entry = byId.get(item.component);
  if (!entry) return null;
  const Component = entry.component;
  const props = item.props ?? {};
  const key = entry.contract.item ? String(props[entry.contract.item.key]) : index;
  return <Component key={key} {...withElements(entry.contract, props)} />;
}

/** The handlers for a contract's events: each logs its payload and updates the state it requests. */
function handlers(
  contract: ComponentContract,
  log: (entry: string) => void,
  setState: (name: string, value: unknown) => void,
): Record<string, (payload?: Record<string, unknown>) => void> {
  const result: Record<string, (payload?: Record<string, unknown>) => void> = {};
  for (const event of Object.keys(contract.events ?? {})) {
    result[eventProp(event)] = (payload) => {
      log(payload ? `${event} ${JSON.stringify(payload)}` : event);
      for (const [name, def] of Object.entries(contract.state ?? {})) {
        if (def.event === event && payload && name in payload) setState(name, payload[name]);
      }
    };
  }
  return result;
}

interface Container {
  id: string;
  example: SpecNode;
}

export interface WorkbenchProps {
  /** The definition the workbench edits. */
  id: string;
  /** Its example spec, where the workbench starts. */
  example?: SpecNode;
  /** For an item, the definition it renders in and that definition's example. */
  container?: Container;
  /** Examples of the components the definition's single content slots take, to switch between. */
  examples: Record<string, SpecNode>;
  /** The folders of installed blocks, by id, for their imports. */
  blocks: Record<string, string>;
  /** The token reference page, relative to this page. */
  tokensPage: string;
  /** The site's root, relative to this page, for the links the stage shows. */
  root: string;
  /** A definition the site doesn't render, whose preview is on another site (ADR 0059). */
  framed?: FramedPreview;
  /** Where a block's files are. Components come from npm, so they have none. */
  source?: SourceLocation;
}

/** What stands for a Pro block's component and design, which the site doesn't have. */
export interface FramedPreview {
  title: string;
  contract: ComponentContract;
  images: ItemImages;
  /** The live preview's address, on an origin of its own. */
  preview: string;
}

let index: TokenIndex | undefined;
/** The token index, built on first use from the Engine's collections and the site's designs. */
const tokens = () => {
  index ??= tokenIndex(collections, designs.values());
  return index;
};

/**
 * A component on its own stage, with every prop, slot, state and visual state its contract and
 * design define in the inspector, and the same node as React and as a spec. Nothing in it is
 * specific to one component. A Pro block has the same page: its contract is public, so only what
 * needs its design or its source is missing.
 */
export function Workbench(props: WorkbenchProps) {
  const contract = props.framed?.contract ?? siteContracts.get(props.id);
  const design = designs.get(props.id);
  if (!contract || (!design && !props.framed)) return null;
  return <Bench {...props} contract={contract} design={design} />;
}

function Bench({
  contract,
  design,
  example,
  container,
  examples,
  blocks,
  tokensPage,
  root,
  framed,
  source,
}: WorkbenchProps & {
  contract: ComponentContract;
  design: DesignDefinition | undefined;
}) {
  const baseId = useId();
  const start = useMemo(() => startNode(contract, design, example), [contract, design, example]);
  const controls = useMemo(() => controlsOf(contract, design), [contract, design]);
  const contracts = useMemo(
    () => (framed ? new Map([...siteContracts, [contract.id, contract]]) : siteContracts),
    [framed, contract],
  );
  const options = scenarios[contract.id] ?? [];

  const [node, setNode] = useState(start);
  /** The props a person set in a framed preview. Its example keeps the others. */
  const [chosen, setChosen] = useState<Record<string, unknown>>({});
  const [size, setSize] = useState<StageSize>(OWN_SIZE);
  const screen = useRef<HTMLDivElement>(null);
  const [canFill, setCanFill] = useState(false);
  useEffect(() => setCanFill(document.fullscreenEnabled === true), []);
  const [scenario, setScenario] = useState(EXAMPLE);
  const [forced, setForced] = useState<StateValues>({});
  const [colorMode, setColorMode] = useState<string>("inherit");
  const [density, setDensity] = useState<string>("inherit");
  const [log, setLog] = useState<string[]>([]);
  const [generation, setGeneration] = useState(0);
  const { tabs, panels } = useSetting(layout);
  const narrow = useNarrow();
  const { stored } = useStoredTokens();
  const page = usePageModes();

  const restart = (next: WorkbenchNode) => {
    setNode(next);
    setChosen({});
    setForced({});
    setLog([]);
    setGeneration((value) => value + 1);
  };
  const chooseScenario = (value: string) => {
    setScenario(value);
    const chosen = options[Number(value)];
    restart(chosen ? withScenario(start, chosen) : start);
  };
  const reset = () => {
    setScenario(EXAMPLE);
    setColorMode("inherit");
    setDensity("inherit");
    setSize(OWN_SIZE);
    restart(start);
  };

  const set = (group: "props" | "slots" | "state", name: string, value: unknown) =>
    setNode((current) => ({ ...current, [group]: { ...current[group], [name]: value } }));
  /** Sets a prop of a framed preview, or gives it back to the example. */
  const setFramed = (name: string, value: unknown) => {
    const { [name]: _previous, ...others } = chosen;
    setChosen(value === undefined ? others : { ...others, [name]: value });
    set("props", name, value ?? start.props[name]);
  };
  const addLog = (entry: string) => setLog((current) => [entry, ...current].slice(0, 6));

  const issues = nodeIssues(contract, node);
  const spec = nodeSpec(node, contracts);
  const importOf = (component: string) => {
    const folder = blocks[component];
    return npm.has(component) || !folder ? "@uiuxengine/react" : `./blocks/${folder}/${folder}.tsx`;
  };
  const hasEvents = controls.events.length > 0;
  const ownSpec = container?.example ?? example;
  const views: readonly OutputView[] = [
    "react",
    "spec",
    "agent",
    ...(hasEvents ? (["events"] as const) : []),
    ...(source ? (["source"] as const) : []),
  ];
  const view = views.includes(tabs.output) ? tabs.output : "react";
  const outputShown = narrow ? tabs.narrow === "output" : panels.bottom;
  // The playground renders whole screens, so it waits until a person opens it, and then stays.
  const [playing, setPlaying] = useState(false);
  if (view === "agent" && outputShown && !playing) setPlaying(true);

  const shownMode = colorMode === "inherit" ? (page["color-mode"] as string) : colorMode;
  const shownDensity = density === "inherit" ? (page.density as string) : density;
  const width =
    (Object.keys(STAGE_WIDTHS) as StageWidth[]).find((name) => STAGE_WIDTHS[name] === size.width) ??
    "custom";

  const attributes = design
    ? forcedAttributes(contract, design, node.props, forced, node.state)
    : {};
  const own = {
    ...withElements(contract, {
      ...withURLs(contract, node.props, (name) => destinationURL(root, name)),
      ...node.slots,
    }),
    ...node.state,
    ...handlers(contract, addLog, (name, value) => set("state", name, value)),
    ...attributes,
  };

  let preview: ReactNode;
  const holder = container ? byId.get(container.id) : undefined;
  const holderDesign = container ? designs.get(container.id) : undefined;
  if (container && holder && holderDesign) {
    const slotName = Object.entries(holder.contract.slots ?? {}).find(
      ([, slot]) => slot.kind === "content" && acceptsComponent(slot, contract),
    )?.[0];
    const base = startNode(holder.contract, holderDesign, container.example);
    const key = contract.item?.key;
    const edited: ContentItem = { component: contract.id, props: own };
    const others = slotItems(slotName ? base.slots[slotName] : undefined).filter(
      (item) =>
        !(isContentItem(item) && key !== undefined && item.props?.[key] === node.props[key]),
    );
    const Holder = holder.component;
    const holderAttributes = forcedAttributes(
      holder.contract,
      holderDesign,
      base.props,
      { open: true },
      {},
    );
    preview = (
      <Holder
        {...withElements(holder.contract, {
          ...base.props,
          ...base.slots,
          ...(slotName ? { [slotName]: [edited, ...others] } : {}),
        })}
        {...holderAttributes}
      />
    );
  } else {
    const Component = byId.get(contract.id)?.component;
    preview = Component ? <Component {...own} /> : null;
    if (contract.id === "uiux.tab-panel") {
      const value = typeof own.value === "string" ? own.value : "";
      preview = (
        <Tabs value={value}>
          <TabList accessibleLabel="Example">
            <Tab value={value} label={value || "Tab"} />
          </TabList>
          {preview}
        </Tabs>
      );
    }
  }

  return (
    <>
      <section className="stage-area" aria-labelledby={`${baseId}stage`}>
        <h2 id={`${baseId}stage`} className="sr-only">
          Workbench
        </h2>
        <Toolbar className="stage-bar" accessibleLabel="Stage">
          {options.length > 0 ? (
            <Field label="Start from">
              <Select
                value={scenario}
                onValueChange={({ value }) => chooseScenario(value ?? EXAMPLE)}
              >
                <Option value={EXAMPLE} label="The example" />
                {options.map((option, index) => (
                  <Option key={option.title} value={String(index)} label={option.title} />
                ))}
              </Select>
            </Field>
          ) : null}
          <Field label="Width">
            <Select
              value={width}
              onValueChange={({ value }) => {
                if (value && value in STAGE_WIDTHS) {
                  setSize({ ...size, width: STAGE_WIDTHS[value as StageWidth] });
                }
              }}
            >
              {(Object.keys(STAGE_WIDTHS) as StageWidth[]).map((name) => (
                <Option key={name} value={name} label={WIDTH_LABELS[name]} />
              ))}
              {width === "custom" ? <Option value="custom" label={`${size.width} pixels`} /> : null}
            </Select>
          </Field>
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
          {canFill ? (
            <Button
              variant="ghost"
              label="Full screen"
              onPress={() =>
                void screen.current?.requestFullscreen().catch(() => setCanFill(false))
              }
            />
          ) : null}
          <Button variant="ghost" label="Reset" onPress={reset} />
        </Toolbar>
        <Stage size={size} onSize={setSize} screen={screen}>
          {framed ? (
            <PreviewFrame
              key={generation}
              title={framed.title}
              images={framed.images}
              address={previewAddress(framed.preview, {
                mode: shownMode ?? "light",
                density: shownDensity ?? "standard",
                props: chosen,
              })}
            />
          ) : (
            <div
              className="stage"
              data-uiux-color-mode={colorMode === "inherit" ? undefined : colorMode}
              data-uiux-density={density === "inherit" ? undefined : density}
              style={
                stored?.scope === "preview"
                  ? stageProperties(stored.file, { "color-mode": shownMode, density: shownDensity })
                  : undefined
              }
              key={generation}
              onClickCapture={(event) => {
                const link = (event.target as Element).closest("a[href]");
                if (!link) return;
                event.preventDefault();
                addLog(`Link to ${link.getAttribute("href")}, not followed in the stage`);
              }}
            >
              {preview}
            </div>
          )}
        </Stage>
        {container ? (
          <p className="muted stage-note">
            Shown in a {byId.get(container.id)?.contract.name}, held open, because its role needs
            that container.
          </p>
        ) : null}
        {issues.length > 0 ? (
          <div className="stage-issues" role="status">
            <Issues issues={issues} />
          </div>
        ) : null}
      </section>
      <Tabs
        value={tabs.narrow}
        onValueChange={({ value }) => {
          if (value === "inspector" || value === "output") chooseTab({ narrow: value });
        }}
      >
        {narrow ? (
          <TabList className="narrow-tabs" accessibleLabel="Panels">
            <Tab value="inspector" label="Inspector" />
            <Tab value="output" label="Output" />
          </TabList>
        ) : null}
        <section className="bottom-panel" id="bottom-panel" aria-label="Output">
          <PanelSplitter panel="bottom" />
          <TabPanel value="output" className="narrow-panel" tabIndex={-1}>
            <Tabs
              value={view}
              onValueChange={({ value }) => {
                const next = views.find((name) => name === value);
                if (next) chooseTab({ output: next });
              }}
            >
              <div className="bottom-bar">
                <TabList accessibleLabel="Output">
                  {views.map((name) => (
                    <Tab key={name} value={name} label={VIEW_LABELS[name]} />
                  ))}
                </TabList>
              </div>
              <TabPanel value="react" className="output-panel" tabIndex={-1}>
                <CodeBlock
                  className="panel-code"
                  accessibleLabel="React code"
                  code={reactExample(
                    {
                      ...spec,
                      props: withURLs(
                        contract,
                        spec.props ?? {},
                        (name) => destinations[name]?.path,
                      ),
                    },
                    importOf,
                  )}
                />
              </TabPanel>
              <TabPanel value="spec" className="output-panel" tabIndex={-1}>
                <CodeBlock
                  className="panel-code"
                  accessibleLabel="Spec"
                  code={JSON.stringify(shownSpec(node, contracts, start, example), null, 2)}
                />
              </TabPanel>
              <TabPanel value="agent" className="output-panel" tabIndex={-1}>
                {playing ? (
                  <Playground
                    root={root}
                    own={
                      ownSpec && !framed && inSpecs(contract)
                        ? { title: words(contract.name), spec: ownSpec }
                        : undefined
                    }
                  />
                ) : null}
              </TabPanel>
              {hasEvents ? (
                <TabPanel value="events" className="output-panel" tabIndex={-1}>
                  <Events
                    baseId={baseId}
                    contract={contract}
                    events={controls.events}
                    log={framed ? undefined : log}
                  />
                </TabPanel>
              ) : null}
              {source ? (
                <TabPanel value="source" className="output-panel" tabIndex={-1}>
                  <SourceView location={source} open={view === "source" && outputShown} />
                </TabPanel>
              ) : null}
            </Tabs>
          </TabPanel>
        </section>
        <section className="inspector" id="inspector" aria-labelledby={`${baseId}inspector`}>
          <PanelSplitter panel="inspector" />
          <TabPanel value="inspector" className="narrow-panel" tabIndex={-1}>
            <h2 id={`${baseId}inspector`}>Inspector</h2>
            <Inspector
              contract={contract}
              contracts={contracts}
              controls={controls}
              node={node}
              forced={forced}
              examples={examples}
              set={set}
              force={(name, value) => setForced((current) => ({ ...current, [name]: value }))}
              {...(framed ? { framed: { chosen, set: setFramed } } : {})}
            />
            {design ? (
              <PartTokens
                design={design}
                context={{
                  props: applyDefaults(contract, { ...node.props, ...node.slots }),
                  states: forced,
                  state: node.state,
                }}
                tokensPage={tokensPage}
              />
            ) : (
              <Group title="Tokens">
                <p className="muted inspector-note">
                  Comes with the source: the design says which token each part uses.
                </p>
              </Group>
            )}
          </TabPanel>
        </section>
      </Tabs>
    </>
  );
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="inspector-group">
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

function Choose({
  label,
  value,
  values,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  values: readonly { value: string; label: string }[];
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <Select
        value={value}
        disabled={disabled === true}
        onValueChange={({ value: next }) => onChange(next ?? NONE)}
      >
        {values.map((option) => (
          <Option key={option.value} value={option.value} label={option.label} />
        ))}
      </Select>
    </Field>
  );
}

const same = (value: string) => ({ value, label: value });

/** The choices of a prop that is on, off, or in a framed preview as its example has it. */
const FRAMED_BOOLEAN = [
  same(AS_EXAMPLE),
  { value: "true", label: "On" },
  { value: "false", label: "Off" },
];

function Inspector({
  contract,
  contracts,
  controls,
  node,
  forced,
  examples,
  set,
  force,
  framed,
}: {
  contract: ComponentContract;
  contracts: Contracts;
  controls: Controls;
  node: WorkbenchNode;
  forced: StateValues;
  examples: Record<string, SpecNode>;
  set: (group: "props" | "slots" | "state", name: string, value: unknown) => void;
  force: (name: string, value: string | boolean) => void;
  /** For a framed preview, the props a person set, and what sets one or gives it back. */
  framed?: {
    chosen: Readonly<Record<string, unknown>>;
    set: (name: string, value: unknown) => void;
  };
}) {
  const setProp = framed?.set ?? ((name: string, value: unknown) => set("props", name, value));
  const placeholder = framed ? "As the example" : undefined;
  return (
    <>
      {controls.props.length > 0 ? (
        <Group title="Props">
          {controls.props.map(({ name, def }) => {
            const value = (framed?.chosen ?? node.props)[name];
            switch (def.kind) {
              case "enum": {
                const none = framed ? AS_EXAMPLE : NONE;
                const unset =
                  !framed && (def.required || def.default !== undefined) ? [] : [same(none)];
                return (
                  <Choose
                    key={name}
                    label={name}
                    value={String(value ?? (framed ? none : (def.default ?? none)))}
                    values={[...unset, ...def.values.map(same)]}
                    onChange={(next) => setProp(name, next === none ? undefined : next)}
                  />
                );
              }
              case "boolean":
                if (framed) {
                  return (
                    <Choose
                      key={name}
                      label={name}
                      value={String(value ?? AS_EXAMPLE)}
                      values={FRAMED_BOOLEAN}
                      onChange={(next) =>
                        setProp(name, next === AS_EXAMPLE ? undefined : next === "true")
                      }
                    />
                  );
                }
                return (
                  <Checkbox
                    key={name}
                    label={name}
                    checked={(value ?? def.default) === true}
                    onCheckedChange={({ checked }) => setProp(name, checked)}
                  />
                );
              case "number":
                return (
                  <Field key={name} label={name}>
                    <Input
                      type="number"
                      {...(def.min === undefined ? {} : { min: def.min })}
                      {...(def.max === undefined ? {} : { max: def.max })}
                      value={typeof value === "number" ? String(value) : ""}
                      {...(placeholder ? { placeholder } : {})}
                      onValueChange={({ value: next }) =>
                        setProp(name, next === "" ? undefined : Number(next))
                      }
                    />
                  </Field>
                );
              default:
                // A framed preview takes no destination, since one is a URL.
                if (framed && def.kind === "destination") {
                  return (
                    <div key={name} className="inspector-read">
                      <span className="inspector-name">{name}</span>
                      <span className="muted">As the example</span>
                    </div>
                  );
                }
                return (
                  <Field key={name} label={name}>
                    <Input
                      value={typeof value === "string" ? value : ""}
                      {...(placeholder ? { placeholder } : {})}
                      onValueChange={({ value: next }) =>
                        setProp(name, next === "" ? undefined : next)
                      }
                    />
                  </Field>
                );
            }
          })}
        </Group>
      ) : null}

      {controls.slots.length > 0 ? (
        <Group title="Slots">
          {controls.slots.map((slot) => {
            const value = node.slots[slot.name];
            if (slot.kind === "icon" && !framed) {
              const id = (value as { id?: string } | undefined)?.id ?? NONE;
              return (
                <Choose
                  key={slot.name}
                  label={slot.name}
                  value={id}
                  values={[same(NONE), ...Object.keys(icons).map(same)]}
                  onChange={(next) =>
                    set("slots", slot.name, next === NONE ? undefined : { type: "icon", id: next })
                  }
                />
              );
            }
            const items = slotItems(value).filter(isContentItem);
            if (framed || slot.kind === "icon") {
              const names = items.map((item) => contracts.get(item.component)?.name);
              const icon = slot.kind === "icon" ? (value as { id?: string } | undefined)?.id : "";
              return (
                <div key={slot.name} className="inspector-read">
                  <span className="inspector-name">{slot.name}</span>
                  <span className="muted">{icon || names.join(", ") || "Empty"}</span>
                </div>
              );
            }
            const choices = acceptedIds(slot.def).filter((accepted) => examples[accepted]);
            if (!slot.def.multiple && choices.length > 1) {
              const current = items[0]?.component ?? NONE;
              return (
                <Choose
                  key={slot.name}
                  label={slot.name}
                  value={current}
                  values={[
                    ...(slot.def.required ? [] : [same(NONE)]),
                    ...choices.map((accepted) => ({
                      value: accepted,
                      label: contracts.get(accepted)?.name ?? accepted,
                    })),
                  ]}
                  onChange={(next) => {
                    const spec = examples[next];
                    set("slots", slot.name, spec ? itemOf(spec) : undefined);
                  }}
                />
              );
            }
            return (
              <div key={slot.name} className="inspector-read">
                <span className="inspector-name">{slot.name}</span>
                <span className="muted">
                  {items.length === 0
                    ? "Empty"
                    : items.map((item) => contracts.get(item.component)?.name).join(", ")}
                </span>
              </div>
            );
          })}
        </Group>
      ) : null}

      {controls.state.length > 0 ? (
        <Group title="State">
          {controls.state.map((state) => (
            <StateInput
              key={state.name}
              state={state}
              node={node}
              owner={contract.item !== undefined}
              onChange={(value) => set("state", state.name, value)}
            />
          ))}
        </Group>
      ) : null}

      {controls.visual.length > 0 ? (
        <Group title="Visual state">
          {controls.visual.map(({ name, values, suppressedBy }) => {
            const holding = suppressedBy.filter((prop) => node.props[prop] === true);
            const note =
              holding.length > 0 ? (
                <p className="muted inspector-note">At rest while {holding.join(" and ")} is on.</p>
              ) : null;
            if (typeof values[0] === "boolean") {
              return (
                <div key={name}>
                  <Checkbox
                    label={name}
                    checked={forced[name] === true}
                    disabled={holding.length > 0}
                    onCheckedChange={({ checked }) => force(name, checked)}
                  />
                  {note}
                </div>
              );
            }
            return (
              <div key={name}>
                <Choose
                  label={name}
                  value={String(forced[name] ?? values[0])}
                  values={values.map((value) => same(String(value)))}
                  disabled={holding.length > 0}
                  onChange={(next) => force(name, next)}
                />
                {note}
              </div>
            );
          })}
        </Group>
      ) : null}
    </>
  );
}

/**
 * The events the component emits, and the latest it emitted, newest first. A framed preview sends
 * the page nothing, so it has no log.
 */
function Events({
  baseId,
  contract,
  events,
  log,
}: {
  baseId: string;
  contract: ComponentContract;
  events: readonly string[];
  log: readonly string[] | undefined;
}) {
  return (
    <section
      className="events"
      aria-label="Events"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users scroll the log in a short panel
      tabIndex={0}
    >
      <div>
        <p className="inspector-name" id={`${baseId}log`}>
          Log
        </p>
        {log ? (
          <ol className="event-log" aria-labelledby={`${baseId}log`} aria-live="polite">
            {log.length === 0 ? <li className="muted">Nothing yet. Use the component.</li> : null}
            {log.map((entry, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the log only grows at the start
              <li key={`${log.length - index}`}>
                <code>{entry}</code>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted inspector-note">
            Not shown here: the preview is a site of its own, which sends this page nothing.
          </p>
        )}
      </div>
      <div>
        <p className="inspector-name">Events</p>
        <ul className="inspector-events">
          {events.map((event) => (
            <li key={event}>
              <code>{event}</code>{" "}
              <span className="muted">{contract.events?.[event]?.description}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** A token's values in each mode, with the aliases followed to reach each. */
export function ModeValues({ entry }: { entry: TokenEntry }) {
  return (
    <dl className="token-modes">
      {entry.modes.map((mode) => (
        <div key={mode.mode}>
          <dt>{mode.mode}</dt>
          <dd>
            {mode.color ? (
              <span className="swatch" style={{ background: mode.color }} aria-hidden="true" />
            ) : null}
            <code>{mode.value}</code>
            {mode.chain.length > 1 ? (
              <span className="muted token-chain"> via {mode.chain.slice(1).join(" → ")}</span>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The tokens each visible part uses for the current props, state and forced states, and the rule
 * that set each one.
 */
function PartTokens({
  design,
  context,
  tokensPage,
}: {
  design: DesignDefinition;
  context: DesignContext;
  tokensPage: string;
}) {
  const byPart = new Map<string, PartToken[]>();
  for (const used of partTokens(design, context)) {
    if (!isPartVisible(design, used.part, context)) continue;
    byPart.set(used.part, [...(byPart.get(used.part) ?? []), used]);
  }
  return (
    <Group title="Tokens">
      {[...byPart].map(([part, used]) => (
        <Disclosure key={part} label={`${part} (${used.length})`}>
          <ul className="token-list">
            {used.map(({ property, token, rule }) => {
              const entry = tokens().get(token);
              return (
                <li key={property}>
                  <span className="inspector-name">{property}</span>{" "}
                  <a href={`${tokensPage}#${token}`}>{token}</a>
                  {rule ? <span className="muted"> from rule {rule}</span> : null}
                  {entry ? <ModeValues entry={entry} /> : null}
                </li>
              );
            })}
          </ul>
        </Disclosure>
      ))}
    </Group>
  );
}

/** A spec node as a content item, its slots among its props. */
function itemOf(spec: SpecNode): ContentItem {
  const props: Record<string, unknown> = { ...spec.props };
  for (const [name, value] of Object.entries(spec.slots ?? {})) {
    props[name] = Array.isArray(value)
      ? value.map((item) => itemOf(item as SpecNode))
      : typeof value === "object" && value !== null && "component" in value
        ? itemOf(value as SpecNode)
        : value;
  }
  return { component: spec.component, props };
}

function StateInput({
  state,
  node,
  owner,
  onChange,
}: {
  state: StateControl;
  node: WorkbenchNode;
  owner: boolean;
  onChange: (value: unknown) => void;
}) {
  const value = node.state[state.name];
  if (!state.controllable) {
    return (
      <div className="inspector-read">
        <span className="inspector-name">{state.name}</span>
        <span className="muted">
          {owner
            ? "Set by the component it belongs to. Force how it looks under Visual state."
            : "Set by the component that contains this one."}
        </span>
      </div>
    );
  }
  if (state.def.kind === "boolean") {
    return (
      <Checkbox
        label={state.name}
        checked={value === true}
        onCheckedChange={({ checked }) => onChange(checked)}
      />
    );
  }
  if (state.def.kind === "text" && state.keys) {
    const keys = slotItems(node.slots[state.keys])
      .filter(isContentItem)
      .flatMap((item) => {
        const descriptor = siteContracts.get(item.component)?.item;
        const key = descriptor ? item.props?.[descriptor.key] : undefined;
        return typeof key === "string" ? [key] : [];
      });
    return (
      <Choose
        label={state.name}
        value={typeof value === "string" ? value : NONE}
        values={[same(NONE), ...keys.map(same)]}
        onChange={(next) => onChange(next === NONE ? null : next)}
      />
    );
  }
  if (state.def.kind === "text") {
    return (
      <Field label={state.name}>
        <Input
          value={typeof value === "string" ? value : ""}
          onValueChange={({ value: next }) => onChange(next)}
        />
      </Field>
    );
  }
  return (
    <div className="inspector-read">
      <span className="inspector-name">{state.name}</span>
      <code>{JSON.stringify(value)}</code>
    </div>
  );
}
