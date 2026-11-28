import { ariaStateProblem } from "./aria.ts";
import type { ComponentContract, InferProps, PropDef } from "./contract.ts";
import { iconRefProblem } from "./icon.ts";
import { type IdentityRecord, resolveRename } from "./identity.ts";
import { type Issue, joinPath, type Result } from "./issues.ts";

const NAME = /^[a-z][a-zA-Z0-9]*$/;
const ID = /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)+$/;
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A value counts as present unless it is undefined, null, a blank string or an empty list. */
export function isPresent(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === "string") return value.trim() !== "";
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

/** Checks that a contract is well formed. Contracts are authored by developers, so this is a build-time check. */
export function validateContract(contract: ComponentContract): Issue[] {
  const issues: Issue[] = [];
  const problem = (path: string, message: string) =>
    issues.push({ code: "invalid_definition", path, message });

  if (!ID.test(contract.id)) problem("id", `"${contract.id}" must look like "engine.button".`);
  if (!NAME.test(contract.name)) problem("name", `"${contract.name}" must be camelCase.`);
  if (!VERSION.test(contract.version)) problem("version", `"${contract.version}" must be semver.`);

  const names = new Set<string>();
  for (const [group, defs] of [
    ["props", contract.props],
    ["slots", contract.slots ?? {}],
  ] as const) {
    for (const [name, def] of Object.entries(defs)) {
      const path = `${group}.${name}`;
      if (!NAME.test(name)) problem(path, `"${name}" must be camelCase.`);
      if (names.has(name)) problem(path, `"${name}" is declared as both a prop and a slot.`);
      names.add(name);
      if (def.kind === "enum") {
        if (def.values.length === 0) problem(path, "An enum needs at least one value.");
        if (def.default !== undefined && !def.values.includes(def.default)) {
          problem(path, `Default "${def.default}" is not one of its values.`);
        }
        for (const value of Object.keys(def.valueKeys ?? {})) {
          if (!def.values.includes(value))
            problem(path, `valueKeys names "${value}", which isn't a value.`);
        }
      }
      if (def.kind === "content") {
        if (def.accepts.length === 0)
          problem(path, "A content slot accepts at least one component.");
        for (const id of def.accepts) {
          if (!ID.test(id)) problem(path, `"${id}" must be a component id like "engine.button".`);
        }
      }
    }
  }
  for (const name of Object.keys(contract.events ?? {})) {
    if (!NAME.test(name)) problem(`events.${name}`, `"${name}" must be camelCase.`);
  }
  for (const [index, constraint] of (contract.constraints ?? []).entries()) {
    for (const name of constraint.props) {
      if (!names.has(name)) problem(`constraints.${index}`, `"${name}" is not a prop or slot.`);
    }
  }
  const attributes = new Set<string>();
  for (const [name, attribute] of Object.entries(contract.semantics.states ?? {})) {
    const path = `semantics.states.${name}`;
    if (contract.props[name]?.kind !== "boolean")
      problem(path, `"${name}" must be a boolean prop.`);
    const ariaProblem = ariaStateProblem(attribute, contract.semantics.role);
    if (ariaProblem) problem(path, ariaProblem);
    if (attributes.has(attribute)) problem(path, `"${attribute}" is set by more than one prop.`);
    attributes.add(attribute);
  }
  const { label } = contract.semantics;
  if (label !== undefined && contract.props[label]?.kind !== "text") {
    problem("semantics.label", `"${label}" must be a text prop.`);
  }
  return issues;
}

function checkProp(
  name: string,
  def: PropDef,
  value: unknown,
  path: string,
  renamed: (value: string) => string | undefined,
): Issue | undefined {
  const at = joinPath(path, name);
  switch (def.kind) {
    case "enum":
      if (typeof value !== "string" || !def.values.includes(value)) {
        const current = typeof value === "string" ? renamed(value) : undefined;
        return {
          code: "invalid_enum",
          path: at,
          message: current
            ? `"${value}" was renamed to "${current}".`
            : `Expected one of ${def.values.map((v) => `"${v}"`).join(", ")}.`,
        };
      }
      return undefined;
    case "boolean":
      if (typeof value !== "boolean") {
        return { code: "invalid_type", path: at, message: "Expected a boolean." };
      }
      return undefined;
    case "text":
      if (typeof value !== "string") {
        return { code: "invalid_type", path: at, message: "Expected a string." };
      }
      if (def.maxLength !== undefined && value.length > def.maxLength) {
        return {
          code: "too_long",
          path: at,
          message: `Expected at most ${def.maxLength} characters.`,
        };
      }
      return undefined;
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value)) {
        return { code: "invalid_type", path: at, message: "Expected a finite number." };
      }
      if (def.integer && !Number.isInteger(value)) {
        return { code: "invalid_type", path: at, message: "Expected an integer." };
      }
      if (
        (def.min !== undefined && value < def.min) ||
        (def.max !== undefined && value > def.max)
      ) {
        return {
          code: "out_of_range",
          path: at,
          message: `Expected a number between ${def.min ?? "-∞"} and ${def.max ?? "∞"}.`,
        };
      }
      return undefined;
  }
}

