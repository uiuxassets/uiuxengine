import { type JsonSchema, SPEC_VERSION, toJSONSchema, toSpecSchema } from "@uiuxengine/core";
import { iconDefaults } from "@uiuxengine/tokens";
import type { ActionDescription, ActionRegistry } from "./actions.ts";
import { specComponents } from "./spec-renderer.tsx";

export interface RuntimeDescription {
  specVersion: number;
  components: {
    name: string;
    id: string;
    version: string;
    description?: string;
    guidelines?: readonly string[];
    events: string[];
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
}): RuntimeDescription {
  const actions = options.actions.describe();
  const icons = [...options.icons].sort();
  return {
    specVersion: SPEC_VERSION,
    components: specComponents.map((contract) => ({
      name: contract.name,
      id: contract.id,
      version: contract.version,
      ...(contract.description ? { description: contract.description } : {}),
      ...(contract.guidelines ? { guidelines: contract.guidelines } : {}),
      events: Object.keys(contract.events ?? {}),
      schema: toJSONSchema(contract),
    })),
    actions,
    icons: { defaults: iconDefaults(), available: icons },
    specSchema: toSpecSchema({
      components: specComponents,
      icons,
      actions: actions.map((action) => action.name),
    }),
  };
}
