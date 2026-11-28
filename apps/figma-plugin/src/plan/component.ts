import {
  conditionHolds,
  contentHash,
  type DesignContext,
  type DesignNode,
  type Sizing as DesignSizing,
  type Dimension,
  type EngineManifest,
  type ManifestComponent,
  type ResolvedFrame,
  type ResolvedNode,
  resolveDesign,
  stableStringify,
  type VisibilityCondition,
  walkDesign,
} from "@uiuxengine/core";
import type {
  ComponentPropertyPlan,
  ComponentSetPlan,
  FrameProps,
  IconProps,
  NodePlan,
  SizeLimit,
  Sizing,
  TextProps,
  Value,
  VariantPlan,
  Visibility,
} from "./types.ts";
import { createManifestResolver } from "./variables.ts";

const fontStyles: Record<number, string> = {
  100: "Thin",
  200: "Extra Light",
  300: "Light",
  400: "Regular",
  500: "Medium",
  600: "Semi Bold",
  700: "Bold",
  800: "Extra Bold",
  900: "Black",
};

export const SIZE_LIMITS: readonly SizeLimit[] = ["minWidth", "maxWidth", "minHeight", "maxHeight"];

const align = { start: "MIN", center: "CENTER", end: "MAX" } as const;
const justify = { ...align, "space-between": "SPACE_BETWEEN" } as const;

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** The BOOLEAN property that shows or hides the parts that depend on a prop being present. */
export function visibilityProperty(prop: string): string {
  return `show${capitalize(prop)}`;
}

/** Figma variant name: `variant=primary, size=md, state=default`. */
export function variantName(values: Record<string, string>): string {
  return Object.entries(values)
    .map(([key, value]) => `${key}=${value}`)
    .join(", ");
}

function variantKey(values: Record<string, string>): string {
  return Object.entries(values)
    .map(([key, value]) => `${key}=${value}`)
    .join(",");
}

function combinations(axes: [string, readonly string[]][]): Record<string, string>[] {
  return axes.reduce<Record<string, string>[]>(
    (results, [name, values]) =>
      results.flatMap((result) => values.map((value) => ({ ...result, [name]: value }))),
    [{}],
  );
}

interface Context {
  component: ManifestComponent;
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
  if (!context.resolver.has(dimension.token))
    throw new Error(`Unknown token "${dimension.token}".`);
  return { variable: dimension.token };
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
    const name =
      "present" in condition
        ? condition.present
          ? visibilityProperty(condition.prop)
          : undefined
        : condition.equals === true && context.toggles.has(condition.prop)
          ? condition.prop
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
  const id = `${parentId}/${resolved.id}`;
  const visible = visibility(source.visibleWhen, context);
  if (resolved.kind === "frame") {
    const props: FrameProps = frameProps(resolved, resolved.id, visible, false, context);
    const sources = source.kind === "frame" ? source.children : [];
    return {
      id,
      props,
      children: resolved.children.map((child, index) => {
        const childSource = sources[index];
        if (!childSource) throw new Error(`Part "${child.id}" has no source node.`);
        return node(child, childSource, id, context);
      }),
    };
  }
  if (resolved.kind === "text") {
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
      characters: { property: resolved.content.prop, default: resolved.placeholder },
      fontFamily: family,
      fontStyle: fontStyles[weight] ?? "Regular",
      fontSize: value(resolved.style.fontSize, 14, context),
      lineHeight: value(resolved.style.lineHeight, 20, context),
      fill: resolved.style.color?.token ?? null,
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
    swap: "slot" in resolved.source ? resolved.source.slot : null,
    size: value(resolved.style.size, 24, context),
    color: resolved.style.color?.token ?? null,
  };
  return { id, props, children: [] };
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
    fill: style.fill?.token ?? null,
    stroke: stroke ? { color: stroke.color.token, weight: value(stroke.width, 1, context) } : null,
    radius: value(style.radius, 0, context),
  };
  for (const limit of SIZE_LIMITS) {
    const dimension = layout[limit];
    if (dimension !== undefined) props[limit] = value(dimension, 0, context);
  }
  return props;
}

/** Plans the Figma component set for a component: one variant per axis value and state. */
export function planComponentSet(
  component: ManifestComponent,
  manifest: EngineManifest,
): ComponentSetPlan {
  const { contract, design } = component;
  const resolver = createManifestResolver(manifest);
  const unsupported = new Set<string>();

  const axes: [string, readonly string[]][] = design.axes.map((axis) => {
    const def = contract.props[axis];
    if (def?.kind !== "enum") throw new Error(`Axis "${axis}" must be an enum prop.`);
    return [axis, def.values];
  });
  const stateNames = Object.keys(design.states);
  const stateProps = new Map<string, string>();
  for (const [name, state] of Object.entries(design.states)) {
    if (state.kind === "prop") stateProps.set(state.prop, name);
  }
  const staticProps = new Set([...design.axes, ...stateProps.keys()]);

  const properties: ComponentPropertyPlan[] = axes.map(([name, values]) => {
    const def = contract.props[name];
    const fallback = values[0] ?? "";
    const preferred =
      def?.kind === "enum" && typeof def.default === "string" ? def.default : fallback;
    return { name, type: "VARIANT", values: [...values], default: preferred };
  });
  properties.push({ name: "state", type: "VARIANT", values: stateNames, default: "default" });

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
      represented.add(part.content.prop);
      properties.push({ name: part.content.prop, type: "TEXT", default: part.placeholder });
    }
    if (part.kind === "icon" && "slot" in part.source) {
      if (!part.placeholder) throw new Error(`Slot part "${part.id}" needs a placeholder icon.`);
      represented.add(part.source.slot);
      properties.push({
        name: part.source.slot,
        type: "INSTANCE_SWAP",
        default: { icon: part.placeholder.id },
      });
    }
  });
  for (const prop of presence) {
    const isText = contract.props[prop]?.kind === "text";
    properties.push({ name: visibilityProperty(prop), type: "BOOLEAN", default: isText });
  }
  for (const prop of toggles) {
    const def = contract.props[prop];
    properties.push({
      name: prop,
      type: "BOOLEAN",
      default: def?.kind === "boolean" && def.default === true,
    });
  }

  for (const name of Object.keys(contract.props)) {
    if (!represented.has(name)) {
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

  const variants: VariantPlan[] = [];
  for (const axisValues of combinations(axes)) {
    for (const state of stateNames) {
      const values = { ...axisValues, state };
      const props: Record<string, unknown> = { ...axisValues };
      for (const [prop, stateName] of stateProps) props[prop] = stateName === state;
      const designContext: DesignContext = { props, state, present: (name) => presence.has(name) };
      const context: Context = {
        component,
        manifest,
        resolver,
        design: designContext,
        staticProps,
        toggles,
        unsupported,
      };
      const resolved = resolveDesign(design, designContext);
      const rootId = `${component.id}/${variantKey(values)}`;
      const root: NodePlan = {
        id: rootId,
        props: frameProps(resolved, variantName(values), true, true, context),
        children: resolved.children.map((child, index) => {
          const source = design.root.children[index];
          if (!source) throw new Error(`Part "${child.id}" has no source node.`);
          return node(child, source, rootId, context);
        }),
      };
      variants.push({ name: variantName(values), values, root });
    }
  }

  const plan = {
    id: component.id,
    name: capitalize(contract.name),
    description: contract.description ?? "",
    properties,
    variants,
    unsupported: [...unsupported],
  };
  return { ...plan, hash: contentHash(stableStringify(plan)) };
}
