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
}

export interface BooleanPropDef extends PropBase {
  kind: "boolean";
  default?: boolean;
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

export type PropDef = EnumPropDef | BooleanPropDef | TextPropDef | NumberPropDef;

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
  /** Contract ids of the components the slot takes. */
  accepts: readonly string[];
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

export type PayloadFieldDef = PropDef | ListFieldDef;

/**
 * The data an event reports or an action takes, in the prop vocabulary. Unlike props, a field is
 * required unless it sets `required: false`.
 */
export type PayloadDef = Readonly<Record<string, PayloadFieldDef>>;

export interface EventDef {
  description?: string;
  payload?: PayloadDef;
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
  /** Defaults to `null`. */
  initial?: string | null;
}

export interface ListStateDef extends StateBase {
  kind: "list";
  /** Defaults to `[]`. */
  initial?: readonly string[];
}

/** A value that changes while the component is used (ADR 0024). */
export type StateDef = BooleanStateDef | TextStateDef | ListStateDef;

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

/** A state's value, or each of its values, is the key of an item in a content slot, or empty. */
export interface KeyOfConstraint {
  kind: "keyOf";
  state: string;
  slot: string;
  message?: string;
}

export type Constraint = RequireOneOfConstraint | KeyOfConstraint;

export type AriaState =
  | "aria-disabled"
  | "aria-selected"
  | "aria-checked"
  | "aria-pressed"
  | "aria-expanded"
  | "aria-busy"
  | "aria-invalid"
  | "aria-required";

/** What assistive technology is told about an element. */
interface ElementSemantics {
  /** The ARIA role the element exposes. */
  role: string;
  /** The native HTML element renderers should use, when there is one. */
  nativeElement?: string;
  /**
   * What assistive technology is told about boolean props and states:
   * `{ disabled: "aria-disabled" }`.
   */
  states?: Readonly<Record<string, AriaState>>;
  /** A text prop that names the element (`aria-label`), when no visible text does. */
  label?: string;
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
}

/** An element inside the component, by the name of its design part (ADR 0026). */
export interface PartSemantics extends ElementSemantics {
  /** A semantic part this one opens or controls (`aria-controls`). */
  controls?: string;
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
  /** Globally unique id, for example `engine.button`. */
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
    } = NoOptions,
  >(values: readonly V[], options?: O): EnumPropDef<V> & O {
    return { kind: "enum", values, ...options } as EnumPropDef<V> & O;
  },
  boolean<const O extends Options<boolean> = NoOptions>(options?: O): BooleanPropDef & O {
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
};

export const slot = {
  icon<const O extends { description?: string; required?: boolean; key?: string } = NoOptions>(
    options?: O,
  ): IconSlotDef & O {
    return { kind: "icon", ...options } as IconSlotDef & O;
  },
  content<
    const O extends {
      accepts: readonly string[];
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
    : P extends { kind: "text" }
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
