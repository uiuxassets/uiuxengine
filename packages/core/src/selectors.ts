import { dataAttribute } from "@uiuxengine/tokens";
import { acceptedIds } from "./composition.ts";
import type { ComponentContract } from "./contract.ts";
import type {
  DesignDefinition,
  DesignNode,
  FrameNode,
  Indicator,
  SlotNode,
  StateDimension,
} from "./design.ts";
import { walkDesign } from "./design.ts";
import { componentClass } from "./ids.ts";
import { kebab } from "./kebab.ts";
import { restValue, suppressorsOf } from "./states.ts";

/** The definitions of other components, such as the items a slot's indicator draws. */
export type ComponentDefinitions = readonly {
  contract: ComponentContract;
  design: DesignDefinition;
}[];

/**
 * The selectors from a root's children to its parts: `[data-uiux-part="a"] > [data-uiux-part="b"]`, and
 * `""` for the root. A semantic part that covers a frame is inside that frame.
 */
export function partChains(
  contract: ComponentContract,
  design: DesignDefinition,
): (id: string) => string {
  const parents = new Map<string, FrameNode | undefined>();
  const nodes = new Map<string, DesignNode>();
  walkDesign(design.root, (node, parent) => {
    parents.set(node.id, parent);
    nodes.set(node.id, node);
  });
  const partChain = (id: string): string => {
    const covers = contract.semantics.parts?.[id]?.covers;
    if (covers !== undefined && !nodes.has(id)) {
      const frame = partChain(covers);
      return frame === ""
        ? `[${dataAttribute("part")}="${id}"]`
        : `${frame} > [${dataAttribute("part")}="${id}"]`;
    }
    const chain: string[] = [];
    let current = nodes.get(id);
    while (current && current.id !== design.root.id) {
      chain.unshift(`[${dataAttribute("part")}="${current.id}"]`);
      current = parents.get(current.id);
    }
    return chain.join(" > ");
  };
  return partChain;
}

/**
 * A selector for one value of a dimension, without suppression. `chain` gives the path from the
 * root to a part, for pointer and focus dimensions that follow a part.
 */
function valueSelector(
  name: string,
  dimension: StateDimension,
  value: string | boolean,
  chain: (part: string) => string,
): string {
  const attribute = dataAttribute(kebab(name));
  /** The root's own pseudo-class, or the part's through `:has()`. */
  const on = (pseudo: string) =>
    "part" in dimension && dimension.part ? `:has(> ${chain(dimension.part)}${pseudo})` : pseudo;
  switch (dimension.kind) {
    case "prop":
      return value
        ? `[${dataAttribute(kebab(dimension.prop))}]`
        : `:not([${dataAttribute(kebab(dimension.prop))}])`;
    case "state":
      return value ? `[${attribute}]` : `:not([${attribute}])`;
    case "focus": {
      const focus = on(":focus-visible");
      return value ? `:is(${focus}, [${attribute}])` : `:not(${focus}, [${attribute}])`;
    }
    case "pointer": {
      const pressable = dimension.values.includes("pressed");
      const pressed = `${on(":active")}, [${attribute}="pressed"]`;
      if (value === "pressed") return `:is(${pressed})`;
      if (value === "hover") {
        const hover = `:is(${on(":hover")}, [${attribute}="hover"])`;
        return pressable ? `${hover}:not(${pressed})` : hover;
      }
      return pressable
        ? `:not(${on(":hover")}, ${on(":active")}, [${attribute}])`
        : `:not(${on(":hover")}, [${attribute}])`;
    }
  }
}

/**
 * A selector for one value of a dimension. While a suppressing prop is on, the dimension is at
 * rest whatever the pointer, focus or state does.
 */
export function stateSelector(
  design: DesignDefinition,
  name: string,
  value: string | boolean,
  chain: (part: string) => string,
): string {
  const dimension = design.states[name] as StateDimension | undefined;
  if (!dimension) throw new Error(`Unknown state dimension "${name}".`);
  const selector = valueSelector(name, dimension, value, chain);
  const suppressors = suppressorsOf(design, name).map(
    ([, suppressor]) => `[${dataAttribute(kebab(suppressor.prop))}]`,
  );
  if (suppressors.length === 0) return selector;
  return value === restValue(dimension)
    ? `:is(${selector}, ${suppressors.join(", ")})`
    : `${selector}:not(${suppressors.join(", ")})`;
}

/** An item a slot's indicator follows: its definition, and what finds it. */
export interface IndicatedItem {
  contract: ComponentContract;
  design: DesignDefinition;
  className: string;
  /** The name of the item's dimension that follows the indicated state. */
  dimension: string;
  chain: (id: string) => string;
}

/** The items a slot's indicator can sit behind. Throws when `definitions` lacks one. */
export function indicatedItems(
  contract: ComponentContract,
  slot: SlotNode,
  definitions: ComponentDefinitions,
): IndicatedItem[] {
  const indicator = slot.indicator as Indicator;
  const def = contract.slots?.[slot.source.slot];
  return (def?.kind === "content" ? acceptedIds(def) : []).map((id) => {
    const item = definitions.find((definition) => definition.contract.id === id);
    if (!item) throw new Error(`The indicator of ${contract.id} needs the definition of ${id}.`);
    const dimension = Object.entries(item.design.states).find(
      ([, state]) => state.kind === "state" && state.state === indicator.state,
    )?.[0];
    if (!dimension) throw new Error(`No state dimension of ${id} follows "${indicator.state}".`);
    return {
      ...item,
      className: componentClass(item.contract),
      dimension,
      chain: partChains(item.contract, item.design),
    };
  });
}

/** The slot a design's indicator moves in. A design has at most one. */
export function indicatorSlot(design: DesignDefinition): SlotNode | undefined {
  const found: SlotNode[] = [];
  walkDesign(design.root, (node) => {
    if (node.kind === "slot" && node.indicator) found.push(node);
  });
  return found[0];
}

/** An item the indicated state is on, with more of its dimensions' selectors when given. */
export function indicatedSelector(item: IndicatedItem, qualifiers = ""): string {
  const on = stateSelector(item.design, item.dimension, true, item.chain);
  return `.${item.className}:where(${on}${qualifiers})`;
}

/**
 * The custom properties a renderer sets on the root, in pixels: the box of the indicated part in
 * the slot frame, from the frame's top left corner.
 */
export const INDICATOR_PROPERTIES = {
  x: "--_uiux-indicator-x",
  y: "--_uiux-indicator-y",
  width: "--_uiux-indicator-width",
  height: "--_uiux-indicator-height",
} as const;

/** Where a slot's indicator moves, and the items it can sit behind (ADR 0048). */
export interface IndicatorSelectors {
  /** From the root's children to the slot frame the layer moves in. */
  slot: string;
  /**
   * For each item the slot accepts: one the state is on, a child of the slot frame, and from it to
   * the part the layer covers, `""` for its root.
   */
  items: readonly { selector: string; part: string }[];
}

/**
 * The selectors a renderer measures a design's indicator with, or `undefined` when it has none.
 * `definitions` holds the items its slot accepts.
 */
export function indicatorSelectors(
  contract: ComponentContract,
  design: DesignDefinition,
  definitions: ComponentDefinitions,
): IndicatorSelectors | undefined {
  const slot = indicatorSlot(design);
  if (!slot?.indicator) return undefined;
  const { part } = slot.indicator;
  return {
    slot: partChains(contract, design)(slot.id),
    items: indicatedItems(contract, slot, definitions).map((item) => ({
      selector: indicatedSelector(item),
      part: item.chain(part),
    })),
  };
}
