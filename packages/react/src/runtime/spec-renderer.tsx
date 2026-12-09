import {
  type Issue,
  initialStateValue,
  inSpecs,
  type SpecAuthor,
  type StateDef,
  specRegistry,
  stateValueProblem,
  type ValidatedSpecNode,
  validateSpec,
} from "@uiuxengine/core";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isDev } from "../dev.ts";
import { useCatalogHasIcon } from "../icons.tsx";
import {
  componentsById,
  eventProp,
  type RegisteredComponent,
  reactComponents,
} from "../registry.ts";
import type { ActionRegistry, DispatchResult } from "./actions.ts";
import type { DestinationRegistry } from "./destinations.ts";

/** Contracts of the Engine components a spec can use without host components. */
export const specComponents = reactComponents.map((entry) => entry.contract).filter(inSpecs);

/** How a dispatch the renderer made settled (ADR 0030). It carries no payload values. */
export interface ActionOutcome {
  /** Increases with each dispatch this renderer makes, so outcomes that settle out of order can be ordered. */
  dispatch: number;
  action: string;
  event: string;
  /** `id` is the node's identity, an opaque string that stays equal while the identity holds. */
  node: { id: string; component: string; key?: string };
  result: DispatchResult;
}

type ComponentsById = ReadonlyMap<string, RegisteredComponent>;

export interface SpecRendererProps {
  /** An untrusted spec: one node or an array of nodes. */
  spec: unknown;
  actions: ActionRegistry;
  /** The places a spec's links may go. Without it, a spec can't name a destination. */
  destinations?: DestinationRegistry;
  /**
   * The host's own components, rendered next to the Engine's: blocks, other packages and the
   * project's components. Pass a stable array; a new one validates the spec again.
   */
  components?: readonly RegisteredComponent[];
  /**
   * Who wrote the spec. An agent's spec may bind only actions marked `allowAgent`, and its
   * dispatches tell handlers so. Pass `"host"` only for specs the host's own code or developers
   * wrote. Defaults to `"agent"` (ADR 0031).
   */
  author?: SpecAuthor;
  /**
   * Called once for each dispatch the renderer makes, when it settles, even after the node or the
   * renderer is gone. Without it, a failure is a development error.
   */
  onActionOutcome?: (outcome: ActionOutcome) => void;
  /** Approved icon ids. Defaults to the ids in the nearest `IconCatalogProvider`. */
  hasIcon?: (id: string) => boolean;
  /** Rendered instead of the spec when it is invalid. Defaults to nothing. */
  fallback?: (issues: Issue[]) => ReactNode;
  onIssues?: (issues: Issue[]) => void;
}

/** What the runtime holds for one node: its component, the state its spec gave, and the state now. */
interface Held {
  component: string;
  given: Record<string, unknown>;
  values: Record<string, unknown>;
}

type HeldState = ReadonlyMap<string, Held>;

/**
 * A node's identity: its parent's, its slot, and its key or position. Keys are quoted, so no key
 * can pass for another node's identity.
 */
function identity(parent: string, slot: string, node: ValidatedSpecNode, index: number): string {
  const own = node.key === undefined ? `#${index}` : `=${JSON.stringify(node.key)}`;
  return `${parent}/${slot}${own}`;
}

function* withIdentities(
  nodes: readonly ValidatedSpecNode[],
  parent = "",
  slot = "",
): Generator<[string, ValidatedSpecNode]> {
  for (const [index, node] of nodes.entries()) {
    const id = identity(parent, slot, node, index);
    yield [id, node];
    for (const [name, value] of Object.entries(node.slots)) {
      if (Array.isArray(value)) yield* withIdentities(value, id, name);
      else if ("component" in value) yield* withIdentities([value], id, name);
    }
  }
}

function controllableState(node: ValidatedSpecNode) {
  return Object.entries(node.contract.state ?? {}).filter(([, def]) => def.event !== undefined);
}

