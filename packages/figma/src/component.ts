import {
  acceptedIds,
  type ChildSizing,
  type ComponentContract,
  type ContentItem,
  componentKey,
  conditionHolds,
  contentHash,
  type DesignContext,
  type DesignDefinition,
  type DesignNode,
  type Sizing as DesignSizing,
  type Dimension,
  dimensionValues,
  type EngineManifest,
  instanceProps,
  isPresent,
  isPropBinding,
  itemProps,
  type ManifestComponent,
  partKey,
  propKey,
  type ResolvedFrame,
  type ResolvedNode,
  resolveDesign,
  stableStringify,
  stateCombinations,
  stateDimensions,
  type TextLayout,
  type TextNode,
  textContentProp,
  type VisibilityCondition,
  valueKey,
  walkDesign,
} from "@uiuxengine/core";
import { propertyKey } from "./diff.ts";
import { fontStyle, italicStyle, styleCopyId } from "./styles.ts";
import type {
  ComponentPropertyPlan,
  ComponentSetPlan,
  FrameProps,
  IconProps,
  InstanceProps,
  NodePlan,
  RingProps,
  SizeLimit,
  Sizing,
  TextProps,
  Value,
  VariantPlan,
  Visibility,
} from "./types.ts";
import { createManifestResolver } from "./variables.ts";

export const SIZE_LIMITS: readonly SizeLimit[] = ["minWidth", "maxWidth", "minHeight", "maxHeight"];

/** A minimum of 0 is no minimum, which Figma takes only as `null`. */
const noMinimum = (limit: SizeLimit, dimension: unknown) =>
  limit.startsWith("min") && dimension === 0;

/** The color a component set is drawn on. */
const BACKDROP = "color.bg.canvas";

const align = { start: "MIN", center: "CENTER", end: "MAX" } as const;
const justify = { ...align, "space-between": "SPACE_BETWEEN" } as const;

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** The BOOLEAN property that shows or hides the parts that depend on a prop being present. */
export function visibilityProperty(prop: string): string {
  return `show${capitalize(prop)}`;
}

/** The VARIANT property for a prop whose presence a rule depends on: `hasLabel`. */
export function presenceProperty(prop: string): string {
  return `has${capitalize(prop)}`;
}

/**
 * Props whose presence changes layout through a rule, such as Button's label and icons (ADR 0040,
 * ADR 0041), in contract order. A BOOLEAN property can only show and hide layers, so each is a
 * VARIANT dimension instead. A text prop is present by default, as a label is; a slot is absent.
 */
function presenceDimensions(
  contract: ComponentContract,
  design: DesignDefinition,
): { prop: string; values: readonly [string, string] }[] {
  const named = new Set(
    design.rules.flatMap((rule) => [...(rule.when.present ?? []), ...(rule.when.absent ?? [])]),
  );
  return [...Object.keys(contract.props), ...Object.keys(contract.slots ?? {})]
    .filter((prop) => named.has(prop))
    .map((prop) => ({
      prop,
      values: contract.props[prop]?.kind === "text" ? ["true", "false"] : ["false", "true"],
    }));
}

/** Props that a part shows when they're present. */
function shownProps(design: DesignDefinition): Set<string> {
  const shown = new Set<string>();
  walkDesign(design.root, (part) => {
    for (const condition of part.visibleWhen ?? []) {
      if ("present" in condition && condition.present) shown.add(condition.prop);
    }
  });
  return shown;
}

/**
 * The presence combination a variant is planned for. When the first prop of a `requireOneOf`
 * constraint is absent, its first alternative that shows a part stands for the constraint and the
 * others are absent: an icon-only Button shows its `icon` (ADR 0041). A prop whose `requires`
 * constraint isn't met is absent, as `iconEnd` is without a label. Every other combination is
 * planned as it is.
 */
function settlePresence(
  contract: ComponentContract,
  dimensions: readonly string[],
  shown: ReadonlySet<string>,
  present: Readonly<Record<string, boolean>>,
): Record<string, boolean> {
  const settled = { ...present };
  for (const constraint of contract.constraints ?? []) {
    if (constraint.kind !== "requireOneOf") continue;
    const [first, ...rest] = constraint.props;
    if (first === undefined || !dimensions.includes(first) || settled[first]) continue;
    const alternatives = rest.filter((prop) => dimensions.includes(prop));
    const stand = alternatives.find((prop) => shown.has(prop)) ?? alternatives[0];
    for (const prop of alternatives) settled[prop] = prop === stand;
  }
  for (const constraint of contract.constraints ?? []) {
    if (constraint.kind !== "requires" || !dimensions.includes(constraint.requires)) continue;
    if (settled[constraint.prop] && !settled[constraint.requires]) settled[constraint.prop] = false;
  }
  return settled;
}

