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
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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

const useIsomorphicLayoutEffect = typeof document === "undefined" ? useEffect : useLayoutEffect;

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
  /**
   * Puts each keyed node's `key` on its root element as `data-uiux-node`, so a host can find the
   * element a node rendered (ADR 0071). Off by default. A host's own component has to pass data
   * attributes on to its root.
   */
  markNodes?: boolean;
  /** Rendered instead of the spec when it is invalid. Defaults to nothing. */
  fallback?: (issues: Issue[]) => ReactNode;
  onIssues?: (issues: Issue[]) => void;
}

/** Values by name, and the ones the spec gave first. */
interface Values {
  given: Record<string, unknown>;
  values: Record<string, unknown>;
}

/** A shared state: the identity of the node that declares it, and its name. */
interface SharedKey {
  node: string;
  name: string;
}

/** What the runtime holds for one node. */
interface Held {
  component: string;
  /** Its component's own state, without the states that follow shared ones. */
  own: Values;
  /** The state it declares for itself and the nodes below it. */
  shared: Values;
  /** The shared state each of its states follows, by state. */
  follows: Record<string, SharedKey>;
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

/** The identity of the node that declares each shared name, for the names a node can use. */
type Scope = ReadonlyMap<string, string>;

function scopeOf(node: ValidatedSpecNode, id: string, outer: Scope): Scope {
  const names = Object.keys(node.shared);
  return names.length === 0
    ? outer
    : new Map([...outer, ...names.map((name) => [name, id] as const)]);
}

function* withIdentities(
  nodes: readonly ValidatedSpecNode[],
  outer: Scope = new Map(),
  parent = "",
  slot = "",
): Generator<[string, ValidatedSpecNode, Scope]> {
  for (const [index, node] of nodes.entries()) {
    const id = identity(parent, slot, node, index);
    const scope = scopeOf(node, id, outer);
    yield [id, node, scope];
    for (const [name, value] of Object.entries(node.slots)) {
      if (Array.isArray(value)) yield* withIdentities(value, scope, id, name);
      else if ("component" in value) yield* withIdentities([value], scope, id, name);
    }
  }
}

function controllableState(node: ValidatedSpecNode) {
  return Object.entries(node.contract.state ?? {}).filter(([, def]) => def.event !== undefined);
}

/**
 * The values to hold for names a spec gives, after the ones held before: a value stays unless the
 * spec gives a different first value than the last one did.
 */
function carry(
  given: Record<string, unknown>,
  names: Iterable<[string, unknown]>,
  before?: Values,
) {
  const values: Record<string, unknown> = {};
  for (const [name, initial] of names) {
    const supplied = Object.hasOwn(given, name);
    const changed = supplied && JSON.stringify(given[name]) !== JSON.stringify(before?.given[name]);
    const kept = before && !changed && Object.hasOwn(before.values, name);
    values[name] = kept ? before.values[name] : supplied ? given[name] : initial;
  }
  return { given, values };
}

/**
 * The state to hold for a new accepted spec (ADR 0028, ADR 0030, ADR 0063). A node keeps what it
 * holds, shared state included, while its identity and component stay the same, unless the new spec
 * gives a value that differs from the one the previous spec gave. New nodes start from their spec,
 * `null` included, or else the contract, and nodes that left are dropped.
 *
 * In an agent's spec, a modal component that newly follows a name starts closed, whatever the name
 * holds: a spec could otherwise let a person set it first, and attach a dialog to it later.
 */
function reconcile(
  previous: HeldState,
  nodes: readonly ValidatedSpecNode[],
  author: SpecAuthor,
): HeldState {
  const next = new Map<string, Held>();
  for (const [id, node, scope] of withIdentities(nodes)) {
    const states = controllableState(node).filter(([name]) => !Object.hasOwn(node.follows, name));
    const follows = Object.fromEntries(
      Object.entries(node.follows).map(([state, name]) => [
        state,
        { node: scope.get(name) ?? "", name },
      ]),
    );
    const before = previous.get(id);
    const kept = before?.component === node.component ? before : undefined;
    const own = carry(
      node.state,
      states.map(([name, def]) => [name, initialStateValue(def)]),
      kept?.own,
    );
    const shared = carry(node.shared, Object.entries(node.shared), kept?.shared);
    next.set(id, { component: node.component, own, shared, follows });

    const open = node.contract.modal?.open;
    const followed = open === undefined ? undefined : follows[open];
    if (author === "host" || open === undefined || !followed) continue;
    const last = kept?.follows[open];
    if (last?.node === followed.node && last.name === followed.name) continue;
    // The node that declares it comes first, so its values are new and can change here.
    const declared = next.get(followed.node);
    if (declared) declared.shared.values[followed.name] = false;
  }
  return next;
}

/** Held state with one shared value replaced. A node that has left changes nothing. */
function withShared(held: HeldState, { node, name }: SharedKey, value: unknown): HeldState {
  const entry = held.get(node);
  if (!entry || !Object.hasOwn(entry.shared.values, name)) return held;
  const values = { ...entry.shared.values, [name]: value };
  return new Map(held).set(node, { ...entry, shared: { ...entry.shared, values } });
}

function withOwn(held: HeldState, id: string, name: string, value: unknown): HeldState {
  const entry = held.get(id);
  if (!entry) return held;
  const values = { ...entry.own.values, [name]: value };
  return new Map(held).set(id, { ...entry, own: { ...entry.own, values } });
}

function sharedValue(held: HeldState, { node, name }: SharedKey): unknown {
  return held.get(node)?.shared.values[name];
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
  markNodes: boolean;
  byId: ComponentsById;
  held: HeldState;
  /** Changes held state. Changes made before React renders again build on each other. */
  change: (update: (held: HeldState) => HeldState) => void;
  /** What is held now, which can be newer than what was rendered. */
  current: () => HeldState;
}

/**
 * Renders a spec with the production components after validating it. An invalid spec renders
 * nothing (or the fallback): no part of it is rendered, and the state held for the last valid
 * spec is kept. Controllable state, such as a Select's value, is held by the runtime per node and
 * survives a new spec while the node keeps its identity, and so is the state nodes share.
 */
export function SpecRenderer({
  spec,
  actions,
  destinations,
  components,
  author = "agent",
  onActionOutcome,
  hasIcon,
  markNodes = false,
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

  const [store, setStore] = useState(() => ({
    nodes,
    held: reconcile(new Map(), nodes ?? [], author),
  }));
  let held = store.held;
  if (nodes && store.nodes !== nodes) {
    held = reconcile(store.held, nodes, author);
    setStore({ nodes, held });
  }
  // An action's payload reads what earlier events in the same tick changed, before React renders.
  const live = useRef(held);
  useIsomorphicLayoutEffect(() => {
    live.current = held;
  }, [held]);
  const change = useCallback((update: (held: HeldState) => HeldState) => {
    live.current = update(live.current);
    setStore((current) => ({ ...current, held: update(current.held) }));
  }, []);
  const current = useCallback(() => live.current, []);

  const issues = result.ok ? undefined : result.issues;
  useEffect(() => {
    if (issues) onIssues?.(issues);
  }, [issues, onIssues]);

  if (!nodes) return fallback ? fallback(result.issues) : null;
  const context: RenderContext = {
    actions,
    destinations,
    author,
    dispatch,
    markNodes,
    byId,
    held,
    change,
    current,
  };
  return nodes.map((node, index) => renderNode(node, identity("", "", node, index), context));
}

/**
 * Renders a validated node, with the nodes in its content slots as React elements. A node's
 * identity is its React key, so a keyed node keeps its component instance when it moves.
 */
function renderNode(
  node: ValidatedSpecNode,
  id: string,
  context: RenderContext,
  outer: Scope = new Map(),
): ReactNode {
  const { actions, dispatch, byId, held, change, current } = context;
  const Component = byId.get(node.component)?.component;
  if (!Component) return null;
  const props = withDestinations(node, context);
  const scope = scopeOf(node, id, outer);
  const keyOf = (name: string): SharedKey => ({ node: scope.get(name) ?? "", name });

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
          const followed = Object.hasOwn(node.follows, name) ? node.follows[name] : undefined;
          change((now) =>
            followed === undefined
              ? withOwn(now, id, name, value)
              : withShared(now, keyOf(followed), value),
          );
        }
      }
      if (!binding) return;
      const takes = binding.action === undefined ? undefined : actions.get(binding.action)?.payload;
      const read = Object.fromEntries(
        Object.entries(binding.payload ?? {}).map(([field, { shared }]) => [
          field,
          sharedValue(current(), keyOf(shared)),
        ]),
      );
      for (const [name, value] of Object.entries(binding.set ?? {})) {
        change((now) => withShared(now, keyOf(name), value));
      }
      if (binding.action === undefined) return;
      const available = { ...reported, ...read };
      const sent = takes
        ? Object.fromEntries(
            Object.keys(takes).flatMap((field) =>
              Object.hasOwn(available, field) ? [[field, available[field]]] : [],
            ),
          )
        : undefined;
      dispatch(binding.action, event, { id, spec: node }, sent);
    };
  }

  const slots: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(node.slots)) {
    slots[name] = Array.isArray(value)
      ? value.map((child, index) =>
          renderNode(child, identity(id, name, child, index), context, scope),
        )
      : "component" in value
        ? renderNode(value, identity(id, name, value, 0), context, scope)
        : value;
  }
  const followed = Object.fromEntries(
    Object.entries(node.follows).map(([state, name]) => [state, sharedValue(held, keyOf(name))]),
  );
  return (
    <Component
      key={id}
      {...props}
      {...held.get(id)?.own.values}
      {...followed}
      {...slots}
      {...handlers}
      {...(context.markNodes && node.key !== undefined ? { "data-uiux-node": node.key } : {})}
    />
  );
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