/**
 * The state to hold for a new accepted spec (ADR 0028, ADR 0030). A node keeps what it holds while
 * its identity and component stay the same, unless the new spec gives a state a different value
 * than the previous one did. New nodes start from their spec, `null` included, or else the
 * contract, and nodes that left are dropped.
 */
function reconcile(previous: HeldState, nodes: readonly ValidatedSpecNode[]): HeldState {
  const next = new Map<string, Held>();
  for (const [id, node] of withIdentities(nodes)) {
    const states = controllableState(node);
    if (states.length === 0) continue;
    const before = previous.get(id);
    const kept = before?.component === node.component ? before : undefined;
    const values: Record<string, unknown> = {};
    for (const [name, def] of states) {
      const supplied = Object.hasOwn(node.state, name);
      const given = node.state[name];
      const changed = supplied && JSON.stringify(given) !== JSON.stringify(kept?.given[name]);
      if (kept && !changed && Object.hasOwn(kept.values, name)) values[name] = kept.values[name];
      else values[name] = supplied ? given : initialStateValue(def);
    }
    next.set(id, { component: node.component, given: node.state, values });
  }
  return next;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Dispatches a bound action for a person's interaction with a node. */
type Dispatch = (
  action: string,
  event: string,
  node: { id: string; spec: ValidatedSpecNode },
  payload: Record<string, unknown> | undefined,
) => void;

interface RenderContext {
  actions: ActionRegistry;
  destinations: DestinationRegistry | undefined;
  author: SpecAuthor;
  dispatch: Dispatch;
  byId: ComponentsById;
  held: HeldState;
  commit: (id: string, name: string, value: unknown) => void;
}

/**
 * Renders a spec with the production components after validating it. An invalid spec renders
 * nothing (or the fallback): no part of it is rendered, and the state held for the last valid
 * spec is kept. Controllable state, such as a Select's value, is held by the runtime per node and
 * survives a new spec while the node keeps its identity.
 */
export function SpecRenderer({
  spec,
  actions,
  destinations,
  components,
  author = "agent",
  onActionOutcome,
  hasIcon,
  fallback,
  onIssues,
}: SpecRendererProps) {
  const catalogHasIcon = useCatalogHasIcon();
  const isApprovedIcon = hasIcon ?? catalogHasIcon;
  const byId = useMemo(() => componentsById(components), [components]);
  const result = useMemo(
    () =>
      validateSpec(
        spec,
        specRegistry({
          components: [...byId.values()].map((entry) => entry.contract),
          icons: isApprovedIcon,
          actions: (name) => actions.get(name),
          destinations: (name) => destinations?.get(name),
          author,
        }),
      ),
    [spec, actions, destinations, isApprovedIcon, byId, author],
  );

  const observer = useRef(onActionOutcome);
  useEffect(() => {
    observer.current = onActionOutcome;
  });
  const dispatches = useRef(0);
  const dispatch = useCallback<Dispatch>(
    (action, event, node, payload) => {
      dispatches.current += 1;
      const number = dispatches.current;
      void actions
        .dispatch(action, { source: "human", author, ...(payload ? { payload } : {}) })
        .then((result) => {
          const { component, key } = node.spec;
          const outcome: ActionOutcome = {
            dispatch: number,
            action,
            event,
            node: { id: node.id, component, ...(key !== undefined ? { key } : {}) },
            result,
          };
          if (observer.current) observer.current(outcome);
          else if (isDev && !result.ok) {
            console.error(
              `[uiuxengine] "${action}", bound to ${component}'s ${event}, failed: ${result.message} Pass onActionOutcome to SpecRenderer to handle it.`,
            );
          }
        });
    },
    [actions, author],
  );
  const nodes = result.ok ? result.value : undefined;

  const [store, setStore] = useState(() => ({ nodes, held: reconcile(new Map(), nodes ?? []) }));
  let held = store.held;
  if (nodes && store.nodes !== nodes) {
    held = reconcile(store.held, nodes);
    setStore({ nodes, held });
  }
  const commit = useCallback((id: string, name: string, value: unknown) => {
    setStore((current) => {
      const entry = current.held.get(id);
      if (!entry) return current;
      const next = new Map(current.held);
      next.set(id, { ...entry, values: { ...entry.values, [name]: value } });
      return { ...current, held: next };
    });
  }, []);

  const issues = result.ok ? undefined : result.issues;
  useEffect(() => {
    if (issues) onIssues?.(issues);
  }, [issues, onIssues]);

  if (!nodes) return fallback ? fallback(result.issues) : null;
  const context: RenderContext = { actions, destinations, author, dispatch, byId, held, commit };
  return nodes.map((node, index) => renderNode(node, identity("", "", node, index), context));
}

/**
 * Renders a validated node, with the nodes in its content slots as React elements. A node's
 * identity is its React key, so a keyed node keeps its component instance when it moves.
 */
function renderNode(node: ValidatedSpecNode, id: string, context: RenderContext): ReactNode {
  const { actions, dispatch, byId, held, commit } = context;
  const Component = byId.get(node.component)?.component;
  if (!Component) return null;
  const props = withDestinations(node, context);

  const statesByEvent = new Map<string, [string, StateDef][]>();
  for (const [name, def] of controllableState(node)) {
    const event = def.event ?? "";
    statesByEvent.set(event, [...(statesByEvent.get(event) ?? []), [name, def]]);
  }
  const handlers: Record<string, (payload?: unknown) => void> = {};
  for (const [event, def] of Object.entries(node.contract.events ?? {})) {
    const binding = node.events[event];
    const states = statesByEvent.get(event) ?? [];
    if (!binding && states.length === 0) continue;
    const declared = Object.keys(def.payload ?? {});
    handlers[eventProp(event)] = (payload?: unknown) => {
      // Only the fields the event declares, never a DOM or React event's own.
      const given = isRecord(payload) ? payload : {};
      const reported = Object.fromEntries(
        declared.flatMap((field) => (Object.hasOwn(given, field) ? [[field, given[field]]] : [])),
      );
      for (const [name, def] of states) {
        const value = reported[name];
        if (value !== undefined && stateValueProblem(def, value) === undefined) {
          commit(id, name, value);
        }
      }
      if (!binding) return;
      const takes = actions.get(binding.action)?.payload;
      const sent = takes
        ? Object.fromEntries(
            Object.keys(takes).flatMap((field) =>
              Object.hasOwn(reported, field) ? [[field, reported[field]]] : [],
            ),
          )
        : undefined;
      dispatch(binding.action, event, { id, spec: node }, sent);
    };
  }

  const slots: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(node.slots)) {
    slots[name] = Array.isArray(value)
      ? value.map((child, index) => renderNode(child, identity(id, name, child, index), context))
      : "component" in value
        ? renderNode(value, identity(id, name, value, 0), context)
        : value;
  }
  return <Component key={id} {...props} {...held.get(id)?.values} {...slots} {...handlers} />;
}

/**
 * A node's props with each destination's URL in place of its name. A destination that no longer
 * resolves for the spec's author leaves the prop out, so the link has nowhere to go (ADR 0050).
 */
function withDestinations(node: ValidatedSpecNode, context: RenderContext) {
  const props: Record<string, unknown> = { ...node.props };
  for (const [name, def] of Object.entries(node.contract.props)) {
    const value = props[name];
    if (def.kind !== "destination" || typeof value !== "string") continue;
    const href = context.destinations?.resolve(value, context.author);
    if (href !== undefined) {
      props[name] = href;
      continue;
    }
    delete props[name];
    if (isDev) {
      console.error(
        `[uiuxengine] ${node.component}'s ${name} names "${value}", which isn't a destination this spec may use any more. It renders without one.`,
      );
    }
  }
  return props;
}
