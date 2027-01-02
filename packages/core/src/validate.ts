import { dataAttribute } from "@uiuxengine/tokens";
import { ARIA_STATES, ariaStateProblem, multiselectableProblem } from "./aria.ts";
import type {
  ComponentContract,
  HostRelation,
  InferProps,
  NativeInputType,
  PayloadDef,
  PayloadFieldDef,
  PropDef,
  Semantics,
  StateDef,
} from "./contract.ts";
import { iconRefProblem } from "./icon.ts";
import { type IdentityRecord, resolveRename } from "./identity.ts";
import { COMPONENT_ID_PATTERN as ID } from "./ids.ts";
import { type Issue, joinPath, type Result } from "./issues.ts";
import { kebab } from "./kebab.ts";

const NAME = /^[a-z][a-zA-Z0-9]*$/;
const VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const NATIVE_INPUT_TYPES: readonly string[] = ["checkbox", "radio"] satisfies NativeInputType[];
const HOST_RELATIONS: readonly string[] = ["controls", "labelledBy"] satisfies HostRelation[];
const ORIENTATIONS: readonly string[] = ["horizontal", "vertical"];
/** The roles `aria-orientation` is allowed on, from WAI-ARIA 1.2. */
const ORIENTED_ROLES: readonly string[] = [
  "listbox",
  "menu",
  "menubar",
  "radiogroup",
  "scrollbar",
  "select",
  "separator",
  "slider",
  "tablist",
  "toolbar",
  "tree",
  "treegrid",
];
/** The roles with a value between bounds (`aria-valuenow`), from WAI-ARIA 1.2. */
const RANGE_ROLES: readonly string[] = ["scrollbar", "separator", "slider", "spinbutton"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Attributes the Engine sets itself, which no prop, slot, state or dimension may take. */
const RESERVED_NAMES: readonly string[] = [
  "part",
  "indicator",
  "node",
  "theme",
  "colorMode",
  "density",
];

/**
 * Why a prop, slot, state or dimension can't have a name, or undefined when it can. Its attribute
 * would be one the Engine sets for parts, indicators, spec nodes, modes or presence (`hasLabel`
 * would be `data-uiux-has-label`).
 */
export function reservedNameProblem(name: string): string | undefined {
  if (RESERVED_NAMES.includes(name)) {
    return `"${name}" is reserved: ${dataAttribute(kebab(name))} is set by the Engine.`;
  }
  if (/^has[A-Z]/.test(name)) {
    return `"${name}" is reserved: ${dataAttribute("has-*")} attributes mark present props and slots.`;
  }
  return undefined;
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

  if (!ID.test(contract.id)) problem("id", `"${contract.id}" must look like "uiux.button".`);
  if (!NAME.test(contract.name)) problem("name", `"${contract.name}" must be camelCase.`);
  else if (ID.test(contract.id)) {
    const local = contract.id.slice(contract.id.indexOf(".") + 1);
    const expected = local.replace(/-(.)/g, (_, letter: string) => letter.toUpperCase());
    if (contract.name !== expected) {
      problem(
        "name",
        `"${contract.name}" must be "${expected}", the id "${contract.id}" in camelCase.`,
      );
    }
  }
  if (!VERSION.test(contract.version)) problem("version", `"${contract.version}" must be semver.`);
  if (contract.specs !== undefined && contract.specs !== false) {
    problem("specs", "Only false, which keeps the component out of specs. Leave it out otherwise.");
  }

  const names = new Set<string>();
  for (const [group, defs] of [
    ["props", contract.props],
    ["slots", contract.slots ?? {}],
  ] as const) {
    for (const [name, def] of Object.entries(defs)) {
      const path = `${group}.${name}`;
      if (!NAME.test(name)) problem(path, `"${name}" must be camelCase.`);
      const reserved = reservedNameProblem(name);
      if (reserved) problem(path, reserved);
      if (names.has(name)) problem(path, `"${name}" is declared as both a prop and a slot.`);
      names.add(name);
      if ((def.kind === "enum" || def.kind === "boolean") && def.setBy !== undefined) {
        if (def.setBy !== "owner") problem(path, 'setBy is "owner". Leave it out otherwise.');
        if (def.default === undefined) problem(path, "A prop its owner sets needs a default.");
        if (def.default === true) problem(path, "A boolean its owner sets is off by default.");
      }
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
        if (typeof def.accepts === "string") {
          if (def.accepts !== "any") problem(path, 'accepts is a list of ids, or "any".');
          if (contract.semantics.slots?.[name]) {
            problem(path, "A slot with semantics names the components it accepts.");
          }
        } else {
          if (def.accepts.length === 0)
            problem(path, "A content slot accepts at least one component.");
          for (const id of def.accepts) {
            if (!ID.test(id)) problem(path, `"${id}" must be a component id like "uiux.button".`);
          }
        }
      }
      if (def.kind === "text" && def.nullable !== undefined) {
        problem(path, "Only payload fields can be nullable.");
      }
    }
  }
  const events = contract.events ?? {};
  for (const [name, def] of Object.entries(events)) {
    const path = `events.${name}`;
    if (!NAME.test(name)) problem(path, `"${name}" must be camelCase.`);
    if (names.has(name)) problem(path, `"${name}" is also a prop or slot.`);
    if (def.activation !== undefined && def.activation !== true) {
      problem(`${path}.activation`, "Only true. Leave it out otherwise.");
    }
    for (const [field, fieldDef] of Object.entries(def.payload ?? {})) {
      if (!NAME.test(field)) problem(`${path}.payload.${field}`, `"${field}" must be camelCase.`);
      if (fieldDef.kind === "enum" && fieldDef.values.length === 0) {
        problem(`${path}.payload.${field}`, "An enum needs at least one value.");
      }
      if ((fieldDef.kind as string) === "destination") {
        problem(`${path}.payload.${field}`, "A payload can't carry a destination.");
      }
    }
  }
  const state = contract.state ?? {};
  for (const [name, def] of Object.entries(state)) {
    const path = `state.${name}`;
    if (!NAME.test(name)) problem(path, `"${name}" must be camelCase.`);
    const reserved = reservedNameProblem(name);
    if (reserved) problem(path, reserved);
    if (names.has(name) || Object.hasOwn(events, name)) {
      problem(path, `"${name}" is also a prop, slot or event.`);
    }
    if (def.initial !== undefined && stateValueProblem(def, def.initial)) {
      problem(path, `initial ${stateValueProblem(def, def.initial)}`);
    }
    if (def.event === undefined) continue;
    const field = events[def.event]?.payload?.[name];
    if (!Object.hasOwn(events, def.event)) {
      problem(path, `Its event "${def.event}" isn't declared.`);
    } else if (!field || !fieldFits(def, field)) {
      problem(path, `"${def.event}" needs a payload field "${name}" that holds a ${def.kind}.`);
    }
  }
  if (contract.item) {
    const { key, text, disabled } = contract.item;
    const keyDef = contract.props[key];
    if (keyDef?.kind !== "text" || !keyDef.required) {
      problem("item.key", `"${key}" must be a required text prop.`);
    }
    if (contract.props[text]?.kind !== "text")
      problem("item.text", `"${text}" must be a text prop.`);
    if (disabled !== undefined && contract.props[disabled]?.kind !== "boolean") {
      problem("item.disabled", `"${disabled}" must be a boolean prop.`);
    }
  }
  if (contract.modal) {
    const { open, dismissible } = contract.modal;
    const shown = state[open];
    if (shown?.kind !== "boolean" || shown.event === undefined) {
      problem("modal.open", `"${open}" must be a boolean state with an event.`);
    }
    if (contract.props[dismissible]?.kind !== "boolean") {
      problem("modal.dismissible", `"${dismissible}" must be a boolean prop.`);
    }
  }
  for (const [index, constraint] of (contract.constraints ?? []).entries()) {
    const path = `constraints.${index}`;
    if (constraint.kind === "keyOf") {
      const kind = state[constraint.state]?.kind;
      if (kind !== "text" && kind !== "list") {
        problem(path, `"${constraint.state}" must be a text or list state.`);
      }
      if (contract.slots?.[constraint.slot]?.kind !== "content") {
        problem(path, `"${constraint.slot}" must be a content slot.`);
      }
      continue;
    }
    const named =
      constraint.kind === "requires" ? [constraint.prop, constraint.requires] : constraint.props;
    for (const name of named) {
      if (!names.has(name)) problem(path, `"${name}" is not a prop or slot.`);
    }
  }
  const { parts = {}, labelable, slots: slotSemantics = {}, ...root } = contract.semantics;
  checkSemantics(contract, root, "semantics", problem);
  if (labelable !== undefined && labelable !== "root" && !Object.hasOwn(parts, labelable)) {
    problem("semantics.labelable", `"${labelable}" must be a semantic part or "root".`);
  }
  for (const [name, semantics] of Object.entries(slotSemantics)) {
    const path = `semantics.slots.${name}`;
    const def = contract.slots?.[name];
    if (def?.kind !== "content" || def.multiple) {
      problem(path, `"${name}" must be a content slot that takes one item.`);
    }
    for (const [source, attribute] of Object.entries(semantics.states ?? {})) {
      if (contract.props[source]?.kind !== "boolean") {
        problem(`${path}.states.${source}`, `"${source}" must be a boolean prop.`);
      }
      if (!ARIA_STATES.includes(attribute)) {
        problem(
          `${path}.states.${source}`,
          `"${attribute}" isn't one of ${ARIA_STATES.join(", ")}.`,
        );
      }
    }
  }
  if (root.labelledBy !== undefined && !Object.hasOwn(parts, root.labelledBy)) {
    problem("semantics.labelledBy", `"${root.labelledBy}" must be a semantic part.`);
  }
  if (root.activeDescendant !== undefined && root.activeDescendant !== "root") {
    if (!Object.hasOwn(parts, root.activeDescendant)) {
      problem(
        "semantics.activeDescendant",
        `"${root.activeDescendant}" must be a semantic part or "root".`,
      );
    }
  }
  for (const [part, semantics] of Object.entries(parts)) {
    const path = `semantics.parts.${part}`;
    checkSemantics(contract, semantics, path, problem);
    for (const key of ["labelledBy", "controls", "activeDescendant"] as const) {
      const target = semantics[key];
      if (target === undefined || (target === "root" && key === "activeDescendant")) continue;
      if (target === part || !Object.hasOwn(parts, target)) {
        problem(`${path}.${key}`, `"${target}" must be another semantic part.`);
      }
    }
    if (semantics.controls !== undefined && semantics.host?.includes("controls")) {
      problem(`${path}.host`, "An element controls its own part or the host's, not both.");
    }
    if (semantics.covers !== undefined && Object.hasOwn(parts, semantics.covers)) {
      problem(`${path}.covers`, `"${semantics.covers}" is a semantic part, which covers nothing.`);
    }
    // A combobox or listbox named by reference gives its chosen value, not its label.
    const labeller = semantics.labelledBy && parts[semantics.labelledBy]?.role;
    if (labeller === "combobox" || labeller === "listbox") {
      problem(
        `${path}.labelledBy`,
        `A ${labeller} names other elements by its value. Label "${part}" with a prop instead.`,
      );
    }
  }
  return issues;
}

