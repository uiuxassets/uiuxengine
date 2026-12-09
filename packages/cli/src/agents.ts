import { components as engineComponents } from "@uiuxengine/components";
import {
  componentAlias,
  type EngineManifest,
  type IconRef,
  inSpecs,
  isPropBinding,
  type JsonSchema,
  type ManifestComponent,
  payloadSchema,
  type SpecNode,
  stateSchema,
  textContentProp,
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
  /**
   * The events it reports, each with JSON Schema for its payload, which bound actions take.
   * Indexes from before Engine 0.3.0 don't have it.
   */
  events?: AgentEvent[];
  /** JSON Schema for the controllable state a spec node may set in `state`. */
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
}

export interface AgentIndex {
  agentIndexVersion: typeof AGENT_INDEX_VERSION;
  engineVersion: string;
  definitions: AgentDefinition[];
}

/** Item fields the index reads, so a registry index entry without file contents is enough. */
export type IndexedItem = Pick<RegistryItem, "name" | "id" | "access">;

const npmIds = new Set<string>(engineComponents.map(({ contract }) => contract.id));

/**
 * A spec of the component as its design previews it: text props and slots get the design's
 * placeholders, and content slots get the placeholder items, so agents see a realistic, valid use.
 * With `usable`, the components a spec can use, a placeholder item a spec can't use is replaced
 * with an example of the first one the slot accepts that it can, which the slot's owner names
 * when it labels the slot's item.
 */
export function exampleSpec(
  component: ManifestComponent,
  usable?: readonly ManifestComponent[],
): SpecNode {
  const { contract, design } = component;
  const usableById = usable && new Map(usable.map((entry) => [entry.id, entry]));
  const itemsFor = (slot: string, placeholder: readonly SpecNode[]): SpecNode[] => {
    const def = contract.slots?.[slot];
    if (!usableById || def?.kind !== "content") return [...placeholder];
    if (placeholder.every((item) => usableById.has(item.component))) return [...placeholder];
    const substitute = def.accepts.map((id) => usableById.get(id)).find(Boolean);
    if (!substitute) return [];
    const example = exampleSpec(substitute, usable);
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
        node.placeholder.map((item) => ({ component: item.component, props: { ...item.props } })),
      );
      slots[node.source.slot] =
        slot?.kind === "content" && slot.multiple ? items : (items[0] ?? []);
    }
  });
  const name = contract.name.charAt(0).toUpperCase() + contract.name.slice(1);
  for (const semantics of [contract.semantics, ...Object.values(contract.semantics.parts ?? {})]) {
    if (semantics.label) props[semantics.label] ??= name;
  }
  for (const [prop, def] of Object.entries(contract.props)) {
    if (def.kind === "text" && def.required) props[prop] ??= prop;
    if (def.kind === "destination" && def.required) props[prop] ??= "home";
  }
  return {
    component: contract.id,
    ...(Object.keys(props).length > 0 ? { props } : {}),
    ...(Object.keys(slots).length > 0 ? { slots } : {}),
  };
}

/**
 * The command that installs a registry item, by the CLI's scoped package name. Its bin name alone
 * is someone else's npm package, which would run wherever the CLI isn't installed.
 */
export function addCommand(name: string, registry?: string): string {
  return `npx @uiuxengine/cli add ${name}${registry ? ` --registry ${registry}` : ""}`;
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
      const alias = componentAlias(contract.id);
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
      return {
        id: component.id,
        ...(alias ? { alias } : {}),
        name: contract.name,
        version: component.version,
        source,
        description: contract.description ?? "",
        guidelines: [...(contract.guidelines ?? [])],
        className: component.className,
        schema: component.schema,
        events: Object.entries(contract.events ?? {}).map(([name, def]) => ({
          name,
          ...(def.description ? { description: def.description } : {}),
          payload: payloadSchema(def.payload),
        })),
        ...(Object.values(contract.state ?? {}).some((def) => def.event !== undefined)
          ? { state: stateSchema(contract) }
          : {}),
        example: exampleSpec(component, usable),
        ...(install ? { install } : {}),
        ...(item ? { access: item.access } : {}),
      };
    }),
  };
}

const sections: Record<DefinitionSource, string> = {
  npm: "Components",
  registry: "Blocks",
  project: "Project components",
};

/** The index as an `llms.txt`: a summary, then each definition with its guidelines and example. */
export function llmsTxt(index: AgentIndex): string {
  const lines = [
    "# UI/UX Engine",
    "",
    "> Framework-independent interface components. One serializable definition per component drives React, Figma and declarative specs.",
    "",
    `Engine ${index.engineVersion}. A spec names a component by its full id; Engine components also accept their alias. Validate specs before rendering them.`,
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
      if (definition.events?.length) {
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
        lines.push("", `State a spec may set: ${state.map((name) => `\`${name}\``).join(", ")}.`);
      }
      if (definition.install) lines.push("", `Install: \`${definition.install}\``);
      lines.push("", "Example spec:", "", "```json", JSON.stringify(definition.example), "```");
    }
  }
  return `${lines.join("\n")}\n`;
}