/**
 * Props a variant must have because a `requireOneOf` constraint's absence props are all absent in
 * it: an icon-only Button needs an icon, so it shows its `icon` (ADR 0040). The first
 * alternative that shows a part stands for the constraint.
 */
function impliedProps(
  contract: ComponentContract,
  absent: readonly string[],
  shown: ReadonlySet<string>,
): Set<string> {
  const implied = new Set<string>();
  for (const constraint of contract.constraints ?? []) {
    if (constraint.kind !== "requireOneOf") continue;
    const required = constraint.props.filter((prop) => !absent.includes(prop));
    if (required.length === constraint.props.length) continue;
    const first = required.find((prop) => shown.has(prop));
    if (first) implied.add(first);
  }
  return implied;
}

/**
 * The one variant of a component with no axes and no states. A component set needs a variant
 * property, so this one exists only in Figma, and node ids leave it out.
 */
const SINGLE_VARIANT: Readonly<Record<string, string>> = { state: "default" };

/** Figma variant name: `variant=primary, size=md, state=default`. */
export function variantName(values: Record<string, string>): string {
  return Object.entries(values)
    .map(([key, value]) => `${key}=${value}`)
    .join(", ");
}

/**
 * The variant part of node ids, from keys: `variant=primary,size=md,state=default`. State
 * dimensions are named by the design, so they appear as they are: `pointer=hover,focus=true`. A
 * presence dimension appears only away from its default, `hasLabel=false` or `hasIcon=true`,
 * so variants at the default keep the ids they had before it existed. The caller leaves out the
 * presence values the others imply.
 */
function variantKey(
  contract: ComponentContract,
  values: Record<string, string>,
  states: ReadonlySet<string>,
  presences: ReadonlyMap<string, string> = new Map(),
): string {
  return Object.entries(values)
    .filter(([name, value]) => presences.get(name) !== value)
    .map(([prop, value]) =>
      states.has(prop) || presences.has(prop)
        ? `${prop}=${value}`
        : `${propKey(contract, prop)}=${valueKey(contract, prop, value)}`,
    )
    .join(",");
}

/** The TEXT property a text part sets: its prop, or for derived text, the part itself. */
function textProperty(contract: ComponentContract, node: TextNode): { name: string; key: string } {
  if ("prop" in node.content) {
    return { name: node.content.prop, key: propKey(contract, node.content.prop) };
  }
  return { name: node.id, key: node.key ?? node.id };
}

/** A non-variant property, with its key when that differs from its name. */
function keyed<P extends Exclude<ComponentPropertyPlan, { type: "VARIANT" }>>(
  property: P,
  key: string,
): P {
  return key === property.name ? property : { ...property, key };
}

function combinations(axes: [string, readonly string[]][]): Record<string, string>[] {
  return axes.reduce<Record<string, string>[]>(
    (results, [name, values]) =>
      results.flatMap((result) => values.map((value) => ({ ...result, [name]: value }))),
    [{}],
  );
}

/** Components by contract id, and the sets already planned for them, by Engine id. */
interface Children {
  components: ReadonlyMap<string, ManifestComponent>;
  sets: ReadonlyMap<string, ComponentSetPlan>;
}

interface Context {
  component: ManifestComponent;
  children: Children;
  manifest: EngineManifest;
  resolver: ReturnType<typeof createManifestResolver>;
  design: DesignContext;
  staticProps: Set<string>;
  /** Optional props this variant must have, so their parts show without a BOOLEAN property. */
  implied: ReadonlySet<string>;
  /** Boolean props that show parts. Each is a Figma BOOLEAN property of the same name. */
  toggles: Set<string>;
  /**
   * The focus dimension a BOOLEAN property toggles rings with, and the parts whose ring shows
   * without focus, which stays visible.
   */
  ring: { property: string; always: ReadonlySet<string> } | undefined;
  limitations: Set<string>;
  warnings: Set<string>;
}

function value(dimension: Dimension | undefined, fallback: number, context: Context): Value {
  if (dimension === undefined) return { value: fallback };
  if (typeof dimension === "number") return { value: dimension };
  return { variable: context.resolver.id(dimension.token) };
}

/** The Engine id of the variable a color binds to. */
function color(ref: { token: string } | undefined, context: Context): string | null {
  return ref ? context.resolver.id(ref.token) : null;
}

function sizing(input: DesignSizing | undefined, context: Context): Sizing {
  if (input === undefined || input === "hug") return "hug";
  if (input === "fill") return "fill";
  return { fixed: value(input.fixed, 0, context) };
}

/**
 * Whether every slot that accepts a component and every part that is one makes it fill this axis,
 * and at least one exists: then it's only ever seen filling, whatever its own size.
 */