/** Checks the role, states and label of the root or of a part. */
function checkSemantics(
  contract: ComponentContract,
  semantics: Omit<Semantics, "parts" | "labelable" | "slots">,
  path: string,
  problem: (path: string, message: string) => void,
) {
  const attributes = new Set<string>();
  for (const [name, attribute] of Object.entries(semantics.states ?? {})) {
    const at = `${path}.states.${name}`;
    const boolean =
      contract.props[name]?.kind === "boolean" || contract.state?.[name]?.kind === "boolean";
    if (!boolean) problem(at, `"${name}" must be a boolean prop or state.`);
    const ariaProblem = ariaStateProblem(attribute, semantics.role);
    if (ariaProblem) problem(at, ariaProblem);
    if (attributes.has(attribute)) problem(at, `"${attribute}" is set by more than one prop.`);
    attributes.add(attribute);
  }
  if (semantics.nativeType !== undefined) {
    if (semantics.nativeElement !== "input") {
      problem(`${path}.nativeType`, "Only a native input has a type.");
    } else if (!NATIVE_INPUT_TYPES.includes(semantics.nativeType)) {
      problem(
        `${path}.nativeType`,
        `"${semantics.nativeType}" isn't one of ${NATIVE_INPUT_TYPES.join(", ")}.`,
      );
    }
  }
  const { label } = semantics;
  if (label !== undefined && contract.props[label]?.kind !== "text") {
    problem(`${path}.label`, `"${label}" must be a text prop.`);
  }
  const { visibleLabel } = semantics;
  if (visibleLabel !== undefined) {
    if (contract.props[visibleLabel]?.kind !== "text") {
      problem(`${path}.visibleLabel`, `"${visibleLabel}" must be a text prop.`);
    } else if (contract.semantics.nativeElement !== "label" || path === "semantics") {
      problem(`${path}.visibleLabel`, "Only a part inside a root `label` is named by its text.");
    }
  }
  const relations = semantics.host ?? [];
  for (const [index, relation] of relations.entries()) {
    if (!HOST_RELATIONS.includes(relation)) {
      problem(`${path}.host.${index}`, `"${relation}" isn't one of ${HOST_RELATIONS.join(", ")}.`);
    } else if (relations.indexOf(relation) !== index) {
      problem(`${path}.host.${index}`, `"${relation}" is listed more than once.`);
    }
  }
  if (relations.includes("labelledBy") && semantics.labelledBy !== undefined) {
    problem(`${path}.host`, "An element is labelled by its own part or by the host's, not both.");
  }
  if (semantics.orientation !== undefined) {
    const def = contract.props[semantics.orientation];
    const values = def?.kind === "enum" ? def.values : [];
    if (values.length === 0 || values.some((value) => !ORIENTATIONS.includes(value))) {
      problem(
        `${path}.orientation`,
        `"${semantics.orientation}" must be an enum prop of ${ORIENTATIONS.join(" and ")}.`,
      );
    }
    if (!ORIENTED_ROLES.includes(semantics.role)) {
      problem(
        `${path}.orientation`,
        `"aria-orientation" isn't allowed on role "${semantics.role}".`,
      );
    }
  }
  if (semantics.range !== undefined) {
    const { value, min, max, text } = semantics.range;
    const at = `${path}.range`;
    const numeric =
      contract.props[value]?.kind === "number" || contract.state?.[value]?.kind === "number";
    if (!numeric) problem(`${at}.value`, `"${value}" must be a number prop or state.`);
    for (const [field, name] of [
      ["min", min],
      ["max", max],
    ] as const) {
      if (contract.props[name]?.kind !== "number") {
        problem(`${at}.${field}`, `"${name}" must be a number prop.`);
      }
    }
    if (text !== undefined && contract.props[text]?.kind !== "text") {
      problem(`${at}.text`, `"${text}" must be a text prop.`);
    }
    if (!RANGE_ROLES.includes(semantics.role)) {
      problem(at, `"aria-valuenow" isn't allowed on role "${semantics.role}".`);
    }
  }
  if (semantics.multiselectable) {
    const roleProblem = multiselectableProblem(semantics.role);
    if (roleProblem) problem(`${path}.multiselectable`, roleProblem);
  }
}

