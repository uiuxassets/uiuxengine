import { dataAttribute } from "@uiuxengine/tokens";
import type {
  DesignDefinition,
  DesignNode,
  FrameNode,
  FrameStyle,
  IconNode,
  IconStyle,
  InstanceNode,
  Layout,
  PartOverride,
  Rule,
  SlotNode,
  StateValues,
  TextLayout,
  TextNode,
  TextStyle,
  TokenRef,
  VisibilityCondition,
} from "./design.ts";
import { kebab } from "./kebab.ts";
import { effectiveStates, stateAttributes } from "./states.ts";
import { isPresent } from "./validate.ts";

export { kebab };

/** What a design is resolved for: prop values, the active states and which props are present. */
export interface DesignContext {
  props: Readonly<Record<string, unknown>>;
  /**
   * Forced values of pointer, focus and state dimensions. Prop dimensions follow the props, state
   * dimensions the component's state, and unnamed ones are at rest.
   */
  states?: StateValues;
  /** The component's state, which state dimensions follow when they aren't forced. */
  state?: Readonly<Record<string, unknown>>;
  /** Defaults to `isPresent(props[name])`. */
  present?: (name: string) => boolean;
}

export type ResolvedFrame = Omit<FrameNode, "children" | "style"> & {
  style: FrameStyle;
  children: ResolvedNode[];
};
export type ResolvedText = TextNode;
export type ResolvedIcon = IconNode;
/** An owned instance: its sizing after the parent's rules. The child styles itself. */
export type ResolvedInstance = InstanceNode;
export type ResolvedSlot = SlotNode;
export type ResolvedNode =
  | ResolvedFrame
  | ResolvedText
  | ResolvedIcon
  | ResolvedInstance
  | ResolvedSlot;

function presence(context: DesignContext) {
  return context.present ?? ((name: string) => isPresent(context.props[name]));
}

/** Whether a rule applies, given the effective value of every state dimension. */
export function ruleMatches(rule: Rule, context: DesignContext, states: StateValues = {}): boolean {
  const { when } = rule;
  for (const [name, value] of Object.entries(when.props ?? {})) {
    if (context.props[name] !== value) return false;
  }
  for (const [name, value] of Object.entries(when.states ?? {})) {
    if (states[name] !== value) return false;
  }
  const present = presence(context);
  return (
    (when.present ?? []).every((name) => present(name)) &&
    (when.absent ?? []).every((name) => !present(name))
  );
}

export function conditionHolds(condition: VisibilityCondition, context: DesignContext): boolean {
  if ("present" in condition) return presence(context)(condition.prop) === condition.present;
  return (context.props[condition.prop] ?? false) === condition.equals;
}

/** Whether a node renders for the given context. */
export function isNodeVisible(node: DesignNode, context: DesignContext): boolean {
  return (node.visibleWhen ?? []).every((condition) => conditionHolds(condition, context));
}

export function isPartVisible(design: DesignDefinition, partId: string, context: DesignContext) {
  let visible = false;
  const visit = (node: DesignNode): boolean => {
    if (!isNodeVisible(node, context)) return false;
    if (node.id === partId) {
      visible = true;
      return true;
    }
    return node.kind === "frame" && node.children.some(visit);
  };
  visit(design.root);
  return visible;
}

function mergeLayout(base: Layout, override: Partial<Layout> | undefined): Layout {
  if (!override) return base;
  const merged = { ...base, ...override };
  if (base.padding || override.padding) {
    // Like the CSS padding-inline shorthand, an override's x resets both sides.
    const { start, end, ...rest } = base.padding ?? {};
    const kept = override.padding?.x === undefined ? base.padding : rest;
    merged.padding = { ...kept, ...override.padding };
  }
  return merged;
}

/**
 * Applies the matching rules to every node, in order, so later rules win. Gives text and icons the
 * nearest foreground color when they don't set one. Visibility conditions are kept, not evaluated.
 * This is the reference every platform's output is checked against.
 */
