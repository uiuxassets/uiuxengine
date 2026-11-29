import {
  type Issue,
  initialStateValue,
  type StateDef,
  stateValueProblem,
  type ValidatedSpecNode,
  validateSpec,
} from "@uiuxengine/core";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { useCatalogHasIcon } from "../icons.tsx";
import {
  componentsById,
  eventProp,
  type RegisteredComponent,
  reactComponents,
} from "../registry.ts";
import type { ActionRegistry } from "./actions.ts";

/** Contracts of the Engine components the spec renderer renders without host components. */
export const specComponents = reactComponents.map((entry) => entry.contract);

type ComponentsById = ReadonlyMap<string, RegisteredComponent>;

export interface SpecRendererProps {
  /** An untrusted spec: one node or an array of nodes. */
  spec: unknown;
  actions: ActionRegistry;
  /**
   * The host's own components, rendered next to the Engine's: blocks, other packages and the
   * project's components. Pass a stable array; a new one validates the spec again.
   */
  components?: readonly RegisteredComponent[];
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
 * The state to hold for a new spec (ADR 0028). A node keeps what it holds while its identity and
 * component stay the same, unless the new spec gives a state a different value than the previous
 * one did. New nodes start from their spec or the contract, and nodes that left are dropped.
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
      const given = node.state[name];
      const changed =
        given !== undefined && JSON.stringify(given) !== JSON.stringify(kept?.given[name]);
      if (kept && !changed && Object.hasOwn(kept.values, name)) values[name] = kept.values[name];
      else values[name] = given ?? initialStateValue(def);
    }
    next.set(id, { component: node.component, given: node.state, values });
  }
  return next;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface RenderContext {
  actions: ActionRegistry;
  byId: ComponentsById;
  held: HeldState;
  commit: (id: string, name: string, value: unknown) => void;
}

/**
 * Renders a spec with the production components after validating it. An invalid spec renders
 * nothing (or the fallback): no part of it is rendered. Controllable state, such as a Select's
 * value, is held by the runtime per node and survives a new spec while the node keeps its
 * identity.
 */
export function SpecRenderer({
  spec,
  actions,
  components,
  hasIcon,
  fallback,
  onIssues,
}: SpecRendererProps) {
  const catalogHasIcon = useCatalogHasIcon();
  const isApprovedIcon = hasIcon ?? catalogHasIcon;
  const byId = useMemo(() => componentsById(components), [components]);
  const result = useMemo(
    () =>
      validateSpec(spec, {
        components: [...byId.values()].map((entry) => entry.contract),
        hasIcon: isApprovedIcon,
        hasAction: (name) => actions.has(name),
        actionPayload: (name) => actions.payload(name),
      }),
    [spec, actions, isApprovedIcon, byId],
  );
  const nodes = result.ok ? result.value : undefined;

  const [store, setStore] = useState(() => ({ nodes, held: reconcile(new Map(), nodes ?? []) }));
  let held = store.held;
  if (store.nodes !== nodes) {
    held = reconcile(store.held, nodes ?? []);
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
  const context: RenderContext = { actions, byId, held, commit };
  return nodes.map((node, index) => renderNode(node, identity("", "", node, index), context));
}

/**
 * Renders a validated node, with the nodes in its content slots as React elements. A node's
 * identity is its React key, so a keyed node keeps its component instance when it moves.
 */
function renderNode(node: ValidatedSpecNode, id: string, context: RenderContext): ReactNode {
  const { actions, byId, held, commit } = context;
  const Component = byId.get(node.component)?.component;
  if (!Component) return null;

  const statesByEvent = new Map<string, [string, StateDef][]>();
  for (const [name, def] of controllableState(node)) {
    const event = def.event ?? "";
    statesByEvent.set(event, [...(statesByEvent.get(event) ?? []), [name, def]]);
  }
  const handlers: Record<string, (payload?: unknown) => void> = {};
  for (const event of Object.keys(node.contract.events ?? {})) {
    const binding = node.events[event];
    const states = statesByEvent.get(event) ?? [];
    if (!binding && states.length === 0) continue;
    handlers[eventProp(event)] = (payload?: unknown) => {
      const reported = isRecord(payload) ? payload : {};
      for (const [name, def] of states) {
        const value = reported[name];
        if (value !== undefined && stateValueProblem(def, value) === undefined) {
          commit(id, name, value);
        }
      }
      if (!binding) return;
      const takes = actions.payload(binding.action);
      const sent = takes
        ? Object.fromEntries(
            Object.keys(takes).flatMap((field) =>
              Object.hasOwn(reported, field) ? [[field, reported[field]]] : [],
            ),
          )
        : undefined;
      void actions.dispatch(binding.action, {
        source: "human",
        ...(sent ? { payload: sent } : {}),
      });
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
  return <Component key={id} {...node.props} {...held.get(id)?.values} {...slots} {...handlers} />;
}
