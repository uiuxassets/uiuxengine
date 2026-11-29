import {
  componentAlias,
  type JsonSchema,
  payloadSchema,
  SPEC_VERSION,
  stateSchema,
  toJSONSchema,
  toSpecSchema,
} from "@uiuxengine/core";
import { iconDefaults } from "@uiuxengine/tokens";
import { componentsById, type RegisteredComponent } from "../registry.ts";
import type { ActionDescription, ActionRegistry } from "./actions.ts";

/** An event a component reports, and what it reports with it. */
export interface EventDescription {
  name: string;
  description?: string;
  /** JSON Schema for the payload. `{ "not": {} }` when the event reports nothing. */
  payload: JsonSchema;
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
    /** JSON Schema for the controllable state a spec node may set in `state`. */
    state: JsonSchema;
    schema: JsonSchema;
  }[];
  actions: ActionDescription[];
  icons: { defaults: { style: string; weight: string }; available: string[] };
  /** JSON Schema for a whole spec, restricted to these components, icons and actions. */
  specSchema: JsonSchema;
}

/** Everything an agent needs to write a valid spec for this host, as JSON. */
export function describeRuntime(options: {
  actions: ActionRegistry;
  icons: readonly string[];
  /** The host's own components, as passed to `SpecRenderer`. */
  components?: readonly RegisteredComponent[];
}): RuntimeDescription {
  const actions = options.actions.describe();
  const icons = [...options.icons].sort();
  const contracts = [...componentsById(options.components).values()].map((entry) => entry.contract);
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
        })),
        state: stateSchema(contract),
        schema: toJSONSchema(contract),
      };
    }),
    actions,
    icons: { defaults: iconDefaults(), available: icons },
    specSchema: toSpecSchema({
      components: contracts,
      icons,
      actions: actions.map((action) => action.name),
    }),
  };
}