export function resolveDesign(design: DesignDefinition, input: DesignContext): ResolvedFrame {
  const context = input;
  const states = effectiveStates(design, context.props, context.states, context.state);
  const overrides = new Map<string, PartOverride[]>();
  for (const rule of design.rules) {
    if (!ruleMatches(rule, context, states)) continue;
    for (const [part, override] of Object.entries(rule.set)) {
      overrides.set(part, [...(overrides.get(part) ?? []), override]);
    }
  }

  const resolve = (node: DesignNode, foreground: TokenRef | undefined): ResolvedNode => {
    const applied = overrides.get(node.id) ?? [];
    if (node.kind === "frame") {
      let layout = node.layout;
      let style: FrameStyle = { ...node.style };
      let overlay = node.overlay;
      for (const override of applied) {
        layout = mergeLayout(layout, override.layout);
        if (overlay && override.overlay) overlay = { ...overlay, ...override.overlay };
        style = { ...style, ...(override.style as FrameStyle | undefined) };
      }
      const inherited = style.foreground ?? foreground;
      const resolved: ResolvedFrame = {
        ...node,
        layout,
        style,
        ...(overlay ? { overlay } : {}),
        children: node.children.map((child) => resolve(child, inherited)),
      };
      return resolved;
    }
    if (node.kind === "slot") {
      let layout = node.layout;
      for (const override of applied) layout = mergeLayout(layout, override.layout);
      return { ...node, layout };
    }
    if (node.kind === "instance") {
      let layout = { ...node.layout };
      for (const override of applied) {
        const { width, height } = override.layout ?? {};
        layout = { ...layout, ...(width ? { width } : {}), ...(height ? { height } : {}) };
      }
      return { ...node, ...(Object.keys(layout).length > 0 ? { layout } : {}) };
    }
    if (node.kind === "text") {
      let layout: TextLayout | undefined = node.layout;
      let style: TextStyle = { ...node.style };
      for (const override of applied) {
        if (override.layout) layout = { ...layout, ...pickTextLayout(override.layout) };
        style = { ...style, ...(override.style as TextStyle | undefined) };
      }
      if (!style.color && foreground) style.color = foreground;
      return { ...node, ...(layout ? { layout } : {}), style };
    }
    let style: IconStyle = { ...node.style };
    for (const override of applied) style = { ...style, ...override.style };
    if (!style.color && foreground) style.color = foreground;
    return { ...node, style };
  };

  return resolve(design.root, undefined) as ResolvedFrame;
}

/** Every field of a text layout. */
export const TEXT_LAYOUT_KEYS = [
  "wrap",
  "truncate",
  "maxLines",
  "width",
  "minWidth",
  "maxWidth",
] as const satisfies readonly (keyof TextLayout)[];

/** The text layout fields of a layout override. */
export function pickTextLayout(layout: Partial<Layout> & TextLayout): TextLayout {
  const picked: Record<string, unknown> = {};
  for (const key of TEXT_LAYOUT_KEYS) {
    if (layout[key] !== undefined) picked[key] = layout[key];
  }
  return picked as TextLayout;
}

/** Props whose presence a design's rules depend on, for example `label` for icon-only buttons. */
export function presenceProps(design: DesignDefinition): string[] {
  return [
    ...new Set(
      design.rules.flatMap((rule) => [...(rule.when.present ?? []), ...(rule.when.absent ?? [])]),
    ),
  ];
}

/**
 * The DOM attributes a renderer sets on the root element so the generated CSS applies:
 * axis values, active prop states, presence flags and the component's own state dimensions.
 */
export function dataAttributes(
  design: DesignDefinition,
  props: Readonly<Record<string, unknown>>,
  state: Readonly<Record<string, unknown>> = {},
): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const axis of design.axes) {
    const value = props[axis];
    if (typeof value === "string") attributes[dataAttribute(kebab(axis))] = value;
  }
  for (const state of Object.values(design.states)) {
    if (state.kind === "prop" && props[state.prop] === true) {
      attributes[dataAttribute(kebab(state.prop))] = "";
    }
  }
  for (const name of presenceProps(design)) {
    if (isPresent(props[name])) attributes[dataAttribute(`has-${kebab(name)}`)] = "";
  }
  return { ...attributes, ...stateAttributes(design, state) };
}

/**
 * Every data attribute a component can emit, unprefixed, with where it comes from: the parts,
 * the indicator a renderer sets, the modes a page sets around it, axes, prop and state
 * dimensions, held preview states and presence flags (ADR 0053).
 */
export function emittedAttributes(design: DesignDefinition): [name: string, source: string][] {
  const attributes: [string, string][] = [
    ["part", "the parts"],
    ["indicator", "the slot indicator"],
    ["theme", "the theme, which is reserved"],
    ["color-mode", "the color mode"],
    ["density", "the density mode"],
  ];
  for (const axis of design.axes) attributes.push([kebab(axis), `the axis "${axis}"`]);
  for (const [name, dimension] of Object.entries(design.states)) {
    attributes.push(
      dimension.kind === "prop"
        ? [kebab(dimension.prop), `the prop dimension "${name}"`]
        : [kebab(name), `the state dimension "${name}"`],
    );
  }
  for (const state of Object.keys(design.previewState ?? {})) {
    if (!(state in design.states)) {
      attributes.push([kebab(state), `the preview state "${state}"`]);
    }
  }
  for (const name of presenceProps(design)) {
    attributes.push([`has-${kebab(name)}`, `the presence of "${name}"`]);
  }
  return attributes;
}

/**
 * The prop a text part shows: its content prop, or for derived text, the prop it shows while
 * nothing is selected.
 */
export function textContentProp(node: TextNode): string | undefined {
  return "prop" in node.content ? node.content.prop : node.content.selectedText.empty;
}