function filledWherePlaced(id: string, axis: "width" | "height", manifest: EngineManifest) {
  const sizes: (DesignSizing | undefined)[] = [];
  for (const { contract, design } of manifest.components) {
    walkDesign(design.root, (node) => {
      if (node.kind === "slot") {
        const slot = contract.slots?.[node.source.slot];
        // In a slot that takes anything, a designer sets whether an instance fills (ADR 0062).
        if (slot?.kind !== "content" || slot.accepts === "any") return;
        if (acceptedIds(slot).includes(id)) sizes.push(node.items?.[axis]);
      }
      if (node.kind === "instance" && node.component === id) sizes.push(node.layout?.[axis]);
    });
  }
  return sizes.length > 0 && sizes.every((size) => size === "fill");
}

/**
 * A component can't fill a container in Figma, because it has none. A root that fills gets its
 * maximum size (or else its minimum) as a fixed size, and instances can be set to fill. Without
 * either it hugs, which is only worth a warning if it's placed somewhere it doesn't fill, and has
 * more than slots, whose items give it a size.
 */
function rootSizing(
  input: DesignSizing | undefined,
  axis: "width" | "height",
  limits: { min?: Dimension | undefined; max?: Dimension | undefined },
  context: Context,
): Sizing {
  if (input !== "fill") return sizing(input, context);
  const size = limits.max ?? limits.min;
  if (size !== undefined) return { fixed: value(size, 0, context) };
  const { contract, design } = context.component;
  if (design.root.children.every((node) => node.kind === "slot")) return "hug";
  if (filledWherePlaced(contract.id, axis, context.manifest)) return "hug";
  context.warnings.add(
    `The root fills its container's ${axis}. A Figma component can't, so it hugs its content; set a min or max ${axis} to give it a size.`,
  );
  return "hug";
}

function childSet(id: string, children: Children): [ManifestComponent, ComponentSetPlan] {
  const child = children.components.get(id);
  const set = child && children.sets.get(componentKey(child.contract));
  if (!child || !set) {
    throw new Error(`"${id}" must be planned before the components that contain it.`);
  }
  return [child, set];
}

/**
 * The variant of a child's set that shows these props: its axis values and prop states, with the
 * pointer at rest and no focus.
 */
function childVariant(id: string, props: Readonly<Record<string, unknown>>, children: Children) {
  const [{ contract, design }, set] = childSet(id, children);
  const wanted: Record<string, string> = {};
  for (const axis of design.axes) {
    const def = contract.props[axis];
    const chosen = props[axis] ?? (def?.kind === "enum" ? def.default : undefined);
    if (typeof chosen === "string") wanted[axis] = chosen;
  }
  const dimensions = presenceDimensions(contract, design).map(({ prop }) => prop);
  const present = settlePresence(
    contract,
    dimensions,
    shownProps(design),
    Object.fromEntries(dimensions.map((prop) => [prop, isPresent(props[prop])])),
  );
  for (const prop of dimensions) wanted[presenceProperty(prop)] = String(present[prop]);
  for (const [name, dimension] of stateDimensions(design)) {
    if (set.toggles?.includes(name)) continue;
    wanted[name] =
      dimension.kind === "prop"
        ? String(props[dimension.prop] === true)
        : String(dimensionValues(dimension)[0]);
  }
  const variant =
    set.variants.find((candidate) =>
      Object.entries(wanted).every(([name, chosen]) => candidate.values[name] === chosen),
    ) ?? set.variants[0];
  if (!variant) throw new Error(`"${id}" has no variants.`);
  return { contract, set, variant };
}

/** The child's TEXT and BOOLEAN property values for these props, by the child's property keys. */
function childOverrides(
  contract: ComponentContract,
  set: ComponentSetPlan,
  props: Readonly<Record<string, unknown>>,
): Record<string, string | boolean> {
  const names = [...Object.keys(contract.props), ...Object.keys(contract.slots ?? {})];
  const overrides: Record<string, string | boolean> = {};
  for (const property of set.properties) {
    if (property.type === "TEXT") {
      const text = props[property.name];
      overrides[propertyKey(property)] = typeof text === "string" ? text : property.default;
    } else if (property.type === "BOOLEAN") {
      const shows = names.find((name) => visibilityProperty(name) === property.name);
      const shown = shows === undefined ? props[property.name] : isPresent(props[shows]);
      overrides[propertyKey(property)] = typeof shown === "boolean" ? shown : property.default;
    }
  }
  return overrides;
}

function instance(
  name: string,
  visible: Visibility,
  item: ContentItem,
  size: { [K in keyof ChildSizing]?: ChildSizing[K] | undefined },
  context: Context,
): InstanceProps {
  const props = item.props ?? {};
  const { contract, set, variant } = childVariant(item.component, props, context.children);
  return {
    kind: "instance",
    name,
    visible,
    component: variant.root.id,
    overrides: childOverrides(contract, set, props),
    width: sizing(size.width, context),
    height: sizing(size.height, context),
    swap: null,
  };
}

