import { components as engineComponents, screenGuide } from "@uiuxengine/components";
import {
  acceptedIds,
  type ComponentContract,
  type ContentItem,
  componentAlias,
  componentClass,
  type EngineManifest,
  type IconRef,
  inSpecs,
  isContentItem,
  isPropBinding,
  type JsonSchema,
  type ManifestComponent,
  payloadSchema,
  type SpecNode,
  slotItems,
  stateSchema,
  textContentProp,
  toJSONSchema,
  walkDesign,
} from "@uiuxengine/core";
import type { Access, RegistryItem } from "./registry-item.ts";

/** Format of agent indexes. Goes up when a reader of the previous format would misread one. */
export const AGENT_INDEX_VERSION = 1;

/**
 * Where a definition comes from: an npm package, a registry item a project copies, or the
 * project's own definitions.
 */
export type DefinitionSource = "npm" | "registry" | "project";

/** What an agent needs to know about one definition. Every field is derived, none is written. */
export interface AgentDefinition {
  id: string;
  /** The short name specs may use, for Engine components only. */
  alias?: string;
  name: string;
  version: string;
  source: DefinitionSource;
  description: string;
  guidelines: string[];
  className: string;
  /** JSON Schema of the props. */
  schema: JsonSchema;
  /** The events it reports, each with JSON Schema for its payload, which bound actions take. */
  events: AgentEvent[];
  /** JSON Schema for a spec node's `state`: first values, or the shared state to follow. */
  state?: JsonSchema;
  /** A valid spec built from the design's placeholders. */
  example: SpecNode;
  /** How a project gets it, when it doesn't have it already. */
  install?: string;
  access?: Access;
}

export interface AgentEvent {
  name: string;
  description?: string;
  /** JSON Schema for the payload. `{ "not": {} }` when the event reports nothing. */
  payload: JsonSchema;
  /** Whether it is a person choosing to do something, which can open a modal component. */
  activation?: true;
}

export interface AgentIndex {
  agentIndexVersion: typeof AGENT_INDEX_VERSION;
  engineVersion: string;
  definitions: AgentDefinition[];
}