/** Whether a payload field can carry a state's value. */
function fieldFits(def: StateDef, field: PayloadFieldDef): boolean {
  if (def.kind === "text") {
    return field.kind === "text" && (field.nullable === true || typeof def.initial === "string");
  }
  return field.kind === def.kind;
}

/** Why a value can't be a state's value, or undefined if it can. */
export function stateValueProblem(def: StateDef, value: unknown): string | undefined {
  switch (def.kind) {
    case "boolean":
      return typeof value === "boolean" ? undefined : "must be a boolean.";
    case "text":
      return value === null || typeof value === "string" ? undefined : "must be a string or null.";
    case "list":
      return Array.isArray(value) && value.every((item) => typeof item === "string")
        ? undefined
        : "must be a list of strings.";
    case "number":
      return typeof value === "number" && Number.isFinite(value)
        ? undefined
        : "must be a finite number.";
  }
}

/** A state's empty value: `false`, `null`, `[]` or `0`. */
export function emptyStateValue(def: StateDef): boolean | null | readonly string[] | number {
  switch (def.kind) {
    case "boolean":
      return false;
    case "text":
      return null;
    case "list":
      return [];
    case "number":
      return 0;
  }
}

/** A state's initial value when nothing else sets it: the contract's `initial`, or empty. */
export function initialStateValue(
  def: StateDef,
): boolean | string | null | readonly string[] | number {
  return def.initial ?? emptyStateValue(def);
}

