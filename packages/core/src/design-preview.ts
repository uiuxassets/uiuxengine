import type { ComponentContract } from "./contract.ts";
import { type DesignDefinition, walkDesign } from "./design.ts";

/** One cell of a component's preview matrix: a combination of axis values in one state. */
export interface PreviewCase {
  /** Axis values, for example `{ variant: "primary", size: "md" }`. */
  axes: Record<string, string>;
  state: string;
  /**
   * Contract props and slots for this case: the axis values, the prop of a prop state, the
   * design's placeholders for every text and icon slot, and `true` for boolean props that show a
   * part, so that every optional part shows.
   */
  props: Record<string, unknown>;
  /** Set for interaction states. Renderers force them with a `data-state` attribute. */
  forcedState?: string;
}

function combinations(axes: [string, readonly string[]][]): Record<string, string>[] {
  return axes.reduce<Record<string, string>[]>(
    (results, [name, values]) =>
      results.flatMap((result) => values.map((value) => ({ ...result, [name]: value }))),
    [{}],
  );
}

/**
 * Every axis combination in every state, in axis order and then state order. Previews, conformance
 * tests and design tools use the same matrix.
 */
export function previewCases(contract: ComponentContract, design: DesignDefinition): PreviewCase[] {
  const stateProps = new Set(
    Object.values(design.states).flatMap((state) => (state.kind === "prop" ? [state.prop] : [])),
  );
  const content: Record<string, unknown> = {};
  walkDesign(design.root, (node) => {
    if (node.kind === "text") content[node.content.prop] = node.placeholder;
    if (node.kind === "icon" && "slot" in node.source && node.placeholder) {
      content[node.source.slot] = node.placeholder;
    }
    for (const condition of node.visibleWhen ?? []) {
      if ("equals" in condition && condition.equals === true && !stateProps.has(condition.prop)) {
        content[condition.prop] = true;
      }
    }
  });
  const axes = design.axes.map((axis): [string, readonly string[]] => {
    const def = contract.props[axis];
    return [axis, def?.kind === "enum" ? def.values : []];
  });
  const cases: PreviewCase[] = [];
  for (const axisValues of combinations(axes)) {
    for (const [state, def] of Object.entries(design.states)) {
      const props: Record<string, unknown> = { ...content, ...axisValues };
      if (def.kind === "prop") props[def.prop] = true;
      cases.push({
        axes: axisValues,
        state,
        props,
        ...(def.kind === "interaction" ? { forcedState: state } : {}),
      });
    }
  }
  return cases;
}
