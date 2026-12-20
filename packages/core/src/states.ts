import { dataAttribute } from "@uiuxengine/tokens";
import {
  type DesignDefinition,
  type StateDimension,
  type StateValues,
  stateDimensions,
} from "./design.ts";
import { kebab } from "./kebab.ts";

/** A dimension's value at rest: `rest` for pointers, off for the others. */
export function restValue(dimension: StateDimension): string | boolean {
  return dimension.kind === "pointer" ? "rest" : false;
}

/** The values a dimension can take, rest first. */
export function dimensionValues(dimension: StateDimension): readonly (string | boolean)[] {
  return dimension.kind === "pointer" ? dimension.values : [false, true];
}

/** The prop dimensions that suppress a dimension, by name. */
export function suppressorsOf(
  design: Pick<DesignDefinition, "states">,
  name: string,
): [string, StateDimension & { kind: "prop" }][] {
  return stateDimensions(design).filter(
    (entry): entry is [string, StateDimension & { kind: "prop" }] =>
      entry[1].kind === "prop" && (entry[1].suppresses ?? []).includes(name),
  );
}

/**
 * The value of every dimension after suppression. Prop dimensions follow their props. State
 * dimensions follow `forced`, then the component's state. Pointer and focus dimensions follow
 * `forced`, and are at rest when it doesn't name them.
 */
export function effectiveStates(
  design: Pick<DesignDefinition, "states">,
  props: Readonly<Record<string, unknown>>,
  forced: StateValues = {},
  state: Readonly<Record<string, unknown>> = {},
): Record<string, string | boolean> {
  const dimensions = stateDimensions(design);
  const values: Record<string, string | boolean> = {};
  for (const [name, dimension] of dimensions) {
    if (dimension.kind === "prop") values[name] = props[dimension.prop] === true;
    else if (dimension.kind === "state") {
      values[name] = forced[name] ?? state[dimension.state] === true;
    } else values[name] = forced[name] ?? restValue(dimension);
  }
  for (const [name, dimension] of dimensions) {
    if (dimension.kind !== "prop" || values[name] !== true) continue;
    for (const suppressed of dimension.suppresses ?? []) {
      const target = design.states[suppressed] as StateDimension | undefined;
      if (target) values[suppressed] = restValue(target);
    }
  }
  return values;
}

/**
 * Every combination of dimension values a component can show, with suppressed dimensions at rest,
 * in dimension order. The first is all at rest.
 */
export function stateCombinations(design: Pick<DesignDefinition, "states">): StateValues[] {
  let combinations: Record<string, string | boolean>[] = [{}];
  for (const [name, dimension] of stateDimensions(design)) {
    combinations = combinations.flatMap((combination) =>
      dimensionValues(dimension).map((value) => ({ ...combination, [name]: value })),
    );
  }
  return combinations.filter((combination) =>
    Object.entries(combination).every(([name, value]) =>
      suppressorsOf(design, name).every(
        ([suppressor]) =>
          combination[suppressor] !== true ||
          value === restValue(design.states[name] as StateDimension),
      ),
    ),
  );
}

/** A short name for a combination: `rest`, or the values that aren't at rest, like `hover, focus`. */
export function stateLabel(design: Pick<DesignDefinition, "states">, values: StateValues): string {
  const active = stateDimensions(design).flatMap(([name, dimension]) => {
    const value = values[name];
    if (value === undefined || value === restValue(dimension)) return [];
    return [typeof value === "string" ? value : name];
  });
  return active.length > 0 ? active.join(", ") : "rest";
}

/**
 * The attributes that force pointer, focus and state dimensions, for previews:
 * `data-uiux-<name>="hover"` and `data-uiux-<name>`. Forcing changes looks only, never behavior.
 */
export function forcedStateAttributes(
  design: Pick<DesignDefinition, "states">,
  values: StateValues,
): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const [name, dimension] of stateDimensions(design)) {
    const value = values[name];
    if (dimension.kind === "prop" || value === undefined || value === restValue(dimension))
      continue;
    attributes[dataAttribute(kebab(name))] = typeof value === "string" ? value : "";
  }
  return attributes;
}

/** The attributes that show a component's own state dimensions, from its state: `data-uiux-<name>`. */
export function stateAttributes(
  design: Pick<DesignDefinition, "states">,
  state: Readonly<Record<string, unknown>>,
): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const [name, dimension] of stateDimensions(design)) {
    if (dimension.kind === "state" && state[dimension.state] === true) {
      attributes[dataAttribute(kebab(name))] = "";
    }
  }
  return attributes;
}