/**
 * Validates untrusted initial values for a contract's controllable state, as a spec gives them.
 * Owner-set state can't be set. Never throws.
 */
export function validateState(
  contract: ComponentContract,
  input: unknown,
  options: { path?: string } = {},
): Result<Record<string, unknown>> {
  const path = options.path ?? "";
  if (!isRecord(input)) {
    return { ok: false, issues: [{ code: "not_object", path, message: "Expected an object." }] };
  }
  const issues: Issue[] = [];
  const value: Record<string, unknown> = {};
  for (const [name, raw] of Object.entries(input)) {
    const at = joinPath(path, name);
    const def = Object.hasOwn(contract.state ?? {}, name) ? contract.state?.[name] : undefined;
    if (!def) {
      issues.push({
        code: "unknown_state",
        path: at,
        message: `"${contract.id}" has no state "${name}".`,
      });
      continue;
    }
    if (def.event === undefined) {
      issues.push({
        code: "unknown_state",
        path: at,
        message: `"${name}" is set by the component that contains "${contract.id}".`,
      });
      continue;
    }
    const problem = stateValueProblem(def, raw);
    if (problem) issues.push({ code: "invalid_type", path: at, message: `Value ${problem}` });
    else value[name] = Array.isArray(raw) ? [...raw] : raw;
  }
  return issues.length === 0 ? { ok: true, value, issues } : { ok: false, issues };
}