/** A contract's name in words, as a label would say it: "Filter bar" for `filterBar`. */
function nameInWords(name: string): string {
  const words = name.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`);
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * A design's placeholder item as a spec node. A design gives an item's props and slots together, and
 * a spec keeps slots apart, at every depth.
 */
function itemSpec(item: ContentItem, contracts: ReadonlyMap<string, ComponentContract>): SpecNode {
  const slots = contracts.get(item.component)?.slots ?? {};
  const own: Record<string, unknown> = {};
  const filled: Record<string, IconRef | SpecNode | SpecNode[]> = {};
  for (const [name, value] of Object.entries(item.props ?? {})) {
    const slot = Object.hasOwn(slots, name) ? slots[name] : undefined;
    if (!slot) own[name] = value;
    else if (slot.kind === "icon") filled[name] = value as IconRef;
    else {
      const items = slotItems(value)
        .filter(isContentItem)
        .map((nested) => itemSpec(nested, contracts));
      const [first] = items;
      if (slot.multiple) filled[name] = items;
      else if (first) filled[name] = first;
    }
  }
  return {
    component: item.component,
    ...(Object.keys(own).length > 0 ? { props: own } : {}),
    ...(Object.keys(filled).length > 0 ? { slots: filled } : {}),
  };
}

/**
 * A modal component's example with what opens and closes it (ADR 0063): a Button before it in a
 * Stack, and each item that a person can activate. Without a Stack and a Button, the component
 * declares the state itself, for the host's spec to move up.
 */
function openedByButton(
  example: SpecNode,
  open: string,
  contracts: ReadonlyMap<string, ComponentContract>,
): SpecNode {
  const closes = (value: IconRef | SpecNode): IconRef | SpecNode => {
    if (!("component" in value)) return value;
    const events = Object.entries(contracts.get(value.component)?.events ?? {});
    const activation = events.find(([, def]) => def.activation)?.[0];
    return activation ? { ...value, events: { [activation]: { set: { [open]: false } } } } : value;
  };
  const slots = Object.fromEntries(
    Object.entries(example.slots ?? {}).map(([name, value]) => [
      name,
      Array.isArray(value) ? (value.map(closes) as SpecNode[]) : closes(value),
    ]),
  );
  const modal: SpecNode = { ...example, state: { [open]: { shared: open } }, slots };
  if (!contracts.has("uiux.stack") || !contracts.has("uiux.button")) {
    return { ...modal, shared: { [open]: false } };
  }
  return {
    component: "uiux.stack",
    shared: { [open]: false },
    slots: {
      items: [
        {
          component: "uiux.button",
          props: { label: "Open" },
          events: { press: { set: { [open]: true } } },
        },
        modal,
      ],
    },
  };
}

/** Item fields the index reads, so a registry index entry without file contents is enough. */
export type IndexedItem = Pick<RegistryItem, "name" | "id" | "access">;

const npmIds = new Set<string>(engineComponents.map(({ contract }) => contract.id));

/**
 * A spec of the component as its design previews it: text props and slots get the design's
 * placeholders, and content slots get the placeholder items, so agents see a realistic, valid use.
 * With `usable`, the components a spec can use, a placeholder item a spec can't use is replaced
 * with an example of the first one the slot accepts that it can, which the slot's owner names
 * when it labels the slot's item. `definitions` says which of a nested item's props are slots, and
 * defaults to the components a spec can use. A modal component's example starts with the Button that
 * opens it.
 */
export function exampleSpec(
  component: ManifestComponent,
  usable?: readonly ManifestComponent[],
  definitions: readonly ManifestComponent[] = usable ?? [],
): SpecNode {
  const { contract, design } = component;
  const contracts = new Map(definitions.map((entry) => [entry.id, entry.contract]));
  const usableById = usable && new Map(usable.map((entry) => [entry.id, entry]));
  const itemsFor = (slot: string, placeholder: readonly SpecNode[]): SpecNode[] => {
    const def = contract.slots?.[slot];
    if (!usableById || def?.kind !== "content") return [...placeholder];
    if (placeholder.every((item) => usableById.has(item.component))) return [...placeholder];
    const substitute = acceptedIds(def)
      .map((id) => usableById.get(id))
      .find(Boolean);
    if (!substitute) return [];
    const example = exampleSpec(substitute, usable, definitions);
    if (contract.semantics.slots?.[slot]?.labelledBy !== undefined && example.props) {
      const named = new Set(
        [substitute.contract.semantics, ...Object.values(substitute.contract.semantics.parts ?? {})]
          .map((semantics) => semantics.label)
          .filter(Boolean),
      );
      const props = Object.fromEntries(
        Object.entries(example.props).filter(([prop]) => !named.has(prop)),
      );
      return [
        {
          component: example.component,
          ...(Object.keys(props).length > 0 ? { props } : {}),
          ...(example.slots ? { slots: example.slots } : {}),
        },
      ];
    }
    return [example];
  };
  const props: Record<string, unknown> = {};
  const slots: Record<string, IconRef | SpecNode | SpecNode[]> = {};
  const textProp = (name: string) => contract.props[name]?.kind === "text";
  walkDesign(design.root, (node) => {
    const shown = node.kind === "text" ? textContentProp(node) : undefined;
    if (node.kind === "text" && node.placeholder && shown && textProp(shown)) {
      props[shown] ??= node.placeholder;
    }
    if (node.kind === "instance") {
      for (const binding of Object.values(node.props)) {
        if (isPropBinding(binding) && binding.placeholder !== undefined && textProp(binding.prop)) {
          props[binding.prop] ??= binding.placeholder;
        }
      }
    }
    if (node.kind === "icon" && "slot" in node.source && node.placeholder) {
      slots[node.source.slot] = { type: "icon", id: node.placeholder.id };
    }
    if (node.kind === "slot" && node.placeholder?.length) {
      const slot = contract.slots?.[node.source.slot];
      const items = itemsFor(
        node.source.slot,
        node.placeholder.map((item) => itemSpec(item, contracts)),
      );
      slots[node.source.slot] =
        slot?.kind === "content" && slot.multiple ? items : (items[0] ?? []);
    }
  });
  const name = nameInWords(contract.name);
  for (const semantics of [contract.semantics, ...Object.values(contract.semantics.parts ?? {})]) {
    // A name that is shown already names it, and a second one would hide it from a screen reader.
    if (semantics.visibleLabel && props[semantics.visibleLabel] !== undefined) continue;
    if (semantics.label) props[semantics.label] ??= name;
  }
  for (const [prop, def] of Object.entries(contract.props)) {
    if (def.kind === "text" && def.required) props[prop] ??= prop;
    if (def.kind === "destination" && def.required) props[prop] ??= "home";
  }
  const example: SpecNode = {
    component: contract.id,
    ...(Object.keys(props).length > 0 ? { props } : {}),
    ...(Object.keys(slots).length > 0 ? { slots } : {}),
  };
  return contract.modal ? openedByButton(example, contract.modal.open, contracts) : example;
}

/**
 * The command that installs a registry item, by the CLI's scoped package name. Its bin name alone
 * is someone else's npm package, which would run wherever the CLI isn't installed.
 */
export function addCommand(name: string, registry?: string): string {
  return `npx @uiuxengine/cli add ${name}${registry ? ` --registry ${registry}` : ""}`;
}

/**
 * A definition for agents from a contract alone, which a catalogue has without the design
 * (ADR 0059). What a contract can't say is given: where it comes from and an example.
 */
export function contractDefinition(
  contract: ComponentContract,
  given: Pick<AgentDefinition, "source" | "example" | "install" | "access">,
): AgentDefinition {
  const alias = componentAlias(contract.id);
  return {
    id: contract.id,
    ...(alias ? { alias } : {}),
    name: contract.name,
    version: contract.version,
    source: given.source,
    description: contract.description ?? "",
    guidelines: [...(contract.guidelines ?? [])],
    className: componentClass(contract),
    schema: toJSONSchema(contract),
    events: Object.entries(contract.events ?? {}).map(([name, def]) => ({
      name,
      ...(def.description ? { description: def.description } : {}),
      payload: payloadSchema(def.payload),
      ...(def.activation ? { activation: true as const } : {}),
    })),
    ...(Object.values(contract.state ?? {}).some((def) => def.event !== undefined)
      ? { state: stateSchema(contract) }
      : {}),
    example: given.example,
    ...(given.install ? { install: given.install } : {}),
    ...(given.access ? { access: given.access } : {}),
  };
}

export interface AgentIndexOptions {
  /** The registry the install commands name, when it isn't the project's default. */
  registry?: string;
}

/**
 * The agent index of a manifest: the definitions a spec can use. A definition with a registry item
 * is a `registry` definition, one of the Engine's npm components is `npm`, and anything else is
 * the project's own.
 */
export function agentIndex(
  manifest: EngineManifest,
  items: readonly IndexedItem[] = [],
  options: AgentIndexOptions = {},
): AgentIndex {
  const byId = new Map(items.map((item) => [item.id, item]));
  const usable = manifest.components.filter(({ contract }) => inSpecs(contract));
  return {
    agentIndexVersion: AGENT_INDEX_VERSION,
    engineVersion: manifest.engineVersion,
    definitions: usable.map((component) => {
      const { contract } = component;
      const item = byId.get(component.id);
      const source: DefinitionSource = item
        ? "registry"
        : npmIds.has(component.id)
          ? "npm"
          : "project";
      const install =
        source === "registry" && item
          ? addCommand(item.name, options.registry)
          : source === "npm"
            ? "npm install @uiuxengine/react"
            : undefined;
      return contractDefinition(contract, {
        source,
        example: exampleSpec(component, usable, manifest.components),
        ...(install ? { install } : {}),
        ...(item ? { access: item.access } : {}),
      });
    }),
  };
}

const sections: Record<DefinitionSource, string> = {
  npm: "Components",
  registry: "Blocks",
  project: "Project components",
};

/** A definition's props and slots, each with what it takes, from its JSON Schema. */
function fieldLines(schema: JsonSchema): string[] {
  const required = (schema.required ?? []) as readonly string[];
  const props: string[] = [];
  const slots: string[] = [];
  for (const [name, field] of Object.entries((schema.properties ?? {}) as Fields)) {
    const item = field.items ?? field;
    const slot = field.$ref !== undefined ? "an icon" : item.properties && accepted(item);
    const values = field.enum?.map((value) => `\`${value}\``).join(" or ");
    const takes = slot ? `${slot}${field.items ? ", several" : ""}` : (values ?? field.type);
    const text = `\`${name}\` (${takes}${required.includes(name) ? ", required" : ""})`;
    (slot ? slots : props).push(text);
  }
  return [
    ...(props.length > 0 ? ["", `Props: ${props.join(", ")}.`] : []),
    ...(slots.length > 0 ? ["", `Slots: ${slots.join(", ")}.`] : []),
  ];
}

