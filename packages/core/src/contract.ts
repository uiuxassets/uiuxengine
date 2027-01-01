import type { IconRef } from "./icon.ts";

interface PropBase {
  description?: string;
  required?: boolean;
  /**
   * Identity in design tools when it differs from the name. Set it to the old name when renaming
   * (ADR 0012). It never changes after that.
   */
  key?: string;
}

export interface EnumPropDef<V extends string = string> extends PropBase {
  kind: "enum";
  values: readonly V[];
  default?: V;
  /** Keys of values that were renamed, by current value. */
  valueKeys?: Readonly<Partial<Record<V, string>>>;
  /**
   * The component that holds this one sets it, for all its items at once, through the `itemProps`
   * of its slot, as a segmented control sets its segments' size (ADR 0066). Nobody else can: it
   * isn't in the component's schema, and a spec that sets it is rejected. It needs a default.
   */
  setBy?: "owner";
}

export interface BooleanPropDef extends PropBase {
  kind: "boolean";
  default?: boolean;
  /** See `EnumPropDef.setBy`. Off when the slot that holds the component doesn't set it. */
  setBy?: "owner";
}

export interface TextPropDef extends PropBase {
  kind: "text";
  default?: string;
  maxLength?: number;
  /** `null` is a value, for an empty one. Only in payloads. */
  nullable?: boolean;
}

export interface NumberPropDef extends PropBase {
  kind: "number";
  default?: number;
  min?: number;
  max?: number;
  integer?: boolean;
}

/**
 * Where a link goes (ADR 0050). In a renderer it's a URL. In a spec it's the name of a destination
 * the host registers, which the spec renderer turns into its URL.
 */
export interface DestinationPropDef extends PropBase {
  kind: "destination";
  default?: never;
}

export type PropDef =
  | EnumPropDef
  | BooleanPropDef
  | TextPropDef
  | NumberPropDef
  | DestinationPropDef;

export interface IconSlotDef {
  kind: "icon";
  description?: string;
  required?: boolean;
  /** Identity in design tools when it differs from the name. See `PropBase.key`. */
  key?: string;
}

/**
 * Other components, filled by the consumer: one item, or a list of them with `multiple`. In data,
 * such as specs and design placeholders, an item is `{ component, props }`; renderers may take
 * their own content, such as React nodes.
 */
export interface ContentSlotDef {
  kind: "content";
  /**
   * Contract ids of the components the slot takes, or `"any"` for every component but those that are
   * items of a collection, which mean nothing outside their owner (ADR 0062).
   */
  accepts: readonly string[] | "any";
  multiple?: boolean;
  description?: string;
  /** At least one item. */
  required?: boolean;
  /** Identity in design tools when it differs from the name. See `PropBase.key`. */
  key?: string;
}

export type SlotDef = IconSlotDef | ContentSlotDef;

/** A list of strings, such as the keys of a multiple selection. Only in payloads. */
export interface ListFieldDef {
  kind: "list";
  description?: string;
  /** See `PayloadDef`. */
  required?: boolean;
}

export type PayloadFieldDef = Exclude<PropDef, DestinationPropDef> | ListFieldDef;

/**
 * The data an event reports or an action takes, in the prop vocabulary. Unlike props, a field is
 * required unless it sets `required: false`.
 */
export type PayloadDef = Readonly<Record<string, PayloadFieldDef>>;

export interface EventDef {
  description?: string;
  payload?: PayloadDef;
  /**
   * Whether it is a person choosing to do something, as a press is. A changed value, a field losing
   * focus and a list opening aren't. Only such an event opens a modal component in an agent's spec
   * (ADR 0063).
   */
  activation?: true;
}

/** How a component that takes over the page is shown, and how a person leaves it (ADR 0063). */
export interface ModalDescriptor {
  /** A controllable boolean state: whether it is shown. */
  open: string;
  /** A boolean prop: whether a person can leave it. */
  dismissible: string;
}

interface StateBase {
  description?: string;
  /**
   * The event that requests a change, which makes the state controllable: the host may hold it, and
   * a spec may set its initial value. Without one, only the component that contains this one sets
   * it.
   */
  event?: string;
}

export interface BooleanStateDef extends StateBase {
  kind: "boolean";
  /** Defaults to `false`. */
  initial?: boolean;
}

/** Text whose empty value is `null`, so that `""` is a value like any other. */
export interface TextStateDef extends StateBase {
  kind: "text";
  /** Defaults to `null`. With a string, its event may report text only. */
  initial?: string | null;
}

export interface ListStateDef extends StateBase {
  kind: "list";
  /** Defaults to `[]`. */
  initial?: readonly string[];
}

