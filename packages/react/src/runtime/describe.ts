import {
  componentAlias,
  inSpecs,
  type JsonSchema,
  payloadSchema,
  SPEC_VERSION,
  type SpecAuthor,
  stateSchema,
  toJSONSchema,
  toSpecSchema,
} from "@uiuxengine/core";
import { iconDefaults } from "@uiuxengine/tokens";
import { componentsById, type RegisteredComponent } from "../registry.ts";
import type { ActionDescription, ActionRegistry } from "./actions.ts";
import type { DestinationDescription, DestinationRegistry } from "./destinations.ts";

/** An event a component reports, and what it reports with it. */
export interface EventDescription {
  name: string;
  description?: string;
  /** JSON Schema for the payload. `{ "not": {} }` when the event reports nothing. */
  payload: JsonSchema;
  /** Whether it is a person choosing to do something, which can open a modal component. */
  activation?: true;
}

export interface RuntimeDescription {
  specVersion: number;
  components: {
    /** What a spec's `component` takes. */
    id: string;
    /** A shorter name a spec may use instead, for Engine components only. */
    alias?: string;
    /** The display name of the React component. */
    name: string;
    version: string;
    description?: string;
    guidelines?: readonly string[];
    events: EventDescription[];
    /** JSON Schema for a spec node's `state`: first values, or the shared state to follow. */
    state: JsonSchema;
    schema: JsonSchema;
  }[];
  /** The actions the author may bind: for an agent, only those marked `allowAgent`. */
  actions: ActionDescription[];
  /** The destinations the author may name: for an agent, only those marked `allowAgent`. */
  destinations: DestinationDescription[];
  icons: { defaults: { variant: string; weight: string }; available: string[] };
  /** JSON Schema for a whole spec, restricted to these components, icons and actions. */
  specSchema: JsonSchema;
}

/**
 * Everything an author needs to write a valid spec for this host, as JSON. An agent is told only
 * what its specs may use.
 */
export function describeRuntime(options: {
  actions: ActionRegistry;
  /** As passed to `SpecRenderer`. Without it, there are none. */
  destinations?: DestinationRegistry;
  icons: readonly string[];
  /** The host's own components, as passed to `SpecRenderer`. */
  components?: readonly RegisteredComponent[];
  /** Who will write specs, as `SpecRenderer` is told. Defaults to `"agent"` (ADR 0031). */
  author?: SpecAuthor;
}): RuntimeDescription {
  const author = options.author ?? "agent";
  const actions = options.actions
    .describe()
    .filter((action) => author === "host" || action.allowAgent);
  const destinations = (options.destinations?.describe() ?? []).filter(
    (destination) => author === "host" || destination.allowAgent,
  );
  const icons = [...options.icons].sort();
  const contracts = [...componentsById(options.components).values()]
    .map((entry) => entry.contract)
    .filter(inSpecs);
  return {
    specVersion: SPEC_VERSION,
    components: contracts.map((contract) => {
      const alias = componentAlias(contract.id);
      return {
        id: contract.id,
        ...(alias ? { alias } : {}),
        name: contract.name,
        version: contract.version,
        ...(contract.description ? { description: contract.description } : {}),
        ...(contract.guidelines ? { guidelines: contract.guidelines } : {}),
        events: Object.entries(contract.events ?? {}).map(([name, def]) => ({
          name,
          ...(def.description ? { description: def.description } : {}),
          payload: payloadSchema(def.payload),
          ...(def.activation ? { activation: true as const } : {}),
        })),
        state: stateSchema(contract),
        schema: toJSONSchema(contract),
      };
    }),
    actions,
    destinations,
    icons: { defaults: iconDefaults(), available: icons },
    specSchema: toSpecSchema({
      components: contracts,
      icons,
      actions: actions.map((action) => action.name),
      destinations: destinations.map((destination) => destination.name),
    }),
  };
}
