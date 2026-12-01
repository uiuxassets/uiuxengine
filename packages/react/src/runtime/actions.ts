import {
  type InferPayload,
  type Issue,
  type JsonSchema,
  type PayloadDef,
  payloadSchema,
  type SpecAction,
  type SpecAuthor,
  validatePayload,
} from "@uiuxengine/core";

export type ActionSource = "human" | "agent";

/** What a handler receives: who acted, who wrote the spec, and the checked payload. */
export interface ActionContext<P extends PayloadDef | undefined = PayloadDef | undefined> {
  source: ActionSource;
  /**
   * Who wrote the spec the dispatch came from, as its host declared. Absent when an agent or the
   * host's code dispatches directly (ADR 0031).
   */
  author?: SpecAuthor;
  payload: P extends PayloadDef ? InferPayload<P> : undefined;
}

export interface ActionDefinition<P extends PayloadDef | undefined = PayloadDef | undefined> {
  description?: string;
  /**
   * What the action takes, in the prop vocabulary: `{ value: prop.text({ nullable: true }) }`.
   * Every dispatch is checked against it. An action without one takes no payload.
   */
  payload?: P;
  /**
   * Whether an agent may cause the action: dispatch it directly, or bind it in a spec an agent
   * wrote. Humans always can. Defaults to false.
   */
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
  /** A registered action, as specs see it, or undefined. */
  get(name: string): SpecAction | undefined;
  describe(): ActionDescription[];
  /**
   * Runs an action. Authorization is checked first, then the payload, so an agent that may not
   * cause an action learns nothing about what it takes. An agent may cause only `allowAgent`
   * actions, by dispatching or through a spec it wrote. Never throws: failures are returned as
   * results.
   */
  dispatch(
    name: string,
    options: { source: ActionSource; author?: SpecAuthor; payload?: unknown },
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
    get: (name) => {
      const definition = registered.get(name);
      if (!definition) return undefined;
      return {
        allowAgent: definition.allowAgent === true,
        ...(definition.payload ? { payload: definition.payload } : {}),
      };
    },
    describe: () =>
      [...registered].map(([name, definition]) => ({
        name,
        ...(definition.description ? { description: definition.description } : {}),
        allowAgent: definition.allowAgent === true,
        ...(definition.payload ? { payload: payloadSchema(definition.payload) } : {}),
      })),
    async dispatch(name, { source, author, payload }) {
      const definition = registered.get(name);
      if (!definition) {
        return {
          ok: false,
          code: "unknown_action",
          message: `"${name}" is not a registered action.`,
        };
      }
      if ((source === "agent" || author === "agent") && definition.allowAgent !== true) {
        return { ok: false, code: "not_allowed", message: `Agents may not cause "${name}".` };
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
          ...(author ? { author } : {}),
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
