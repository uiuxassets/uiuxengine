import {
  type ChildSizing,
  type ComponentContract,
  type ContentItem,
  componentKey,
  conditionHolds,
  contentHash,
  type DesignContext,
  type DesignNode,
  type Sizing as DesignSizing,
  type Dimension,
  dimensionValues,
  type EngineManifest,
  instanceProps,
  isPresent,
  isPropBinding,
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
  type VisibilityCondition,
  valueKey,
  walkDesign,
} from "@uiuxengine/core";
import { propertyKey } from "./diff.ts";
import { fontStyle } from "./styles.ts";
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

/** Above this many variants a component set gets slow to work with in Figma. */
export const VARIANT_WARNING = 64;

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
 * dimensions are named by the design, so they appear as they are: `pointer=hover,focus=true`.
 */
function variantKey(
  contract: ComponentContract,
  values: Record<string, string>,
  states: ReadonlySet<string>,
): string {
  return Object.entries(values)
    .map(([prop, value]) =>
      states.has(prop)
        ? `${prop}=${value}`
        : `${propKey(contract, prop)}=${valueKey(contract, prop, value)}`,
    )
    .join(",");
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
  /** Boolean props that show parts. Each is a Figma BOOLEAN property of the same name. */
  toggles: Set<string>;
  unsupported: Set<string>;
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
 * A component can't fill a container in Figma, because it has none. A root that fills gets its
 * maximum size (or else its minimum) as a fixed size, and instances can be set to fill.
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
  context.unsupported.add(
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
  for (const [name, dimension] of stateDimensions(design)) {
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
  swap: string | null,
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
    swap,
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
        context.unsupported.add(
          `A part depends on more than one optional prop; Figma shows it with "${property}" only.`,
        );
        continue;
      }
      property = name;
      continue;
    }
    context.unsupported.add(
      `A visibility condition on "${condition.prop}" can't be expressed with Figma properties.`,
    );
  }
  return property ? { property } : true;
}

