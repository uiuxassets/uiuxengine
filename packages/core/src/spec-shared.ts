import type { ComponentContract, KeyOfConstraint, PayloadFieldDef, StateDef } from "./contract.ts";
import { type Issue, joinPath } from "./issues.ts";
import { payloadFitProblem, stateValueProblem } from "./validate.ts";

/** A value nodes share. Its type is the state's kind (ADR 0063). */
export type SharedValue = boolean | string | null | number | readonly string[];

/** What names a shared value where a spec would otherwise give one. */
export interface SharedRef {
  shared: string;
}

export const SHARED_NAME = /^[a-z][a-zA-Z0-9]*$/;

/** One declaration, and everything in the spec that uses it. */
export interface SharedState {
  name: string;
  /** Absent when the declared value is none a state can have, which is reported once. */
  kind?: StateDef["kind"];
  path: string;
  first: SharedValue;
  followers: { path: string; modal: boolean; nullable: boolean }[];
  sets: { path: string; value: SharedValue; activation: boolean }[];
  reads: { path: string; field: string; takes: PayloadFieldDef }[];
  /** The keys a value has to be one of, for each follower whose state names an item. */
  keys: { items: ReadonlySet<string>; constraint: KeyOfConstraint }[];
}

/** The names a node can use: its own and those of the nodes above it. */
export type SharedScope = ReadonlyMap<string, SharedState>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const KINDS: readonly StateDef["kind"][] = ["boolean", "text", "list", "number"];

/** The kind of state a value belongs to, or undefined when no state can hold it. */
function kindOf(value: unknown): StateDef["kind"] | undefined {
  return KINDS.find((kind) => stateValueProblem({ kind }, value) === undefined);
}

const copy = (value: SharedValue): SharedValue => (Array.isArray(value) ? [...value] : value);

/** Reads a node's `shared`, and adds what it declares to the names in scope. */
export function declareShared(
  input: unknown,
  path: string,
  outer: SharedScope,
  issues: Issue[],
): { values: Record<string, SharedValue>; scope: SharedScope; declared: SharedState[] } {
  const values: Record<string, SharedValue> = {};
  if (input === undefined) return { values, scope: outer, declared: [] };
  if (!isRecord(input)) {
    issues.push({ code: "not_object", path, message: "Expected an object." });
    return { values, scope: outer, declared: [] };
  }
  const scope = new Map(outer);
  const declared: SharedState[] = [];
  for (const [name, value] of Object.entries(input)) {
    const at = joinPath(path, name);
    if (!SHARED_NAME.test(name)) {
      issues.push({ code: "unknown_shared", path: at, message: `"${name}" must be camelCase.` });
      continue;
    }
    if (outer.has(name)) {
      issues.push({
        code: "duplicate_key",
        path: at,
        message: `A node above already shares "${name}". A name means one thing wherever it is read.`,
      });
      continue;
    }
    const kind = kindOf(value);
    if (kind === undefined) {
      issues.push({
        code: "invalid_type",
        path: at,
        message: "Expected a boolean, a string, null, a finite number or a list of strings.",
      });
    }
    const first = kind === undefined ? null : copy(value as SharedValue);
    const state: SharedState = {
      name,
      ...(kind ? { kind } : {}),
      path: at,
      first,
      followers: [],
      sets: [],
      reads: [],
      keys: [],
    };
    values[name] = first;
    scope.set(name, state);
    declared.push(state);
  }
  return { values, scope, declared };
}

/** Whether a value is meant as a reference to shared state. No state has an object as its value. */
export function isSharedRef(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && Object.hasOwn(value, "shared");
}

/** The shared state a reference names, or undefined with an issue. */
export function resolveShared(
  ref: unknown,
  path: string,
  scope: SharedScope,
  issues: Issue[],
): SharedState | undefined {
  if (!isSharedRef(ref) || typeof ref.shared !== "string" || Object.keys(ref).length !== 1) {
    issues.push({ code: "invalid_type", path, message: 'Expected { "shared": string }.' });
    return undefined;
  }
  return namedShared(ref.shared, path, scope, issues);
}

