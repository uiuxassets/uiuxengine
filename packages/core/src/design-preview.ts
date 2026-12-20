import { dataAttribute } from "@uiuxengine/tokens";
import type { ComponentContract } from "./contract.ts";
import {
  type DesignDefinition,
  isPropBinding,
  type StateValues,
  stateDimensions,
  walkDesign,
} from "./design.ts";
import { textContentProp } from "./design-resolve.ts";
import { kebab } from "./kebab.ts";
import { forcedStateAttributes, stateCombinations, stateLabel } from "./states.ts";

/** One cell of a component's preview matrix: a combination of axis values in one state. */
export interface PreviewCase {
  /** Axis values, for example `{ variant: "primary", size: "md" }`. */
  axes: Record<string, string>;
  /** A name for the state: the dimension values not at rest, or `rest`. */
  state: string;
  /** The value of every state dimension. */
  states: StateValues;
  /**
   * Contract props and slots for this case: the axis values, the props of prop states, the
   * design's placeholders for every text prop and slot, including props bound to owned instances,
   * and `true` for boolean props that show a part, so that every optional part shows. A label
   * prop with no part is the component's name, and another required text prop with no part is
   * its own name.
   */
  props: Record<string, unknown>;
  /** Attributes that force pointer, focus and state dimensions, and the design's `previewState`. */
  forced: Record<string, string>;
}

function combinations(axes: [string, readonly string[]][]): Record<string, string>[] {
  return axes.reduce<Record<string, string>[]>(
    (results, [name, values]) =>
      results.flatMap((result) => values.map((value) => ({ ...result, [name]: value }))),
    [{}],
  );
}

interface StateCase {
  state: string;
  states: StateValues;
  props: Record<string, boolean>;
  forced: Record<string, string>;
}

function stateCases(design: DesignDefinition): StateCase[] {
  const dimensions = stateDimensions(design);
  return stateCombinations(design).map((states) => {
    const props: Record<string, boolean> = {};
    for (const [name, dimension] of dimensions) {
      if (dimension.kind === "prop" && states[name] === true) props[dimension.prop] = true;
    }
    return {
      state: stateLabel(design, states),
      states,
      props,
      forced: forcedStateAttributes(design, states),
    };
  });
}

/**
 * Every axis combination in every state, in axis order and then state order. For state dimensions
 * that is every combination their suppressions allow. Previews, conformance tests and design tools
 * use the same matrix.
 */
export function previewCases(contract: ComponentContract, design: DesignDefinition): PreviewCase[] {
  const stateProps = new Set(
    Object.values(design.states).flatMap((state) => (state.kind === "prop" ? [state.prop] : [])),
  );
  const content: Record<string, unknown> = {};
  walkDesign(design.root, (node) => {
    if (node.kind === "text") {
      const prop = textContentProp(node);
      if (prop) content[prop] = node.placeholder;
    }
    if (node.kind === "icon" && "slot" in node.source && node.placeholder) {
      content[node.source.slot] = node.placeholder;
    }
    if (node.kind === "slot" && node.placeholder?.length) {
      const slot = contract.slots?.[node.source.slot];
      const multiple = slot?.kind === "content" && slot.multiple;
      content[node.source.slot] = multiple ? node.placeholder : node.placeholder[0];
    }
    if (node.kind === "instance") {
      for (const value of Object.values(node.props)) {
        if (isPropBinding(value) && value.placeholder !== undefined) {
          content[value.prop] = value.placeholder;
        }
      }
    }
    for (const condition of node.visibleWhen ?? []) {
      if ("equals" in condition && condition.equals === true && !stateProps.has(condition.prop)) {
        content[condition.prop] = true;
      }
    }
  });
  const name = contract.name.charAt(0).toUpperCase() + contract.name.slice(1);
  for (const semantics of [contract.semantics, ...Object.values(contract.semantics.parts ?? {})]) {
    if (semantics.label && content[semantics.label] === undefined) content[semantics.label] = name;
  }
  for (const [prop, def] of Object.entries(contract.props)) {
    if (def.kind === "text" && def.required && content[prop] === undefined) content[prop] = prop;
    if (def.kind === "destination" && def.required && content[prop] === undefined) {
      content[prop] = "#";
    }
  }
  const axes = design.axes.map((axis): [string, readonly string[]] => {
    const def = contract.props[axis];
    return [axis, def?.kind === "enum" ? def.values : []];
  });
  const states = stateCases(design);
  const shown = Object.fromEntries(
    Object.keys(design.previewState ?? {}).map((state) => [dataAttribute(kebab(state)), ""]),
  );
  const cases: PreviewCase[] = [];
  for (const axisValues of combinations(axes)) {
    for (const { state, states: values, props, forced } of states) {
      cases.push({
        axes: axisValues,
        state,
        states: values,
        props: { ...content, ...axisValues, ...props },
        forced: { ...shown, ...forced },
      });
    }
  }
  return cases;
}