interface Field {
  type?: string;
  enum?: readonly unknown[];
  $ref?: string;
  items?: Field;
  properties?: { component?: { enum?: readonly string[] } };
}
type Fields = Readonly<Record<string, Field>>;

/** The components a content slot takes. */
const accepted = (item: Field) =>
  item.properties?.component?.enum?.map((id) => `\`${id}\``).join(" or ") ?? "any component";

/** The index as an `llms.txt`: a summary, how to put a screen together, then each definition with its guidelines and example. */
export function llmsTxt(index: AgentIndex): string {
  const lines = [
    "# UI/UX Engine",
    "",
    "> Framework-independent interface components. One serializable definition per component drives React, Figma and declarative specs.",
    "",
    `Engine ${index.engineVersion}. A spec names a component by its full id; Engine components also accept their alias. Validate specs before rendering them.`,
    "",
    "## Specs",
    "",
    "- A spec is one node or a list of them: `{ component, key?, shared?, props?, state?, slots?, events? }`. Lay a screen out with `stack`.",
    '- `shared` names state for a node and everything below it, each with a first value: `{ "email": "", "confirming": false }`.',
    '- `state` takes a first value, or follows shared state both ways: `{ "value": { "shared": "email" } }`.',
    '- An event sets shared state, runs an action the host registered, or both: `{ "press": { "action": "settings.save", "payload": { "email": { "shared": "email" } }, "set": { "confirming": false } } }`.',
    "- A dialog opens only when a person activates something, such as a Button's press, that sets the shared boolean its `open` follows to `true`. That boolean starts as `false`.",
    "- There are no expressions, conditions or templates.",
    "- Write the JSON without indentation or line breaks: the same spec then takes half the tokens.",
    "",
    "## Screens",
    "",
    ...screenGuide.guidelines.map((guideline) => `- ${guideline}`),
    ...screenGuide.examples.flatMap(({ title, spec }) => [
      "",
      `${title}:`,
      "",
      "```json",
      JSON.stringify(spec),
      "```",
    ]),
  ];
  for (const source of ["npm", "registry", "project"] as const) {
    const definitions = index.definitions.filter((definition) => definition.source === source);
    if (definitions.length === 0) continue;
    lines.push("", `## ${sections[source]}`);
    for (const definition of definitions) {
      lines.push(
        "",
        `### ${definition.id}${definition.alias ? ` (alias \`${definition.alias}\`)` : ""}`,
        "",
        definition.description,
      );
      if (definition.guidelines.length > 0) {
        lines.push("", ...definition.guidelines.map((guideline) => `- ${guideline}`));
      }
      lines.push(...fieldLines(definition.schema));
      if (definition.events.length > 0) {
        const events = definition.events.map((event) => {
          const fields = Object.keys(
            (event.payload.properties as Record<string, unknown> | undefined) ?? {},
          );
          return fields.length > 0
            ? `\`${event.name}\` (${fields.join(", ")})`
            : `\`${event.name}\``;
        });
        lines.push("", `Events: ${events.join(", ")}.`);
      }
      const state = Object.keys(
        (definition.state?.properties as Record<string, unknown> | undefined) ?? {},
      );
      if (state.length > 0) {
        lines.push(
          "",
          `State a spec may set or follow: ${state.map((name) => `\`${name}\``).join(", ")}.`,
        );
      }
      if (definition.install) lines.push("", `Install: \`${definition.install}\``);
      lines.push("", "Example spec:", "", "```json", JSON.stringify(definition.example), "```");
    }
  }
  return `${lines.join("\n")}\n`;
}