function node(
  resolved: ResolvedNode,
  source: DesignNode,
  parentId: string,
  context: Context,
): NodePlan {
  const id = `${parentId}/${partKey(source)}`;
  const visible = visibility(source.visibleWhen, context);
  const contract = context.component.contract;
  if (resolved.kind === "frame") {
    const props: FrameProps = frameProps(resolved, resolved.id, visible, false, context);
    const sources = source.kind === "frame" ? source.children : [];
    return {
      id,
      props,
      children: [
        ...resolved.children.map((child, index) => {
          const childSource = sources[index];
          if (!childSource) throw new Error(`Part "${child.id}" has no source node.`);
          return node(child, childSource, id, context);
        }),
        ...ringNode(resolved, id, context),
      ],
    };
  }
  if (resolved.kind === "instance") {
    const props = instanceProps(resolved, context.design.props, { placeholders: true });
    const item = { component: resolved.component, props };
    return {
      id,
      props: instance(resolved.id, visible, item, resolved.layout ?? {}, null, context),
      children: [],
    };
  }
  if (resolved.kind === "slot") {
    const slot = resolved.source.slot;
    const items = resolved.placeholder ?? [];
    const def = contract.slots?.[slot];
    if (def?.kind === "content" && !def.multiple) {
      const [item] = items;
      if (!item) throw new Error(`Slot part "${resolved.id}" needs a placeholder for Figma.`);
      const size = resolved.items ?? {
        width: resolved.layout.width,
        height: resolved.layout.height,
      };
      return {
        id,
        props: instance(resolved.id, visible, item, size, propKey(contract, slot), context),
        children: [],
      };
    }
    const frame = {
      kind: "frame",
      id: resolved.id,
      layout: resolved.layout,
      style: {},
      children: [],
    };
    return {
      id,
      props: frameProps(frame as unknown as ResolvedFrame, resolved.id, visible, false, context),
      children: items.map((item, index) => ({
        id: `${id}/${index}`,
        props: instance(
          `${resolved.id}-${index + 1}`,
          true,
          item,
          resolved.items ?? {},
          null,
          context,
        ),
        children: [],
      })),
    };
  }
  if (resolved.kind === "text") {
    const characters = {
      property: propKey(contract, resolved.content.prop),
      default: resolved.placeholder,
    };
    const fill = color(resolved.style.color, context);
    const layout = textLayout(resolved.layout ?? {}, context);
    if (resolved.style.typography) {
      const textStyle = context.resolver.id(resolved.style.typography.token);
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
      fontStyle: fontStyle(weight),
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
      style: ref.style ?? defaults.style,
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
  if (layout.minWidth !== undefined) props.minWidth = value(layout.minWidth, 0, context);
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
    paddingX: value(layout.padding?.x, 0, context),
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
    if (dimension !== undefined) props[limit] = value(dimension, 0, context);
  }
  if (style.shadow && style.shadow !== "none") {
    props.shadow = context.resolver.id(style.shadow.token);
  }
  return props;
}

/** The ring layer of a frame with a focus ring, or nothing. */
function ringNode(frame: ResolvedFrame, frameId: string, context: Context): NodePlan[] {
  const { ring, radius } = frame.style;
  if (!ring || ring === "none") return [];
  const number = (dimension: Dimension | undefined) =>
    typeof dimension === "object"
      ? Number(context.resolver.resolve(dimension.token))
      : (dimension ?? 0);
  const offset = number(ring.offset);
  const props: RingProps = {
    kind: "ring",
    name: "focus-ring",
    visible: true,
    color: context.resolver.id(ring.color.token),
    width: value(ring.width, 0, context),
    offset,
    radius: number(radius) + offset,
  };
  return [{ id: `${frameId}/:ring`, props, children: [] }];
}

/**
 * Plans the Figma component set for a component: a VARIANT property per axis and state dimension,
 * and a variant for every combination, without the ones suppression rules out.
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
  const unsupported = new Set<string>();

  const axes: [string, readonly string[]][] = design.axes.map((axis) => {
    const def = contract.props[axis];
    if (def?.kind !== "enum") throw new Error(`Axis "${axis}" must be an enum prop.`);
    return [axis, def.values];
  });
  const dimensions = stateDimensions(design);
  const stateProps = dimensions.flatMap(([, dimension]) =>
    dimension.kind === "prop" ? [dimension.prop] : [],
  );
  const staticProps = new Set([...design.axes, ...stateProps]);

  const properties: ComponentPropertyPlan[] = axes.map(([name, values]) => {
    const def = contract.props[name];
    const fallback = values[0] ?? "";
    const preferred =
      def?.kind === "enum" && typeof def.default === "string" ? def.default : fallback;
    return { name, type: "VARIANT", values: [...values], default: preferred };
  });
  for (const [name, dimension] of dimensions) {
    const values = dimensionValues(dimension).map(String);
    properties.push({ name, type: "VARIANT", values, default: values[0] ?? "" });
  }
  const single = axes.length === 0 && dimensions.length === 0;
  if (single) {
    const [[name, value]] = Object.entries(SINGLE_VARIANT) as [[string, string]];
    properties.push({ name, type: "VARIANT", values: [value], default: value });
  }

  const presence = new Set<string>();
  const toggles = new Set<string>();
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
      const prop = part.content.prop;
      represented.add(prop);
      properties.push(
        keyed({ name: prop, type: "TEXT", default: part.placeholder }, propKey(contract, prop)),
      );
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
      const [item] = part.placeholder ?? [];
      if (def?.kind === "content" && !def.multiple && item) {
        const { variant } = childVariant(item.component, item.props ?? {}, children);
        properties.push(
          keyed(
            {
              name: slot,
              type: "INSTANCE_SWAP",
              default: { component: variant.root.id },
              preferred: def.accepts.map((id) => childSet(id, children)[1].id),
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
  for (const prop of presence) {
    const isText = contract.props[prop]?.kind === "text";
    properties.push(
      keyed(
        { name: visibilityProperty(prop), type: "BOOLEAN", default: isText },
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
      unsupported.add(
        `"${name}" names the component for assistive technology, which Figma doesn't model.`,
      );
    } else if (!represented.has(name)) {
      unsupported.add(`"${name}" has no visual part, so it isn't a Figma property.`);
    }
  }
  for (const rule of design.rules) {
    if (rule.when.absent?.length) {
      unsupported.add(
        `Rule "${rule.id}" applies when ${rule.when.absent.map((p) => `"${p}"`).join(", ")} is absent. Figma can't change layout from a boolean property, so it isn't applied.`,
      );
    }
  }

  /** Each variant's state: a value for every dimension. */
  const states = stateCombinations(design).map((combination) => ({
    values: Object.fromEntries(
      Object.entries(combination).map(([name, value]) => [name, String(value)]),
    ),
    dimensions: combination,
  }));
  const stateKeys = new Set(dimensions.map(([name]) => name));

  const variants: VariantPlan[] = [];
  for (const axisValues of combinations(axes)) {
    for (const { values: stateValues, dimensions: forced } of states) {
      const values = { ...axisValues, ...stateValues };
      const props: Record<string, unknown> = { ...axisValues };
      for (const [name, dimension] of dimensions) {
        if (dimension.kind === "prop") props[dimension.prop] = forced[name] === true;
      }
      const designContext: DesignContext = {
        props,
        states: forced,
        present: (name) => presence.has(name),
      };
      const context: Context = {
        component,
        children,
        manifest,
        resolver,
        design: designContext,
        staticProps,
        toggles,
        unsupported,
      };
      const resolved = resolveDesign(design, designContext);
      const rootId = `${componentKey(contract)}/${variantKey(contract, values, stateKeys)}`;
      const named = single ? SINGLE_VARIANT : values;
      const root: NodePlan = {
        id: rootId,
        props: frameProps(resolved, variantName(named), true, true, context),
        children: [
          ...resolved.children.map((child, index) => {
            const source = design.root.children[index];
            if (!source) throw new Error(`Part "${child.id}" has no source node.`);
            return node(child, source, rootId, context);
          }),
          ...ringNode(resolved, rootId, context),
        ],
      };
      variants.push({ name: variantName(named), values: named, root });
    }
  }
  if (variants.length > VARIANT_WARNING) {
    unsupported.add(
      `${variants.length} variants, more than the ${VARIANT_WARNING} a component set stays quick with in Figma.`,
    );
  }

  const plan = {
    id: componentKey(contract),
    name: capitalize(contract.name),
    description: contract.description ?? "",
    ...(resolver.has(BACKDROP) ? { fill: resolver.id(BACKDROP) } : {}),
    properties,
    columns: [...stateKeys],
    variants,
    unsupported: [...unsupported],
  };
  return { ...plan, hash: contentHash(stableStringify(plan)) };
}