/**
 * A finite number, such as a size (ADR 0049). It has no bounds or step of its own: a component
 * that needs them takes them as props. Never a design state dimension.
 */
export interface NumberStateDef extends StateBase {
  kind: "number";
  /** Defaults to `0`. */
  initial?: number;
}

/** A value that changes while the component is used (ADR 0024). */
export type StateDef = BooleanStateDef | TextStateDef | ListStateDef | NumberStateDef;

/** How an item of a collection is identified, named and disabled, by its props (ADR 0025). */
export interface ItemDescriptor {
  /** A required text prop, unique among the collection's items. */
  key: string;
  /** A text prop: what typeahead matches and what an owner shows for the item. */
  text: string;
  /** A boolean prop. Disabled items can't be chosen and navigation skips them. */
  disabled?: string;
}

/** At least one of the listed props or slots must be present (not empty). */
export interface RequireOneOfConstraint {
  kind: "requireOneOf";
  props: readonly string[];
  message?: string;
}

/** When one prop or slot is present, another must be too: Button's `iconEnd` needs a `label`. */
export interface RequiresConstraint {
  kind: "requires";
  prop: string;
  requires: string;
  message?: string;
}

/** A state's value, or each of its values, is the key of an item in a content slot, or empty. */
export interface KeyOfConstraint {
  kind: "keyOf";
  state: string;
  slot: string;
  message?: string;
}

export type Constraint = RequireOneOfConstraint | RequiresConstraint | KeyOfConstraint;

export type AriaState =
  | "aria-disabled"
  | "aria-selected"
  | "aria-checked"
  | "aria-pressed"
  | "aria-expanded"
  | "aria-busy"
  | "aria-current"
  | "aria-invalid"
  | "aria-required";

/** What assistive technology is told about an element. */
interface ElementSemantics {
  /** The ARIA role the element exposes. */
  role: string;
  /** The native HTML element renderers should use, when there is one. */
  nativeElement?: string;
  /**
   * The `type` of a native `input`, such as `checkbox` (ADR 0047). It decides the role the element
   * already has and the states it reports itself, which renderers set natively instead of as ARIA.
   */
  nativeType?: NativeInputType;
  /**
   * What assistive technology is told about boolean props and states:
   * `{ disabled: "aria-disabled" }`.
   */
  states?: Readonly<Record<string, AriaState>>;
  /** A text prop that names the element (`aria-label`), when no visible text does. */
  label?: string;
  /**
   * A text prop that names the element by being shown in the native `label` around it, such as a
   * Checkbox's `label`.
   */
  visibleLabel?: string;
  /** Whether more than one item can be selected (`aria-multiselectable`). */
  multiselectable?: boolean;
  /**
   * The element whose collection's active item this one points at (`aria-activedescendant`): a
   * semantic part, or `root`.
   */
  activeDescendant?: string;
  /** Another semantic part whose text names this element (`aria-labelledby`). */
  labelledBy?: string;
  /** Design parts whose text describes this element (`aria-describedby`), while they're shown. */
  describedBy?: readonly string[];
  /**
   * Relationships to elements the host owns, by ids the host passes renderers (ADR 0048): a tab
   * `controls` its panel, which is `labelledBy` the tab.
   */
  host?: readonly HostRelation[];
  /** An enum prop of `horizontal` and `vertical` that is the element's `aria-orientation`. */
  orientation?: string;
  /** The element's value and its bounds, as ARIA reports them (ADR 0049). */
  range?: RangeSemantics;
}

/**
 * A value between bounds: `aria-valuenow`, clamped to the bounds, `aria-valuemin`, `aria-valuemax`
 * and, when the text prop is given, `aria-valuetext`.
 */
export interface RangeSemantics {
  /** A number state or prop. */
  value: string;
  /** Number props. */
  min: string;
  max: string;
  /** A text prop that says the value in words, such as "240 pixels". */
  text?: string;
}

/** The native input types a contract can name. */
export type NativeInputType = "checkbox" | "radio";

/** A relationship an element takes to an element its host owns. */
export type HostRelation = "controls" | "labelledBy";

/** An element inside the component, by the name of its design part (ADR 0026). */
export interface PartSemantics extends ElementSemantics {
  /** A semantic part this one opens or controls (`aria-controls`). */
  controls?: string;
  /**
   * A design frame this element sits over instead of being a design part: a native control the
   * design doesn't draw, such as the input over a checkbox's box (ADR 0047). Renderers put it last
   * inside the frame, at the frame's size; design tools have no layer for it.
   */
  covers?: string;
}

/**
 * What an owner tells assistive technology about the item of one of its content slots, on the
 * item's labelable element (ADR 0033).
 */
