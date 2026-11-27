import type { IconRef } from "./icon.ts";

interface PropBase {
  description?: string;
  required?: boolean;
}

export interface EnumPropDef<V extends string = string> extends PropBase {
  kind: "enum";
  values: readonly V[];
  default?: V;
}

export interface BooleanPropDef extends PropBase {
  kind: "boolean";
  default?: boolean;
}

export interface TextPropDef extends PropBase {
  kind: "text";
  default?: string;
  maxLength?: number;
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
}

export type SlotDef = IconSlotDef;

export interface EventDef {
  description?: string;
}

/** At least one of the listed props or slots must be present (not empty). */
export interface RequireOneOfConstraint {
  kind: "requireOneOf";
  props: readonly string[];
  message?: string;
}

export type Constraint = RequireOneOfConstraint;

export interface Semantics {
  /** The ARIA role the rendered component exposes. */
  role: string;
  /** The native HTML element renderers should use, when there is one. */
  nativeElement?: string;
}

export interface ComponentContract {
  /** Stable, globally unique id, for example `engine.button`. */
  id: string;
  /** Short name used in specs and CSS classes, for example `button`. */
  name: string;
  version: string;
  description?: string;
  /** Usage guidance for people and agents. */
  guidelines?: readonly string[];
  props: Readonly<Record<string, PropDef>>;
  slots?: Readonly<Record<string, SlotDef>>;
  events?: Readonly<Record<string, EventDef>>;
  semantics: Semantics;
  constraints?: readonly Constraint[];
}

type NoOptions = Record<never, never>;
type Options<T> = { default?: T; description?: string; required?: boolean };

// Option objects are part of the return type so that `required: true` stays a literal.
export const prop = {
  enum<const V extends string, const O extends Options<NoInfer<V>> = NoOptions>(
    values: readonly V[],
    options?: O,
  ): EnumPropDef<V> & O {
    return { kind: "enum", values, ...options } as EnumPropDef<V> & O;
  },
  boolean<const O extends Options<boolean> = NoOptions>(options?: O): BooleanPropDef & O {
    return { kind: "boolean", ...options } as BooleanPropDef & O;
  },
  text<const O extends Options<string> & { maxLength?: number } = NoOptions>(
    options?: O,
  ): TextPropDef & O {
    return { kind: "text", ...options } as TextPropDef & O;
  },
  number<
    const O extends Options<number> & { min?: number; max?: number; integer?: boolean } = NoOptions,
  >(options?: O): NumberPropDef & O {
    return { kind: "number", ...options } as NumberPropDef & O;
  },
};

export const slot = {
  icon<const O extends { description?: string; required?: boolean } = NoOptions>(
    options?: O,
  ): IconSlotDef & O {
    return { kind: "icon", ...options } as IconSlotDef & O;
  },
};

export function event(options: EventDef = {}): EventDef {
  return { ...options };
}

export function requireOneOf(props: readonly string[], message?: string): RequireOneOfConstraint {
  return message ? { kind: "requireOneOf", props, message } : { kind: "requireOneOf", props };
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

type SlotValue<S> = S extends { kind: "icon" } ? IconRef : never;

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
