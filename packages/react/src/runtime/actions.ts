export type ActionSource = "human" | "agent";

export interface ActionContext {
  source: ActionSource;
  payload: unknown;
}

export interface ActionDefinition {
  description?: string;
  /** Whether agents may dispatch the action directly. Humans always can. Defaults to false. */
  allowAgent?: boolean;
  handler: (context: ActionContext) => void | Promise<void>;
}

export interface ActionDescription {
  name: string;
  description?: string;
  allowAgent: boolean;
}

export type DispatchResult =
  | { ok: true }
  | { ok: false; code: "unknown_action" | "not_allowed"; message: string }
  | { ok: false; code: "failed"; message: string; error: unknown };

export interface ActionRegistry {
  has(name: string): boolean;
  describe(): ActionDescription[];
  /** Runs an action. Never throws: failures are returned as results. */
  dispatch(
    name: string,
    options: { source: ActionSource; payload?: unknown },
  ): Promise<DispatchResult>;
}

const ACTION_NAME = /^[a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*)*$/;

/**
 * Registers the actions specs may bind to. Human presses and agent dispatches reach the same
 * handler; agents only reach actions marked `allowAgent`.
 */
export function createActionRegistry(actions: Record<string, ActionDefinition>): ActionRegistry {
  const registered = new Map<string, ActionDefinition>();
  for (const [name, definition] of Object.entries(actions)) {
    if (!ACTION_NAME.test(name)) {
      throw new Error(
        `Invalid action name "${name}". Use dot-separated camelCase, like "analysis.run".`,
      );
    }
    registered.set(name, { ...definition });
  }

  return {
    has: (name) => registered.has(name),
    describe: () =>
      [...registered].map(([name, definition]) => ({
        name,
        ...(definition.description ? { description: definition.description } : {}),
        allowAgent: definition.allowAgent === true,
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
      try {
        await definition.handler({ source, payload });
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