function visibility(
  conditions: readonly VisibilityCondition[] | undefined,
  context: Context,
): Visibility {
  let property: string | undefined;
  for (const condition of conditions ?? []) {
    if (context.staticProps.has(condition.prop)) {
      if (!conditionHolds(condition, context.design)) return false;
      continue;
    }
    if ("present" in condition && condition.present && context.implied.has(condition.prop)) {
      continue;
    }
    const key = propKey(context.component.contract, condition.prop);
    const name =
      "present" in condition
        ? condition.present
          ? visibilityProperty(key)
          : undefined
        : condition.equals === true && context.toggles.has(condition.prop)
          ? key
          : undefined;
    if (name) {
      if (property) {
        context.limitations.add(
          `A part depends on more than one optional prop; Figma shows it with "${property}" only.`,
        );
        continue;
      }
      property = name;
      continue;
    }
    context.limitations.add(
      `A visibility condition on "${condition.prop}" can't be expressed with Figma properties.`,
    );
  }
  return property ? { property } : true;
}

/** Whether a part shows in this variant: an overlay shows only in the variants where it is open. */
function overlayOpen(resolved: ResolvedNode, context: Context): boolean {
  if (resolved.kind !== "frame" || !resolved.overlay) return true;
  const { open } = resolved.overlay;
  const dimension = stateDimensions(context.component.design).find(
    ([, candidate]) => candidate.kind === "state" && candidate.state === open,
  );
  return dimension !== undefined && context.design.states?.[dimension[0]] === true;
}

/** The plans of a frame's children, which can place an overlay against one another by node id. */
function childNodes(
  frame: ResolvedFrame,
  sources: readonly DesignNode[],
  id: string,
  context: Context,
): NodePlan[] {
  const siblings = new Map(sources.map((source) => [source.id, `${id}/${partKey(source)}`]));
  return frame.children.map((child, index) => {
    const source = sources[index];
    if (!source) throw new Error(`Part "${child.id}" has no source node.`);
    return node(child, source, id, context, siblings);
  });
}

function node(
  resolved: ResolvedNode,
  source: DesignNode,
  parentId: string,
  context: Context,
  siblings: ReadonlyMap<string, string>,
): NodePlan {
  const id = `${parentId}/${partKey(source)}`;
  const visible = overlayOpen(resolved, context) && visibility(source.visibleWhen, context);
  const contract = context.component.contract;
  if (resolved.kind === "frame") {
    const props = frameProps(resolved, resolved.id, visible, false, context, siblings);
    const sources = source.kind === "frame" ? source.children : [];
    return {
      id,
      props,
      children: [...childNodes(resolved, sources, id, context), ...ringNode(resolved, id, context)],
    };
  }
  if (resolved.kind === "instance") {
    const props = instanceProps(resolved, context.design.props, { placeholders: true });
    const item = { component: resolved.component, props };
    return {
      id,
      props: instance(resolved.id, visible, item, resolved.layout ?? {}, context),
      children: [],
    };
  }
  if (resolved.kind === "slot") {
    const slot = resolved.source.slot;
    const items = resolved.placeholder ?? [];
    const frame = {
      kind: "frame",
      id: resolved.id,
      layout: resolved.layout,
      style: {},
      children: [],
    };
    // A slot and its property have one name in Figma: renaming either renames the other.
    const props = frameProps(frame as unknown as ResolvedFrame, slot, visible, false, context);
    return {
      id,
      props: { ...props, slot: propKey(contract, slot) },
      // Named after their component, as Figma names an item added or duplicated in the slot.
      children: items.map((item, index) => ({
        id: `${id}/${index}`,
        props: instance(
          childSet(item.component, context.children)[1].name,
          true,
          { ...item, props: itemProps(resolved, item, context.design.props) },
          resolved.items ?? {},
          context,
        ),
        children: [],
      })),
    };
  }
  if (resolved.kind === "text") {
    const characters = {
      property: textProperty(contract, resolved).key,
      default: resolved.placeholder,
    };
    const fill = color(resolved.style.color, context);
    const italic = resolved.style.fontStyle === "italic" ? (true as const) : undefined;
    const layout = {
      ...(resolved.style.decoration === "underline" ? { underline: true as const } : {}),
      ...textLayout(resolved.layout ?? {}, context),
    };
    if (resolved.style.typography) {
      const typography = context.resolver.id(resolved.style.typography.token);
      const textStyle = styleCopyId(typography, { italic, underline: layout.underline });
      const props: TextProps = {
        kind: "text",
        name: resolved.id,
        visible,
        characters,
        textStyle,
        fill,
        ...layout,
      };
      return { id, props, children: [] };
    }
    const family = resolved.style.fontFamily
      ? String(context.resolver.resolve(resolved.style.fontFamily.token))
      : "Inter";
    const weightRef = resolved.style.fontWeight;
    const weight =
      weightRef === undefined
        ? 400
        : typeof weightRef === "number"
          ? weightRef
          : Number(context.resolver.resolve(weightRef.token));
    const props: TextProps = {
      kind: "text",
      name: resolved.id,
      visible,
      characters,
      fontFamily: family,
      fontStyle: italic ? italicStyle(fontStyle(weight)) : fontStyle(weight),
      fontSize: value(resolved.style.fontSize, 14, context),
      lineHeight: value(resolved.style.lineHeight, 20, context),
      fill,
      ...layout,
    };
    return { id, props, children: [] };
  }
  const ref = "icon" in resolved.source ? resolved.source.icon : resolved.placeholder;
  if (!ref) throw new Error(`Icon part "${resolved.id}" needs a placeholder icon for Figma.`);
  const defaults = context.manifest.icons.defaults;
  const props: IconProps = {
    kind: "icon",
    name: resolved.id,
    visible,
    icon: {
      id: ref.id,
      variant: ref.variant ?? defaults.variant,
      weight: ref.weight ?? defaults.weight,
    },
    swap: "slot" in resolved.source ? propKey(contract, resolved.source.slot) : null,
    size: value(resolved.style.size, 24, context),
    color: color(resolved.style.color, context),
  };
  return { id, props, children: [] };
}

