import type {
  ComponentContract,
  ContentSlotDef,
  DesignDefinition,
  PropDef,
  StateDef,
} from "@uiuxengine/core";
import { dimensionValues, stateDimensions } from "@uiuxengine/core";

/** A prop the workbench edits, by kind. Axes come first, as they do in Figma. */
export interface PropControl {
  name: string;
  def: PropDef;
  axis: boolean;
}

export interface IconSlotControl {
  name: string;
  kind: "icon";
  required: boolean;
}

/**
 * A content slot. A single slot that accepts several components offers a choice between them;
 * items themselves are edited on their own pages.
 */
export interface ContentSlotControl {
  name: string;
  kind: "content";
  def: ContentSlotDef;
}

export type SlotControl = IconSlotControl | ContentSlotControl;

/**
 * Contract state. Controllable state is held by the workbench and follows the component's events.
 * `keys` names the slot whose item keys are its values. Owner-set state is shown, never set.
 */
export interface StateControl {
  name: string;
  def: StateDef;
  controllable: boolean;
  keys?: string;
}

/**
 * A visual state dimension the workbench forces: pointer, focus, and states that only an owner
 * sets. Prop dimensions follow their props, and controllable state shows itself.
 */
export interface VisualControl {
  name: string;
  values: readonly (string | boolean)[];
  /** The props that hold this dimension at rest while they are on. */
  suppressedBy: readonly string[];
}

export interface Controls {
  props: PropControl[];
  slots: SlotControl[];
  state: StateControl[];
  visual: VisualControl[];
  events: string[];
}

/**
 * The controls of a contract. The design says which props are axes and which visual states there
 * are, so without one, as for a Pro block (ADR 0059), no prop is an axis and no state is forced.
 */
export function controlsOf(contract: ComponentContract, design?: DesignDefinition): Controls {
  const axes = new Set(design?.axes);
  const props = Object.entries(contract.props)
    .map(([name, def]) => ({ name, def, axis: axes.has(name) }))
    .sort((a, b) => Number(b.axis) - Number(a.axis));

  const slots = Object.entries(contract.slots ?? {}).map(
    ([name, def]): SlotControl =>
      def.kind === "icon"
        ? { name, kind: "icon", required: def.required === true }
        : { name, kind: "content", def },
  );

  const keyOf = new Map(
    (contract.constraints ?? []).flatMap((constraint) =>
      constraint.kind === "keyOf" ? [[constraint.state, constraint.slot] as const] : [],
    ),
  );
  const state = Object.entries(contract.state ?? {}).map(([name, def]): StateControl => {
    const keys = keyOf.get(name);
    return { name, def, controllable: def.event !== undefined, ...(keys ? { keys } : {}) };
  });

  const dimensions = design ? stateDimensions(design) : [];
  const visual = dimensions.flatMap(([name, dimension]): VisualControl[] => {
    if (dimension.kind === "prop") return [];
    if (dimension.kind === "state" && contract.state?.[dimension.state]?.event) return [];
    const suppressedBy = dimensions.flatMap(([, other]) =>
      other.kind === "prop" && other.suppresses?.includes(name) ? [other.prop] : [],
    );
    return [{ name, values: dimensionValues(dimension), suppressedBy }];
  });

  return { props, slots, state, visual, events: Object.keys(contract.events ?? {}) };
}