export interface SlotSemantics {
  /** A design part whose text names the item: `for` on a native label, else `aria-labelledby`. */
  labelledBy?: string;
  /** Design parts whose text describes the item (`aria-describedby`), while they're shown. */
  describedBy?: readonly string[];
  /** ARIA states the owner's boolean props set on the item: `{ invalid: "aria-invalid" }`. */
  states?: Readonly<Record<string, AriaState>>;
}

export interface Semantics extends ElementSemantics {
  /** Elements other than the root, by design part. Designs must have each of them. */
  parts?: Readonly<Record<string, PartSemantics>>;
  /**
   * The element an owner's label names and its descriptions describe: a semantic part, or `root`.
   * Only components that declare one can be the item of a slot with semantics.
   */
  labelable?: string;
  /** What the component tells assistive technology about its slots' items, by slot. */
  slots?: Readonly<Record<string, SlotSemantics>>;
}

export interface ComponentContract {
  /** Globally unique id, for example `uiux.button`. */
  id: string;
  /** Identity in design tools when it differs from the id. Set it to the old id when renaming. */
  key?: string;
  /**
   * Display name in code and design tools, for example `button`: the React component and the Figma
   * component set are named after it. Not an identity; the id is.
   */
  name: string;
  version: string;
  description?: string;
  /** Usage guidance for people and agents. */
  guidelines?: readonly string[];
  props: Readonly<Record<string, PropDef>>;
  slots?: Readonly<Record<string, SlotDef>>;
  events?: Readonly<Record<string, EventDef>>;
  state?: Readonly<Record<string, StateDef>>;
  /** Present on contracts whose instances are items of a collection. */
  item?: ItemDescriptor;
  /** Present on components that take over the page while they are shown. */
  modal?: ModalDescriptor;
  semantics: Semantics;
  constraints?: readonly Constraint[];
  /**
   * `false` keeps the component out of specs: `validateSpec` rejects it whatever registry a host
   * passes, and spec schemas, `describeRuntime` and the agent index leave it out (ADR 0036).
   */
  specs?: false;
}

type NoOptions = Record<never, never>;
type Options<T> = { default?: T; description?: string; required?: boolean; key?: string };

// Option objects are part of the return type so that `required: true` stays a literal.
export const prop = {
  enum<
    const V extends string,
    const O extends Options<NoInfer<V>> & {
      valueKeys?: Partial<Record<NoInfer<V>, string>>;
      setBy?: "owner";
    } = NoOptions,
  >(values: readonly V[], options?: O): EnumPropDef<V> & O {
    return { kind: "enum", values, ...options } as EnumPropDef<V> & O;
  },
  boolean<const O extends Options<boolean> & { setBy?: "owner" } = NoOptions>(
    options?: O,
  ): BooleanPropDef & O {
    return { kind: "boolean", ...options } as BooleanPropDef & O;
  },
  text<const O extends Options<string> & { maxLength?: number; nullable?: boolean } = NoOptions>(
    options?: O,
  ): TextPropDef & O {
    return { kind: "text", ...options } as TextPropDef & O;
  },
  number<
    const O extends Options<number> & { min?: number; max?: number; integer?: boolean } = NoOptions,
  >(options?: O): NumberPropDef & O {
    return { kind: "number", ...options } as NumberPropDef & O;
  },
  destination<const O extends Omit<Options<string>, "default"> = NoOptions>(
    options?: O,
  ): DestinationPropDef & O {
    return { kind: "destination", ...options } as DestinationPropDef & O;
  },
  /** A list of strings, for payloads only. */
  list<const O extends { description?: string; required?: boolean } = NoOptions>(
    options?: O,
  ): ListFieldDef & O {
    return { kind: "list", ...options } as ListFieldDef & O;
  },
};

type StateOptions<T> = { description?: string; event?: string; initial?: T };

export const state = {
  boolean<const O extends StateOptions<boolean> = NoOptions>(options?: O): BooleanStateDef & O {
    return { kind: "boolean", ...options } as BooleanStateDef & O;
  },
  text<const O extends StateOptions<string | null> = NoOptions>(options?: O): TextStateDef & O {
    return { kind: "text", ...options } as TextStateDef & O;
  },
  list<const O extends StateOptions<readonly string[]> = NoOptions>(options?: O): ListStateDef & O {
    return { kind: "list", ...options } as ListStateDef & O;
  },
  number<const O extends StateOptions<number> = NoOptions>(options?: O): NumberStateDef & O {
    return { kind: "number", ...options } as NumberStateDef & O;
  },
};