/**
 * A text's size and truncation in Figma terms. Figma wraps any text with a set width, so only a text
 * that wraps or truncates gets one (ADR 0014); validation keeps every other text hugging.
 */
function textLayout(
  layout: TextLayout,
  context: Context,
): Pick<TextProps, "width" | "minWidth" | "maxWidth" | "maxLines"> {
  const props: Pick<TextProps, "width" | "minWidth" | "maxWidth" | "maxLines"> = {};
  if (layout.wrap === "words" || layout.truncate === "end") {
    props.width = sizing(layout.width, context);
  }
  if (layout.minWidth !== undefined && !noMinimum("minWidth", layout.minWidth)) {
    props.minWidth = value(layout.minWidth, 0, context);
  }
  if (layout.maxWidth !== undefined) props.maxWidth = value(layout.maxWidth, 0, context);
  if (layout.truncate === "end") props.maxLines = layout.maxLines ?? 1;
  return props;
}

function frameProps(
  frame: ResolvedFrame,
  name: string,
  visible: Visibility,
  root: boolean,
  context: Context,
  siblings: ReadonlyMap<string, string> = new Map(),
): FrameProps {
  const { layout, style } = frame;
  const stroke = style.stroke && style.stroke !== "none" ? style.stroke : undefined;
  const props: FrameProps = {
    kind: "frame",
    name,
    visible,
    direction: layout.direction === "vertical" ? "VERTICAL" : "HORIZONTAL",
    primaryAlign: justify[layout.justify ?? "start"],
    counterAlign: align[layout.align ?? "start"],
    gap: value(layout.gap, 0, context),
    ...(layout.wraps ? { wraps: true as const } : {}),
    paddingLeft: value(layout.padding?.start ?? layout.padding?.x, 0, context),
    paddingRight: value(layout.padding?.end ?? layout.padding?.x, 0, context),
    paddingY: value(layout.padding?.y, 0, context),
    width: root
      ? rootSizing(layout.width, "width", { min: layout.minWidth, max: layout.maxWidth }, context)
      : sizing(layout.width, context),
    height: root
      ? rootSizing(
          layout.height,
          "height",
          { min: layout.minHeight, max: layout.maxHeight },
          context,
        )
      : sizing(layout.height, context),
    fill: color(style.fill, context),
    stroke: stroke
      ? { color: context.resolver.id(stroke.color.token), weight: value(stroke.width, 1, context) }
      : null,
    radius: value(style.radius, 0, context),
  };
  for (const limit of SIZE_LIMITS) {
    const dimension = layout[limit];
    if (dimension !== undefined && !noMinimum(limit, dimension)) {
      props[limit] = value(dimension, 0, context);
    }
  }
  if (style.shadow && style.shadow !== "none") {
    props.shadow = context.resolver.id(style.shadow.token);
  }
  if (frame.overlay) {
    const { anchor, side, offset, matchAnchorWidth } = frame.overlay;
    const anchorId = siblings.get(anchor);
    if (anchorId) {
      props.overlay = {
        anchor: anchorId,
        side: SIDES[side],
        align: align[frame.overlay.align],
        offset: resolvedNumber(offset, context),
        matchWidth: matchAnchorWidth === true,
      };
      if (matchAnchorWidth) props.width = "hug";
      if (frame.overlay.flip) {
        context.limitations.add(
          `Overlay "${name}" flips to the other side when there's no room in a browser. Figma shows it on one side.`,
        );
      }
    } else {
      context.warnings.add(
        `Overlay "${name}" is placed against "${anchor}", which isn't beside it, so Figma keeps it in the flow.`,
      );
    }
  }
  if (frame.scroll) {
    if ("inline" in frame.scroll) props.scroll = "horizontal";
    else {
      props.scroll = "vertical";
      if (frame.scroll.block !== "fill") props.maxHeight = value(frame.scroll.block, 0, context);
    }
  }
  return props;
}

