import {
  type InferPayload,
  type Issue,
  type JsonSchema,
  type PayloadDef,
  payloadSchema,
  validatePayload,
} from "@uiuxengine/core";

export type ActionSource = "human" | "agent";

/** What a handler receives: who dispatched, and the payload, already checked against the schema. */
export interface ActionContext<P extends PayloadDef | undefined = PayloadDef | undefined> {
  source: ActionSource;
  payload: P extends PayloadDef ? InferPayload<P> : undefined;
}

export interface ActionDefinition<P extends PayloadDef | undefined = PayloadDef | undefined> {
  description?: string;
  /**
   * What the action takes, in the prop vocabulary: `{ value: prop.text({ nullable: true }) }`.
   * Every dispatch is checked against it. An action without one takes no payload.
   */
  payload?: P;
  /** Whether agents may dispatch the action directly. Humans always can. Defaults to false. */
  allowAgent?: boolean;
  handler: (context: ActionContext<P>) => void | Promise<void>;
}

export interface ActionDescription {
  name: string;
  description?: string;
  allowAgent: boolean;
  /** JSON Schema for the payload. Absent when the action takes none. */
  payload?: JsonSchema;
}

export type DispatchResult =
  | { ok: true }
  | { ok: false; code: "unknown_action" | "not_allowed"; message: string }
  | { ok: false; code: "invalid_payload"; message: string; issues: Issue[] }
  | { ok: false; code: "failed"; message: string; error: unknown };

export interface ActionRegistry {
  has(name: string): boolean;
  /** The payload an action takes, or undefined when it takes none or isn't registered. */
  payload(name: string): PayloadDef | undefined;
  describe(): ActionDescription[];
  /**
   * Runs an action. Authorization is checked first, then the payload, so an agent that may not
   * dispatch an action learns nothing about what it takes. Never throws: failures are returned
   * as results.
   */
  dispatch(
    name: string,
    options: { source: ActionSource; payload?: unknown },
  ): Promise<DispatchResult>;
}

const ACTION_NAME = /^[a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*)*$/;

type PayloadOf<T> = T extends PayloadDef ? T : undefined;

/**
 * Registers the actions specs may bind to. Human presses and agent dispatches reach the same
 * handler; agents only reach actions marked `allowAgent`. Each handler's payload is typed from
 * the action's schema.
 */
export function createActionRegistry<P extends Record<string, unknown>>(
  actions: {
    [K in keyof P]: ActionDefinition<PayloadOf<P[K]>> & { payload?: P[K] };
  },
): ActionRegistry {
  const registered = new Map<string, ActionDefinition>();
  // Each handler's payload type follows its own schema, which `dispatch` checks before calling it.
  const definitions = actions as unknown as Record<string, ActionDefinition>;
  for (const [name, definition] of Object.entries(definitions)) {
    if (!ACTION_NAME.test(name)) {
      throw new Error(
        `Invalid action name "${name}". Use dot-separated camelCase, like "analysis.run".`,
      );
    }
    registered.set(name, { ...definition });
  }

  return {
    has: (name) => registered.has(name),
    payload: (name) => registered.get(name)?.payload,
    describe: () =>
      [...registered].map(([name, definition]) => ({
        name,
        ...(definition.description ? { description: definition.description } : {}),
        allowAgent: definition.allowAgent === true,
        ...(definition.payload ? { payload: payloadSchema(definition.payload) } : {}),
      })),
    async dispatch(name, { source, payload }) {
      const definition = registered.get(name);
      if (!definition) {
        return {
          ok: false,
          code: "unknown_action",
          message: `"${name}" is not a registered action.`,
        };
      }
      if (source === "agent" && definition.allowAgent !== true) {
        return { ok: false, code: "not_allowed", message: `Agents may not dispatch "${name}".` };
      }
      const checked = validatePayload(definition.payload, payload);
      if (!checked.ok) {
        return {
          ok: false,
          code: "invalid_payload",
          message: `The payload doesn't fit "${name}".`,
          issues: checked.issues,
        };
      }
      try {
        await definition.handler({
          source,
          payload: checked.value as ActionContext["payload"],
        });
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          code: "failed",
          message: error instanceof Error ? error.message : String(error),
          error,
        };
      }
    },
  };
}