export interface ValidateOptions {
  /** Prefix for issue paths, for example `props`. */
  path?: string;
  /** Ignore keys the contract doesn't declare instead of reporting them. */
  allowUnknown?: boolean;
  /** Rename records, so that former names are reported as renamed rather than unknown. */
  records?: readonly IdentityRecord[];
}

/**
 * Validates untrusted props and slots against a contract. Never throws. The returned value is a
 * new object that contains only declared keys.
 */
export function validateProps<C extends ComponentContract>(
  contract: C,
  input: unknown,
  options: ValidateOptions = {},
): Result<InferProps<C>> {
  const path = options.path ?? "";
  if (!isRecord(input)) {
    return { ok: false, issues: [{ code: "not_object", path, message: "Expected an object." }] };
  }

  const issues: Issue[] = [];
  const value: Record<string, unknown> = {};
  const slots = contract.slots ?? {};

  const records = options.records ?? [];
  const scope = { component: contract.name };
  for (const key of Object.keys(input)) {
    if (!Object.hasOwn(contract.props, key) && !Object.hasOwn(slots, key)) {
      if (!options.allowUnknown) {
        const current =
          resolveRename(records, "prop", key, scope) ?? resolveRename(records, "slot", key, scope);
        issues.push({
          code: "unknown_prop",
          path: joinPath(path, key),
          message: current
            ? `"${key}" was renamed to "${current}".`
            : `"${contract.name}" has no prop or slot "${key}".`,
        });
      }
    }
  }

  for (const [name, def] of Object.entries(contract.props)) {
    const raw = Object.hasOwn(input, name) ? input[name] : undefined;
    if (raw === undefined) {
      if (def.required) {
        issues.push({ code: "missing_required", path: joinPath(path, name), message: "Required." });
      }
      continue;
    }
    const issue = checkProp(name, def, raw, path, (value) =>
      resolveRename(records, "value", value, { ...scope, prop: name }),
    );
    if (issue) issues.push(issue);
    else value[name] = raw;
  }

  for (const [name, def] of Object.entries(slots)) {
    const raw = Object.hasOwn(input, name) ? input[name] : undefined;
    if (raw === undefined) {
      if (def.required) {
        issues.push({ code: "missing_required", path: joinPath(path, name), message: "Required." });
      }
      continue;
    }
    if (def.kind === "content") {
      const count = Array.isArray(raw) ? raw.length : 1;
      if (!def.multiple && count > 1) {
        issues.push({
          code: "out_of_range",
          path: joinPath(path, name),
          message: "Takes one item.",
        });
      } else if (def.required && count === 0) {
        issues.push({ code: "missing_required", path: joinPath(path, name), message: "Required." });
      } else {
        value[name] = raw;
      }
      continue;
    }
    const problem = iconRefProblem(raw);
    if (problem) {
      issues.push({
        code: "invalid_icon",
        path: joinPath(path, name),
        message: `Icon ${problem}.`,
      });
    } else {
      const ref = raw as Record<string, unknown>;
      value[name] = { ...ref };
    }
  }

  for (const constraint of contract.constraints ?? []) {
    if (!constraint.props.some((name) => isPresent(value[name]))) {
      issues.push({
        code: "constraint",
        path,
        message:
          constraint.message ??
          `Provide at least one of ${constraint.props.map((p) => `"${p}"`).join(", ")}.`,
      });
    }
  }

  return issues.length === 0
    ? { ok: true, value: value as InferProps<C>, issues }
    : { ok: false, issues };
}

/** Fills in contract defaults for props that aren't set. */
export function applyDefaults<
  C extends ComponentContract,
  P extends Readonly<Record<string, unknown>>,
>(contract: C, props: P): P & InferProps<C> {
  const result: Record<string, unknown> = { ...props };
  for (const [name, def] of Object.entries(contract.props)) {
    if (result[name] === undefined && def.default !== undefined) result[name] = def.default;
  }
  return result as P & InferProps<C>;
}