/** Figma has no writing direction, so the sides are those of a page that reads left to right. */
const SIDES = {
  "block-start": "above",
  "block-end": "below",
  "inline-start": "before",
  "inline-end": "after",
} as const;

function resolvedNumber(dimension: Dimension | undefined, context: Context): number {
  return typeof dimension === "object"
    ? Number(context.resolver.resolve(dimension.token))
    : (dimension ?? 0);
}

/** The ring layer of a frame with a focus ring, or nothing. */
function ringNode(frame: ResolvedFrame, frameId: string, context: Context): NodePlan[] {
  const { ring, radius } = frame.style;
  if (!ring || ring === "none") return [];
  const offset = resolvedNumber(ring.offset, context);
  const toggle = context.ring?.always.has(frame.id) ? undefined : context.ring?.property;
  const props: RingProps = {
    kind: "ring",
    name: "focus-ring",
    visible: toggle ? { property: toggle } : true,
    color: context.resolver.id(ring.color.token),
    width: value(ring.width, 0, context),
    offset,
    // A ring inside its frame has a negative offset.
    radius: Math.max(0, resolvedNumber(radius, context) + offset),
  };
  return [{ id: `${frameId}/:ring`, props, children: [] }];
}

/**
 * The focus dimension a BOOLEAN property can toggle: one whose rules set only rings (ADR 0029). A
 * focus dimension that changes anything else stays a variant property, and so does a second one.
 */
function focusToggle(design: DesignDefinition, warnings: Set<string>): string | undefined {
  let toggle: string | undefined;
  for (const [name, dimension] of stateDimensions(design)) {
    if (dimension.kind !== "focus") continue;
    const other = design.rules.find(
      (rule) =>
        rule.when.states?.[name] !== undefined &&
        Object.values(rule.set).some(
          (override) =>
            override.layout !== undefined ||
            override.overlay !== undefined ||
            Object.keys(override.style ?? {}).some((field) => field !== "ring"),
        ),
    );
    if (other) {
      warnings.add(
        `Rule "${other.id}" changes more than focus rings, so "${name}" is a variant property rather than a toggle.`,
      );
    } else if (toggle) {
      warnings.add(
        `Only one focus dimension can toggle rings, so "${name}" is a variant property.`,
      );
    } else {
      toggle = name;
    }
  }
  return toggle;
}

/** The parts with a ring, by part id. */
function ringParts(root: ResolvedFrame): Set<string> {
  const parts = new Set<string>();
  const visit = (node: ResolvedNode) => {
    if (node.kind !== "frame") return;
    if (node.style.ring && node.style.ring !== "none") parts.add(node.id);
    node.children.forEach(visit);
  };
  visit(root);
  return parts;
}

/**
 * Plans the Figma component set for a component: a VARIANT property per axis and state dimension,
 * and a variant for every combination, without the ones suppression rules out. A focus dimension
 * that only shows rings is a BOOLEAN property instead.
 */