function namedShared(name: string, path: string, scope: SharedScope, issues: Issue[]) {
  const state = scope.get(name);
  if (!state) {
    issues.push({
      code: "unknown_shared",
      path,
      message: `No node here or above shares "${name}". Declare it in "shared" on a node that holds both.`,
    });
  }
  return state;
}

/** Makes a node's state follow a shared one. Returns the name, or undefined with an issue. */
export function followShared(
  ref: unknown,
  contract: ComponentContract,
  name: string,
  def: StateDef,
  path: string,
  scope: SharedScope,
  issues: Issue[],
): string | undefined {
  const state = resolveShared(ref, path, scope, issues);
  if (!state) return undefined;
  if (state.kind && state.kind !== def.kind) {
    issues.push({
      code: "invalid_type",
      path,
      message: `"${state.name}" is ${state.kind}, and "${name}" is ${def.kind}.`,
    });
    return undefined;
  }
  const field = contract.events?.[def.event ?? ""]?.payload?.[name];
  state.followers.push({
    path,
    modal: contract.modal?.open === name,
    nullable: field?.kind === "text" && field.nullable === true,
  });
  return state.name;
}

/** Reads a binding's `set`. Returns its values, or undefined with an issue. */
export function readSet(
  input: unknown,
  activation: boolean,
  path: string,
  scope: SharedScope,
  issues: Issue[],
): Record<string, SharedValue> | undefined {
  if (!isRecord(input)) {
    issues.push({ code: "not_object", path, message: "Expected an object." });
    return undefined;
  }
  const values: Record<string, SharedValue> = {};
  const before = issues.length;
  for (const [name, value] of Object.entries(input)) {
    const at = joinPath(path, name);
    const state = namedShared(name, at, scope, issues);
    if (!state?.kind) continue;
    const problem = stateValueProblem({ kind: state.kind }, value);
    if (problem) {
      issues.push({ code: "invalid_type", path: at, message: `"${name}" ${problem}` });
      continue;
    }
    values[name] = copy(value as SharedValue);
    state.sets.push({ path: at, value: value as SharedValue, activation });
  }
  return issues.length === before ? values : undefined;
}

/**
 * What only the whole spec can show about shared states: whether a text can be `null` where a
 * payload can't take it, whether every value names an item, and, in an agent's spec, that nothing
 * but a person's activation opens a modal component.
 */
export function checkShared(states: readonly SharedState[], agent: boolean, issues: Issue[]) {
  for (const { name, kind, path, first, followers, sets, reads, keys } of states) {
    if (!kind) continue;
    const values = [{ path, value: first }, ...sets];

    const nullable =
      values.some(({ value }) => value === null) || followers.some((entry) => entry.nullable);
    const given: PayloadFieldDef =
      kind === "text" ? { kind, ...(nullable ? { nullable } : {}) } : { kind };
    for (const { path: at, field, takes } of reads) {
      const problem = payloadFitProblem({ [field]: given }, { [field]: takes });
      if (problem) {
        issues.push({ code: "invalid_payload", path: at, message: `From "${name}": ${problem}` });
      }
    }

    for (const { items, constraint } of keys) {
      for (const { path: at, value } of values) {
        for (const key of Array.isArray(value) ? value : [value]) {
          if (typeof key !== "string" || items.has(key)) continue;
          issues.push({
            code: "constraint",
            path: at,
            message:
              constraint.message ??
              `"${key}" isn't the key of an item in "${constraint.slot}", which follows "${name}".`,
          });
        }
      }
    }

    const modal = followers.find((entry) => entry.modal);
    if (!agent || !modal) continue;
    if (first !== false) {
      issues.push({
        code: "constraint",
        path,
        message: `"${name}" opens a modal component, so it starts as false.`,
      });
    }
    for (const follower of followers) {
      if (follower.modal) continue;
      issues.push({
        code: "constraint",
        path: follower.path,
        message: `"${name}" opens a modal component, so only modal components may follow it.`,
      });
    }
    for (const set of sets) {
      if (set.value !== true || set.activation) continue;
      issues.push({
        code: "constraint",
        path: set.path,
        message: `"${name}" opens a modal component, so only a person's activation, such as a Button's press, may set it to true.`,
      });
    }
  }
}