/** Why a payload field's value is wrong, or undefined if it fits. */
function payloadFieldProblem(def: PayloadFieldDef, value: unknown): string | undefined {
  if (def.kind === "list") {
    return Array.isArray(value) && value.every((item) => typeof item === "string")
      ? undefined
      : "Expected a list of strings.";
  }
  if (value === null && def.kind === "text" && def.nullable) return undefined;
  return checkProp("", def, value, "", () => undefined)?.message;
}

/**
 * Validates an untrusted payload against its definition. Every field is required unless it sets
 * `required: false`, and fields it doesn't declare are rejected. Without a definition, a payload
 * must be absent. Never throws.
 */
export function validatePayload(
  def: PayloadDef | undefined,
  input: unknown,
  options: { path?: string } = {},
): Result<Record<string, unknown> | undefined> {
  const path = options.path ?? "";
  if (def === undefined) {
    return input === undefined
      ? { ok: true, value: undefined, issues: [] }
      : { ok: false, issues: [{ code: "invalid_payload", path, message: "Takes no payload." }] };
  }
  if (!isRecord(input)) {
    return { ok: false, issues: [{ code: "not_object", path, message: "Expected an object." }] };
  }
  const issues: Issue[] = [];
  const value: Record<string, unknown> = {};
  for (const key of Object.keys(input)) {
    if (!Object.hasOwn(def, key)) {
      issues.push({
        code: "invalid_payload",
        path: joinPath(path, key),
        message: `Unknown field "${key}".`,
      });
    }
  }
  for (const [name, field] of Object.entries(def)) {
    const at = joinPath(path, name);
    const raw = Object.hasOwn(input, name) ? input[name] : undefined;
    if (raw === undefined) {
      if (field.required !== false) {
        issues.push({ code: "missing_required", path: at, message: "Required." });
      }
      continue;
    }
    const problem = payloadFieldProblem(field, raw);
    if (problem) issues.push({ code: "invalid_payload", path: at, message: problem });
    else value[name] = Array.isArray(raw) ? [...raw] : raw;
  }
  return issues.length === 0 ? { ok: true, value, issues } : { ok: false, issues };
}

/**
 * Why a payload can't be passed where another is expected, or undefined if it can: every field the
 * target requires is one the source always has, with the same kind and no values the target lacks.
 * Value bounds are left to `validatePayload` (ADR 0030).
 */
export function payloadFitProblem(
  source: PayloadDef | undefined,
  target: PayloadDef | undefined,
): string | undefined {
  for (const [name, field] of Object.entries(target ?? {})) {
    const given = source?.[name];
    if (!given) {
      if (field.required === false) continue;
      return `"${name}" is required but not provided.`;
    }
    if (given.required === false && field.required !== false) {
      return `"${name}" is required but not always provided.`;
    }
    if (given.kind !== field.kind) return `"${name}" is ${given.kind}, not ${field.kind}.`;
    if (given.kind === "text" && given.nullable && !(field.kind === "text" && field.nullable)) {
      return `"${name}" can be null.`;
    }
    if (given.kind === "enum" && field.kind === "enum") {
      const missing = given.values.filter((value) => !field.values.includes(value));
      if (missing.length > 0) return `"${name}" can be ${missing.map((v) => `"${v}"`).join(", ")}.`;
    }
  }
  return undefined;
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
    case "destination":
      if (typeof value !== "string" || value === "") {
        return { code: "invalid_type", path: at, message: "Expected a non-empty string." };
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
  const scope = { component: contract.id };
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
            : `"${contract.id}" has no prop or slot "${key}".`,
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
    if (constraint.kind === "requires") {
      if (isPresent(value[constraint.prop]) && !isPresent(value[constraint.requires])) {
        issues.push({
          code: "constraint",
          path: joinPath(path, constraint.prop),
          message:
            constraint.message ?? `"${constraint.prop}" needs "${constraint.requires}" as well.`,
        });
      }
      continue;
    }
    if (constraint.kind !== "requireOneOf") continue;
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