export const slot = {
  icon<const O extends { description?: string; required?: boolean; key?: string } = NoOptions>(
    options?: O,
  ): IconSlotDef & O {
    return { kind: "icon", ...options } as IconSlotDef & O;
  },
  content<
    const O extends {
      accepts: readonly string[] | "any";
      multiple?: boolean;
      description?: string;
      required?: boolean;
      key?: string;
    },
  >(options: O): ContentSlotDef & O {
    return { kind: "content", ...options } as ContentSlotDef & O;
  },
};

export function event<const E extends EventDef = NoOptions>(options?: E): E {
  return { ...options } as E;
}

export function requireOneOf(props: readonly string[], message?: string): RequireOneOfConstraint {
  return message ? { kind: "requireOneOf", props, message } : { kind: "requireOneOf", props };
}

export function requires(prop: string, required: string, message?: string): RequiresConstraint {
  const constraint: RequiresConstraint = { kind: "requires", prop, requires: required };
  return message ? { ...constraint, message } : constraint;
}

export function keyOf(state: string, slot: string, message?: string): KeyOfConstraint {
  return message ? { kind: "keyOf", state, slot, message } : { kind: "keyOf", state, slot };
}

/** Declares a contract. The definition is plain data and is returned unchanged. */
export function defineContract<const C extends ComponentContract>(contract: C): C {
  return contract;
}

type PropValue<P> = P extends { kind: "enum"; values: readonly (infer V)[] }
  ? V
  : P extends { kind: "boolean" }
    ? boolean
    : P extends { kind: "text" | "destination" }
      ? string
      : P extends { kind: "number" }
        ? number
        : never;

/** Content slots hold what the renderer takes: content items in data, nodes in React. */
type SlotValue<S> = S extends { kind: "icon" }
  ? IconRef
  : S extends { kind: "content" }
    ? unknown
    : never;

type Simplify<T> = { [K in keyof T]: T[K] } & {};

type IsRequired<D> = D extends { required: true } ? true : false;

type RequiredKeys<Defs> = {
  [K in keyof Defs]: IsRequired<Defs[K]> extends true ? K : never;
}[keyof Defs];

type OptionalKeys<Defs> = Exclude<keyof Defs, RequiredKeys<Defs>>;

type PropsOf<Defs> = { [K in RequiredKeys<Defs>]: PropValue<Defs[K]> } & {
  [K in OptionalKeys<Defs>]?: PropValue<Defs[K]>;
};

type SlotsOf<Defs> = { [K in RequiredKeys<Defs>]: SlotValue<Defs[K]> } & {
  [K in OptionalKeys<Defs>]?: SlotValue<Defs[K]>;
};

/** The serializable props of a component: its props and slots, typed from the contract. */
export type InferProps<C extends ComponentContract> = Simplify<
  PropsOf<C["props"]> &
    (C["slots"] extends Readonly<Record<string, SlotDef>> ? SlotsOf<C["slots"]> : NoOptions)
>;

/** The names of a contract's events. */
export type EventName<C extends ComponentContract> =
  C["events"] extends Readonly<Record<string, EventDef>> ? keyof C["events"] & string : never;

type FieldValue<F> = F extends { kind: "list" }
  ? readonly string[]
  : F extends { kind: "text"; nullable: true }
    ? string | null
    : PropValue<F>;

type IsOptionalField<F> = F extends { required: false } ? true : false;

/** The value of a payload, typed from its definition. */
export type InferPayload<P extends PayloadDef> = Simplify<
  {
    -readonly [K in keyof P as IsOptionalField<P[K]> extends true ? never : K]: FieldValue<P[K]>;
  } & {
    -readonly [K in keyof P as IsOptionalField<P[K]> extends true ? K : never]?: FieldValue<P[K]>;
  }
>;

/** What an event reports, or `undefined` for an event without a payload. */
export type EventPayload<
  C extends ComponentContract,
  E extends EventName<C>,
> = C["events"] extends {
  [K in E]: { payload: infer P extends PayloadDef };
}
  ? InferPayload<P>
  : undefined;

type StateValue<S> = S extends { kind: "boolean" }
  ? boolean
  : S extends { kind: "text" }
    ? string | null
    : S extends { kind: "list" }
      ? readonly string[]
      : S extends { kind: "number" }
        ? number
        : never;

/** A contract's state values, typed from the contract. */
export type InferState<C extends ComponentContract> =
  C["state"] extends Readonly<Record<string, StateDef>>
    ? { -readonly [K in keyof C["state"]]: StateValue<C["state"][K]> }
    : NoOptions;

/** The names of a contract's controllable states: those with an event. */
export type ControllableStateName<C extends ComponentContract> =
  C["state"] extends Readonly<Record<string, StateDef>>
    ? {
        [K in keyof C["state"]]: C["state"][K] extends { event: string } ? K : never;
      }[keyof C["state"]] &
        string
    : never;