export function planComponentSet(
  component: ManifestComponent,
  manifest: EngineManifest,
  sets: ReadonlyMap<string, ComponentSetPlan> = new Map(),
): ComponentSetPlan {
  const { contract, design } = component;
  const children: Children = {
    components: new Map(manifest.components.map((entry) => [entry.contract.id, entry])),
    sets,
  };
  const resolver = createManifestResolver(manifest);
  const limitations = new Set<string>();
  const warnings = new Set<string>();

  const axes: [string, readonly string[]][] = design.axes.map((axis) => {
    const def = contract.props[axis];
    if (def?.kind !== "enum") throw new Error(`Axis "${axis}" must be an enum prop.`);
    return [axis, def.values];
  });
  const dimensions = stateDimensions(design);
  const stateProps = dimensions.flatMap(([, dimension]) =>
    dimension.kind === "prop" ? [dimension.prop] : [],
  );
  const presences = presenceDimensions(contract, design);
  const absences = presences.map(({ prop }) => prop);
  const presenceAxes: [string, readonly string[]][] = presences.map(({ prop, values }) => [
    presenceProperty(prop),
    values,
  ]);
  const presenceDefaults = new Map(presenceAxes.map(([name, values]) => [name, values[0] ?? ""]));
  const staticProps = new Set([...design.axes, ...stateProps, ...absences]);
  const ringToggle = focusToggle(design, warnings);
  const variantDimensions = dimensions.filter(([name]) => name !== ringToggle);

  const properties: ComponentPropertyPlan[] = axes.map(([name, values]) => {
    const def = contract.props[name];
    const fallback = values[0] ?? "";
    const preferred =
      def?.kind === "enum" && typeof def.default === "string" ? def.default : fallback;
    return { name, type: "VARIANT", values: [...values], default: preferred };
  });
  for (const [name, values] of presenceAxes) {
    properties.push({ name, type: "VARIANT", values: [...values], default: values[0] ?? "" });
  }
  for (const [name, dimension] of variantDimensions) {
    const values = dimensionValues(dimension).map(String);
    properties.push({ name, type: "VARIANT", values, default: values[0] ?? "" });
  }
  if (ringToggle) properties.push({ name: ringToggle, type: "BOOLEAN", default: false });
  const single = axes.length === 0 && presenceAxes.length === 0 && variantDimensions.length === 0;
  if (single) {
    const [[name, value]] = Object.entries(SINGLE_VARIANT) as [[string, string]];
    properties.push({ name, type: "VARIANT", values: [value], default: value });
  }

  const presence = new Set<string>();
  const toggles = new Set<string>();
  const withPlaceholders = new Set<string>();
  const represented = new Set<string>([...staticProps]);
  walkDesign(design.root, (part) => {
    for (const condition of part.visibleWhen ?? []) {
      if (staticProps.has(condition.prop)) continue;
      if ("present" in condition) presence.add(condition.prop);
      else if (condition.equals === true && contract.props[condition.prop]?.kind === "boolean") {
        toggles.add(condition.prop);
        represented.add(condition.prop);
      }
    }
    if (part.kind === "text") {
      const { name, key } = textProperty(contract, part);
      const shown = textContentProp(part);
      if (shown) represented.add(shown);
      properties.push(keyed({ name, type: "TEXT", default: part.placeholder }, key));
    }
    if (part.kind === "instance") {
      for (const bound of Object.values(part.props)) {
        if (isPropBinding(bound)) represented.add(bound.prop);
      }
    }
    if (part.kind === "slot") {
      const slot = part.source.slot;
      const def = contract.slots?.[slot];
      represented.add(slot);
      if (part.placeholder?.length) withPlaceholders.add(slot);
      if (def?.kind === "content") {
        properties.push(
          keyed(
            {
              name: slot,
              type: "SLOT",
              description: def.description ?? "",
              preferred: acceptedIds(def).map((id) => childSet(id, children)[1].id),
              min: def.required ? 1 : null,
              max: def.multiple ? null : 1,
              stretch: part.items?.width === "fill",
              onlyPreferred: def.accepts !== "any",
              emptyByDefault: false,
            },
            propKey(contract, slot),
          ),
        );
      }
    }
    if (part.kind === "icon" && "slot" in part.source) {
      if (!part.placeholder) throw new Error(`Slot part "${part.id}" needs a placeholder icon.`);
      const slot = part.source.slot;
      represented.add(slot);
      properties.push(
        keyed(
          { name: slot, type: "INSTANCE_SWAP", default: { icon: part.placeholder.id } },
          propKey(contract, slot),
        ),
      );
    }
  });
  // Parts show by default where previews show them: text, and slots with placeholder content.
  for (const prop of presence) {
    const shown = contract.props[prop]?.kind === "text" || withPlaceholders.has(prop);
    properties.push(
      keyed(
        { name: visibilityProperty(prop), type: "BOOLEAN", default: shown },
        visibilityProperty(propKey(contract, prop)),
      ),
    );
  }
  for (const prop of toggles) {
    const def = contract.props[prop];
    properties.push(
      keyed(
        { name: prop, type: "BOOLEAN", default: def?.kind === "boolean" && def.default === true },
        propKey(contract, prop),
      ),
    );
  }

  for (const name of Object.keys(contract.props)) {
    if (name === contract.semantics.label && !represented.has(name)) {
      limitations.add(
        `"${name}" names the component for assistive technology, which Figma doesn't model.`,
      );
    } else if (name === contract.item?.key && !represented.has(name)) {
      limitations.add(`"${name}" is the item's key in code, which Figma doesn't model.`);
    } else if (contract.props[name]?.kind === "destination") {
      limitations.add(`"${name}" is where the link goes, which Figma doesn't model.`);
    } else if (!represented.has(name)) {
      limitations.add(`"${name}" has no visual part, so it isn't a Figma property.`);
    }
  }
  for (const [name, def] of Object.entries(contract.state ?? {})) {
    if (def.kind === "number") {
      limitations.add(`"${name}" is a number state, which Figma doesn't model.`);
    }
  }
  walkDesign(design.root, (node) => {
    if (node.kind === "slot" && node.indicator) {
      limitations.add(
        `The "${node.indicator.state}" look slides between "${node.id}" in code, which Figma doesn't model. Each item's variant shows it.`,
      );
    }
  });

  /**
   * Each variant's state: a value for every dimension. With a ring toggle, a variant is planned
   * focused wherever focus can show, so it has the ring layers the property shows.
   */
  const all = stateCombinations(design);
  const focusable = new Set(all.map((combination) => stableStringify(combination)));
  const states = all
    .filter((combination) => !ringToggle || combination[ringToggle] === false)
    .map((combination) => {
      const shown = ringToggle ? { ...combination, [ringToggle]: true } : combination;
      return {
        values: Object.fromEntries(
          variantDimensions.map(([name]) => [name, String(combination[name])]),
        ),
        rest: combination,
        dimensions: focusable.has(stableStringify(shown)) ? shown : combination,
      };
    });
  const stateKeys = new Set(variantDimensions.map(([name]) => name));

  const variants: VariantPlan[] = [];
  const shown = shownProps(design);
  const presentOf = (presenceValues: Record<string, string>) =>
    Object.fromEntries(
      absences.map((name) => [name, presenceValues[presenceProperty(name)] === "true"]),
    );
  const settles = (presenceValues: Record<string, string>) =>
    stableStringify(settlePresence(contract, absences, shown, presentOf(presenceValues)));
  const presenceCombinations = combinations(presenceAxes).filter(
    (presenceValues) => settles(presenceValues) === stableStringify(presentOf(presenceValues)),
  );
  /**
   * The presence values node ids keep: those away from the default that the others don't imply.
   * An icon-only Button is `hasLabel=false`, as before its icons were dimensions, so it keeps its
   * nodes and instances of it stay linked.
   */
  const idPresence = (presenceValues: Record<string, string>) => {
    const kept = { ...presenceValues };
    for (const [name, fallback] of presenceDefaults) {
      if (kept[name] === fallback) continue;
      const without = { ...kept, [name]: fallback };
      if (settles(without) === settles(presenceValues)) Object.assign(kept, without);
    }
    return kept;
  };
  for (const axisValues of combinations(axes)) {
    for (const presenceValues of presenceCombinations) {
      const absent = absences.filter((name) => presenceValues[presenceProperty(name)] === "false");
      const implied = impliedProps(contract, absent, presence);
      for (const { values: stateValues, rest, dimensions: forced } of states) {
        const values = { ...axisValues, ...presenceValues, ...stateValues };
        const props: Record<string, unknown> = { ...axisValues };
        for (const [name, dimension] of dimensions) {
          if (dimension.kind === "prop") props[dimension.prop] = forced[name] === true;
        }
        const designContext: DesignContext = {
          props,
          states: forced,
          present: (name) =>
            absences.includes(name)
              ? presenceValues[presenceProperty(name)] === "true"
              : presence.has(name),
        };
        const context: Context = {
          component,
          children,
          manifest,
          resolver,
          design: designContext,
          staticProps,
          implied,
          toggles,
          ring: ringToggle
            ? {
                property: ringToggle,
                always: ringParts(resolveDesign(design, { ...designContext, states: rest })),
              }
            : undefined,
          limitations,
          warnings,
        };
        const resolved = resolveDesign(design, designContext);
        const key = variantKey(
          contract,
          { ...axisValues, ...idPresence(presenceValues), ...stateValues },
          stateKeys,
          presenceDefaults,
        );
        const rootId = `${componentKey(contract)}/${key}`;
        const named = single ? SINGLE_VARIANT : values;
        const root: NodePlan = {
          id: rootId,
          props: frameProps(resolved, variantName(named), true, true, context),
          children: [
            ...childNodes(resolved, design.root.children, rootId, context),
            ...ringNode(resolved, rootId, context),
          ],
        };
        variants.push({ name: variantName(named), values: named, root });
      }
    }
  }
  const plan = {
    id: componentKey(contract),
    name: capitalize(contract.name),
    description: contract.description ?? "",
    ...(resolver.has(BACKDROP) ? { fill: resolver.id(BACKDROP) } : {}),
    properties,
    columns: [...stateKeys],
    ...(ringToggle ? { toggles: [ringToggle] } : {}),
    variants,
    limitations: [...limitations],
    warnings: [...warnings],
  };
  return { ...plan, hash: contentHash(stableStringify(plan)) };
}
