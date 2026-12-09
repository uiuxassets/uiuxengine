import {
  type ComponentPropertyPlan,
  type DocumentSnapshot,
  emptySnapshot,
  type FrameProps,
  type IconIdentity,
  type IconProps,
  type InstanceProps,
  type NodeProps,
  normalizeProperties,
  type OverlayPlacement,
  type VariableValue as PlanVariableValue,
  type Rgba,
  type RingProps,
  SIZE_LIMITS,
  type SizeLimit,
  type Sizing,
  type StyleState,
  type TextProps,
  type Value,
  type VariableState,
  type Visibility,
} from "../plan/index.ts";

import { hasStalePaint } from "./paint.ts";

export const NAMESPACE = "uiuxengine";

export function engineId(target: PluginDataMixin): string {
  return target.getSharedPluginData(NAMESPACE, "id");
}

export function readApplied<T>(target: PluginDataMixin): T | undefined {
  const raw = target.getSharedPluginData(NAMESPACE, "applied");
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

/**
 * A node's applied state in the current format, beside what was read. Syncs before 0.5.0 stored
 * one `paddingX` for both sides. The plugin names every variant on each sync, conflict or not,
 * because the name holds its variant values, so a variant's name is never an edit made in Figma.
 */
export function upgradeAppliedNode(
  applied: NodeProps,
  actual: NodeProps,
  variant: boolean,
): NodeProps {
  let upgraded = applied;
  if (upgraded.kind === "frame" && "paddingX" in upgraded) {
    const { paddingX, ...rest } = upgraded as FrameProps & { paddingX: Value };
    upgraded = { ...rest, paddingLeft: paddingX, paddingRight: paddingX };
  }
  return variant ? { ...upgraded, name: actual.name } : upgraded;
}

/**
 * A set's applied state beside what was read. Figma derives VARIANT properties from the variant
 * names the plugin writes on every sync, so they are never an edit made in Figma.
 */
export function upgradeAppliedSet(
  applied: DocumentSnapshot["componentSets"][string]["actual"],
  actual: DocumentSnapshot["componentSets"][string]["actual"],
): DocumentSnapshot["componentSets"][string]["actual"] {
  const variants = actual.properties.filter((property) => property.type === "VARIANT");
  const others = applied.properties.filter((property) => property.type !== "VARIANT");
  return { ...applied, properties: normalizeProperties([...variants, ...others]) };
}

const SET_GAP = 120;

/**
 * Where Engine component sets go so that none overlaps another component or set beside it: each,
 * from the top, moves down below what it overlaps, so a set that grew pushes the ones below it
 * instead of covering them. Sets that overlap nothing aren't listed, and only Engine sets move.
 */
export function separatedPositions(parent: ChildrenMixin): Map<SceneNode, number> {
  const box = (node: SceneNode, y = node.y) => ({
    x: node.x,
    y,
    width: node.width,
    height: node.height,
  });
  type Box = ReturnType<typeof box>;
  const overlaps = (a: Box, b: Box) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  const components = parent.children.filter(
    (child) => child.type === "COMPONENT_SET" || child.type === "COMPONENT",
  );
  const isEngine = (node: SceneNode) => node.type === "COMPONENT_SET" && engineId(node) !== "";
  const settled = components.filter((node) => !isEngine(node)).map((node) => box(node));
  const sets = components.filter(isEngine).sort((a, b) => a.y - b.y || a.x - b.x);
  const moves = new Map<SceneNode, number>();
  for (const set of sets) {
    const placed = box(set);
    for (let below = settled.find((other) => overlaps(placed, other)); below; ) {
      placed.y = below.y + below.height + SET_GAP;
      below = settled.find((other) => overlaps(placed, other));
    }
    if (placed.y !== set.y) moves.set(set, placed.y);
    settled.push(placed);
  }
  return moves;
}

/** Claims a node as soon as it's created, so a sync that fails partway leaves nothing unknown. */
export function markId(target: PluginDataMixin, id: string): void {
  target.setSharedPluginData(NAMESPACE, "id", id);
}

export function markApplied(target: PluginDataMixin, id: string, state: unknown): void {
  target.setSharedPluginData(NAMESPACE, "id", id);
  target.setSharedPluginData(NAMESPACE, "applied", JSON.stringify(state));
}

/** Figma suffixes non-variant property names with `#id`. */
export function propertyBaseName(name: string): string {
  return name.replace(/#[^#]*$/, "");
}

/**
 * Engine keys of a set's non-variant properties, by Figma property name. Figma properties hold no
 * plugin data, so the set stores the map. A property it doesn't list is keyed by its base name,
 * which is also what files synced before keys existed rely on.
 */
export function readPropertyKeys(set: ComponentSetNode): Map<string, string> {
  const keys = new Map<string, string>();
  const raw = set.getSharedPluginData(NAMESPACE, "properties");
  if (!raw) return keys;
  try {
    for (const [key, name] of Object.entries(JSON.parse(raw) as Record<string, string>)) {
      keys.set(name, key);
    }
  } catch {
    keys.clear();
  }
  return keys;
}

export function writePropertyKeys(set: ComponentSetNode, names: ReadonlyMap<string, string>): void {
  set.setSharedPluginData(NAMESPACE, "properties", JSON.stringify(Object.fromEntries(names)));
}

type SlotPropertyPlan = Extract<ComponentPropertyPlan, { type: "SLOT" }>;
type SlotFields = Pick<
  SlotPropertyPlan,
  "min" | "max" | "stretch" | "onlyPreferred" | "emptyByDefault"
>;

/** A SLOT property's settings in the plan's terms. Figma leaves out what was never set. */
export function slotFields(settings: SlotSettings | undefined): SlotFields {
  return {
    min: settings?.minChildren ?? null,
    max: settings?.maxChildren ?? null,
    stretch: settings?.stretchChildOnInsert ?? false,
    onlyPreferred: settings?.allowPreferredValuesOnly ?? false,
    emptyByDefault: settings?.displayEmptyByDefault ?? false,
  };
}

export function slotSettingsOf(fields: SlotFields): SlotSettings {
  return {
    minChildren: fields.min,
    maxChildren: fields.max,
    stretchChildOnInsert: fields.stretch,
    allowPreferredValuesOnly: fields.onlyPreferred,
    displayEmptyByDefault: fields.emptyByDefault,
  };
}

/** Node references, with the one the typings don't declare yet. */
export type References = NonNullable<SceneNode["componentPropertyReferences"]> & {
  slotContentId?: string;
};

export function referencesOf(node: SceneNode): References {
  return { ...(node.componentPropertyReferences ?? {}) };
}

/** The key of a Figma property name, as nodes refer to it. */
export type PropertyKeyOf = (name: string) => string;

export function propertyKeyOf(set: ComponentSetNode): PropertyKeyOf {
  const keys = readPropertyKeys(set);
  return (name) => keys.get(name) ?? propertyBaseName(name);
}

/** The Engine-managed objects found in the document, by Engine id. */
export interface Handles {
  collections: Map<string, VariableCollection>;
  variables: Map<string, Variable>;
  styles: Map<string, TextStyle | EffectStyle>;
  componentSets: Map<string, ComponentSetNode>;
  nodes: Map<string, SceneNode>;
  /** Variable id to token path. */
  pathOfVariable: Map<string, string>;
  /** Figma style id to Engine id. */
  idOfStyle: Map<string, string>;
}

export function emptyHandles(): Handles {
  return {
    collections: new Map(),
    variables: new Map(),
    styles: new Map(),
    componentSets: new Map(),
    nodes: new Map(),
    pathOfVariable: new Map(),
    idOfStyle: new Map(),
  };
}

function round(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function hex(color: RGB): string {
  const channel = (value: number) =>
    Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${channel(color.r)}${channel(color.g)}${channel(color.b)}`;
}

function variablePath(handles: Handles, id: string | undefined): string {
  if (!id) return "";
  return handles.pathOfVariable.get(id) ?? `unmanaged:${id}`;
}

function readVariableValue(value: VariableValue, handles: Handles): PlanVariableValue {
  if (
    typeof value === "object" &&
    value !== null &&
    "type" in value &&
    value.type === "VARIABLE_ALIAS"
  ) {
    return { alias: variablePath(handles, value.id) };
  }
  if (typeof value === "object" && value !== null && "r" in value) {
    const color = value as Rgba;
    return { r: round(color.r), g: round(color.g), b: round(color.b), a: round(color.a ?? 1) };
  }
  return value as number | string;
}

function readVariable(
  variable: Variable,
  collection: VariableCollection,
  handles: Handles,
): VariableState {
  const values: Record<string, PlanVariableValue> = {};
  for (const mode of collection.modes) {
    const value = variable.valuesByMode[mode.modeId];
    if (value !== undefined) values[mode.name] = readVariableValue(value, handles);
  }
  return {
    name: variable.name,
    type: variable.resolvedType as VariableState["type"],
    values,
    scopes: [...variable.scopes].sort(),
    codeSyntax: variable.codeSyntax.WEB ?? "",
    description: variable.description,
    hiddenFromPublishing: variable.hiddenFromPublishing,
  };
}

function readStyle(style: TextStyle | EffectStyle, handles: Handles): StyleState {
  const path = (alias: VariableAlias | undefined) => variablePath(handles, alias?.id);
  if (style.type === "TEXT") {
    const bound = style.boundVariables ?? {};
    return {
      type: "TEXT",
      name: style.name,
      description: style.description,
      fontFamily: path(bound.fontFamily),
      fontSize: path(bound.fontSize),
      lineHeight: path(bound.lineHeight),
      fontWeight: path(bound.fontWeight),
      ...(style.textDecoration === "UNDERLINE" ? { underline: true as const } : {}),
    };
  }
  return {
    type: "EFFECT",
    name: style.name,
    description: style.description,
    layers: style.effects.map((effect) => {
      if (effect.type !== "DROP_SHADOW") {
        const other = `unsupported-effect:${effect.type}`;
        return { color: other, offsetX: other, offsetY: other, blur: other, spread: other };
      }
      const bound = effect.boundVariables ?? {};
      return {
        color: path(bound.color),
        offsetX: path(bound.offsetX),
        offsetY: path(bound.offsetY),
        blur: path(bound.radius),
        spread: path(bound.spread),
      };
    }),
  };
}

/** The Engine id of the style a node uses, or a marker for a style the Engine doesn't manage. */
function styleOf(id: string, handles: Handles): string | undefined {
  if (!id) return undefined;
  return handles.idOfStyle.get(id) ?? `unmanaged:${id}`;
}

type Bindable = SceneNode & { boundVariables?: SceneNode["boundVariables"] };

function readValue(node: Bindable, field: string, literal: number): Value {
  const bound = (
    node.boundVariables as Record<string, VariableAlias | VariableAlias[] | undefined> | undefined
  )?.[field];
  const alias = Array.isArray(bound) ? bound[0] : bound;
  return alias ? { variable: alias.id } : { value: round(literal) };
}

function resolveValue(value: Value, handles: Handles): Value {
  return "variable" in value ? { variable: variablePath(handles, value.variable) } : value;
}

function readPaint(paints: readonly Paint[] | typeof figma.mixed, handles: Handles): string | null {
  if (paints === figma.mixed) return "mixed";
  if (paints.length === 0) return null;
  const [paint] = paints;
  if (paints.length > 1 || paint?.type !== "SOLID") return "unsupported-paint";
  const bound = paint.boundVariables?.color;
  return bound ? variablePath(handles, bound.id) : `literal:${hex(paint.color)}`;
}

function readVisible(node: SceneNode, keyOf: PropertyKeyOf): Visibility {
  const reference = node.componentPropertyReferences?.visible;
  return reference ? { property: keyOf(reference) } : node.visible;
}

/**
 * Figma reports some children that fill as FIXED, for example a hidden frame with no children, but
 * keeps the settings that make them fill: `layoutGrow` along the parent's direction and
 * `layoutAlign` across it.
 */
function fillsParent(
  node: FrameNode | ComponentNode | SlotNode | InstanceNode | TextNode,
  axis: "horizontal" | "vertical",
): boolean {
  const parent = node.parent;
  if (!parent || !("layoutMode" in parent) || parent.layoutMode === "NONE") return false;
  const along = (parent.layoutMode === "HORIZONTAL") === (axis === "horizontal");
  return along ? node.layoutGrow === 1 : node.layoutAlign === "STRETCH";
}

function readSizing(
  node: FrameNode | ComponentNode | SlotNode,
  axis: "horizontal" | "vertical",
  handles: Handles,
): Sizing {
  const mode = axis === "horizontal" ? node.layoutSizingHorizontal : node.layoutSizingVertical;
  if (mode === "HUG") return "hug";
  if (mode === "FILL" || fillsParent(node, axis)) return "fill";
  const field = axis === "horizontal" ? "width" : "height";
  return { fixed: resolveValue(readValue(node, field, node[field]), handles) };
}

function readFrame(
  node: FrameNode | ComponentNode | SlotNode,
  handles: Handles,
  keyOf: PropertyKeyOf,
): FrameProps {
  const value = (field: string, literal: number) =>
    resolveValue(readValue(node, field, literal), handles);
  const strokes = node.strokes;
  const limits: Pick<FrameProps, SizeLimit> = {};
  for (const limit of SIZE_LIMITS) {
    const literal = node[limit];
    if (literal !== null) limits[limit] = value(limit, literal);
  }
  const shadow = styleOf(node.effectStyleId, handles);
  const overlay = node.type === "FRAME" ? readOverlay(node) : undefined;
  const scroll = node.clipsContent && node.overflowDirection === "VERTICAL";
  // A frame that references a SLOT property isn't a slot yet: Figma later gives it a property of
  // its own.
  const slot = node.type === "SLOT" ? referencesOf(node).slotContentId : undefined;
  return {
    kind: "frame",
    name: node.name,
    visible: readVisible(node, keyOf),
    direction: node.layoutMode as FrameProps["direction"],
    primaryAlign: node.primaryAxisAlignItems as FrameProps["primaryAlign"],
    counterAlign: node.counterAxisAlignItems as FrameProps["counterAlign"],
    gap: value("itemSpacing", node.itemSpacing),
    paddingLeft: value("paddingLeft", node.paddingLeft),
    paddingRight: value("paddingRight", node.paddingRight),
    paddingY:
      node.paddingTop === node.paddingBottom
        ? value("paddingTop", node.paddingTop)
        : { value: Number.NaN },
    width: overlay?.matchWidth ? "hug" : readSizing(node, "horizontal", handles),
    height: readSizing(node, "vertical", handles),
    ...limits,
    fill: readPaint(node.fills, handles),
    stroke:
      strokes.length === 0
        ? null
        : {
            color: readPaint(strokes, handles) ?? "",
            weight: readStrokeWeight(node, handles),
          },
    radius: value("topLeftRadius", node.topLeftRadius),
    ...(shadow ? { shadow } : {}),
    ...(overlay ? { overlay } : {}),
    ...(scroll ? { scroll } : {}),
    ...(slot ? { slot: keyOf(slot) } : {}),
  };
}

/**
 * An absolutely positioned frame's placement. Figma keeps only its position, so the placement is
 * the one last applied, and `staleFields` checks the position against it. A frame positioned by
 * hand has none.
 */
function readOverlay(node: FrameNode): OverlayPlacement | undefined {
  if (node.layoutPositioning !== "ABSOLUTE") return undefined;
  const applied = readApplied<NodeProps>(node);
  if (applied?.kind === "frame" && applied.overlay) return applied.overlay;
  return { anchor: "", side: "below", align: "MIN", offset: Number.NaN, matchWidth: false };
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where an overlay of this size goes against its anchor, in their parent's coordinates. */
export function overlayBox(
  anchor: Box,
  overlay: Pick<Box, "width" | "height">,
  placement: OverlayPlacement,
): Box {
  const width = placement.matchWidth ? anchor.width : overlay.width;
  const x =
    placement.align === "MIN"
      ? anchor.x
      : placement.align === "MAX"
        ? anchor.x + anchor.width - width
        : anchor.x + (anchor.width - width) / 2;
  const y =
    placement.side === "below"
      ? anchor.y + anchor.height + placement.offset
      : anchor.y - overlay.height - placement.offset;
  return { x, y, width, height: overlay.height };
}

/** Figma keeps a bound stroke weight on each side's weight rather than on `strokeWeight`. */
function readStrokeWeight(node: FrameNode | ComponentNode | SlotNode, handles: Handles): Value {
  return resolveValue(
    readValue(
      node,
      node.boundVariables?.strokeWeight ? "strokeWeight" : "strokeTopWeight",
      node.strokeWeight === figma.mixed ? node.strokeTopWeight : node.strokeWeight,
    ),
    handles,
  );
}

/** A ring layer: its offset is how far it starts outside its frame, the same on every side. */
function readRing(node: FrameNode, handles: Handles, keyOf: PropertyKeyOf): RingProps {
  const offset = round(-node.x);
  return {
    kind: "ring",
    name: node.name,
    visible: readVisible(node, keyOf),
    color: readPaint(node.strokes, handles) ?? "",
    width: readStrokeWeight(node, handles),
    offset: offset === round(-node.y) ? offset : Number.NaN,
    radius: node.cornerRadius === figma.mixed ? Number.NaN : round(node.cornerRadius),
  };
}

function readText(node: TextNode, handles: Handles, keyOf: PropertyKeyOf): TextProps {
  const base = {
    kind: "text",
    name: node.name,
    visible: readVisible(node, keyOf),
    characters: {
      property: keyOf(node.componentPropertyReferences?.characters ?? ""),
      default: node.characters,
    },
    ...(node.textDecoration === "UNDERLINE" ? { underline: true as const } : {}),
  } as const;
  const textStyle = node.textStyleId === figma.mixed ? "mixed" : styleOf(node.textStyleId, handles);
  if (textStyle) {
    return {
      ...base,
      textStyle,
      fill: readPaint(node.fills, handles),
      ...readTextLayout(node, handles),
    };
  }
  const font = node.fontName === figma.mixed ? { family: "mixed", style: "mixed" } : node.fontName;
  const lineHeight =
    node.lineHeight !== figma.mixed && node.lineHeight.unit === "PIXELS"
      ? node.lineHeight.value
      : 0;
  return {
    ...base,
    fontFamily: font.family,
    fontStyle: font.style,
    fontSize: resolveValue(
      readValue(node, "fontSize", node.fontSize === figma.mixed ? 0 : node.fontSize),
      handles,
    ),
    lineHeight: resolveValue(readValue(node, "lineHeight", lineHeight), handles),
    fill: readPaint(node.fills, handles),
    ...readTextLayout(node, handles),
  };
}

/** The fields of `TextProps` that are present only when a text wraps or truncates. */
function readTextLayout(
  node: TextNode,
  handles: Handles,
): Pick<TextProps, "width" | "minWidth" | "maxWidth" | "maxLines"> {
  const props: Pick<TextProps, "width" | "minWidth" | "maxWidth" | "maxLines"> = {};
  if (node.textAutoResize !== "WIDTH_AND_HEIGHT") {
    props.width =
      node.layoutSizingHorizontal === "FILL" || fillsParent(node, "horizontal")
        ? "fill"
        : node.layoutSizingHorizontal === "HUG"
          ? "hug"
          : { fixed: resolveValue(readValue(node, "width", node.width), handles) };
  }
  for (const limit of ["minWidth", "maxWidth"] as const) {
    const literal = node[limit];
    if (literal !== null) props[limit] = resolveValue(readValue(node, limit, literal), handles);
  }
  if (node.textTruncation === "ENDING") props.maxLines = node.maxLines ?? Number.NaN;
  return props;
}

/** The Engine component set a component is a variant of, if any. Icons belong to none. */
function engineSetOf(component: BaseNode | null): ComponentSetNode | undefined {
  if (component?.type !== "COMPONENT" || !engineId(component)) return undefined;
  const parent = component.parent;
  return parent?.type === "COMPONENT_SET" && engineId(parent) ? parent : undefined;
}

/** `hug` when an instance keeps its main component's size, or is bound to the same variable. */
function readInstanceSizing(
  node: InstanceNode,
  main: ComponentNode,
  axis: "horizontal" | "vertical",
  handles: Handles,
): Sizing {
  const mode = axis === "horizontal" ? node.layoutSizingHorizontal : node.layoutSizingVertical;
  if (mode === "FILL" || fillsParent(node, axis)) return "fill";
  if (mode === "HUG") return "hug";
  const field = axis === "horizontal" ? "width" : "height";
  const size = readValue(node, field, node[field]);
  const own = readValue(main, field, main[field]);
  if ("variable" in size && "variable" in own && size.variable === own.variable) return "hug";
  if ("value" in size && Math.abs(size.value - main[field]) < 0.01) return "hug";
  return { fixed: resolveValue(size, handles) };
}

/**
 * The sizes of a hugging instance that are a number where its main component binds a variable, as
 * a sync before 0.5.0 left them: they keep the size of the mode they were synced in.
 */
function frozenSizes(node: InstanceNode, main: ComponentNode, props: InstanceProps): string[] {
  return (["width", "height"] as const).filter((field) => {
    const own = main.boundVariables?.[field];
    return props[field] === "hug" && own && node.boundVariables?.[field]?.id !== own.id;
  });
}

function readInstance(
  node: InstanceNode,
  main: ComponentNode,
  set: ComponentSetNode,
  handles: Handles,
  keyOf: PropertyKeyOf,
): InstanceProps {
  const childKeyOf = propertyKeyOf(set);
  const overrides: Record<string, string | boolean> = {};
  for (const [name, property] of Object.entries(node.componentProperties)) {
    if (property.type === "TEXT" || property.type === "BOOLEAN") {
      overrides[childKeyOf(name)] = property.value;
    }
  }
  return {
    kind: "instance",
    name: node.name,
    visible: readVisible(node, keyOf),
    component: engineId(main),
    overrides,
    width: readInstanceSizing(node, main, "horizontal", handles),
    height: readInstanceSizing(node, main, "vertical", handles),
    swap: node.componentPropertyReferences?.mainComponent
      ? keyOf(node.componentPropertyReferences.mainComponent)
      : null,
  };
}

function readIcon(
  node: InstanceNode,
  main: ComponentNode | null,
  handles: Handles,
  identify: (component: ComponentNode) => IconIdentity | undefined,
  keyOf: PropertyKeyOf,
): IconProps {
  const identity = main ? identify(main) : undefined;
  const painted = node.findOne(
    (child) => "fills" in child && Array.isArray(child.fills) && child.fills.length > 0,
  );
  const width = resolveValue(readValue(node, "width", node.width), handles);
  const height = resolveValue(readValue(node, "height", node.height), handles);
  return {
    kind: "icon",
    name: node.name,
    visible: readVisible(node, keyOf),
    icon: identity ?? { id: `unknown:${main?.key ?? ""}`, style: "", weight: "" },
    swap: node.componentPropertyReferences?.mainComponent
      ? keyOf(node.componentPropertyReferences.mainComponent)
      : null,
    size: JSON.stringify(width) === JSON.stringify(height) ? width : { value: Number.NaN },
    color:
      painted && "fills" in painted ? readPaint(painted.fills as readonly Paint[], handles) : null,
  };
}

export async function readNode(
  node: SceneNode,
  handles: Handles,
  identify: (component: ComponentNode) => IconIdentity | undefined,
  keyOf: PropertyKeyOf = propertyBaseName,
): Promise<NodeProps | undefined> {
  if (node.type === "FRAME" && engineId(node).endsWith("/:ring")) {
    return readRing(node, handles, keyOf);
  }
  if (node.type === "COMPONENT" || node.type === "FRAME" || node.type === "SLOT") {
    return readFrame(node, handles, keyOf);
  }
  if (node.type === "TEXT") return readText(node, handles, keyOf);
  if (node.type === "INSTANCE") {
    const main = await node.getMainComponentAsync();
    const set = engineSetOf(main);
    if (main && set) return readInstance(node, main, set, handles, keyOf);
    return readIcon(node, main, handles, identify, keyOf);
  }
  return undefined;
}

/** A set's property definitions, which Figma refuses to give for a set it flags as broken. */
function definitionsOf(set: ComponentSetNode): ComponentPropertyDefinitions {
  try {
    return set.componentPropertyDefinitions;
  } catch {
    throw new Error(
      `Figma reports errors in the "${set.name}" component set, such as variants with the same name or none. Fix or delete it on the canvas, then check again.`,
    );
  }
}

async function readProperties(
  set: ComponentSetNode,
  identify: (component: ComponentNode) => IconIdentity | undefined,
  handles: Handles,
): Promise<ComponentPropertyPlan[]> {
  const setIdByKey = new Map(
    [...handles.componentSets].map(([id, candidate]) => [candidate.key, id]),
  );
  const properties: ComponentPropertyPlan[] = [];
  const keyOf = propertyKeyOf(set);
  for (const [fullName, definition] of Object.entries(definitionsOf(set))) {
    const name = propertyBaseName(fullName);
    const key = keyOf(fullName);
    const withKey = key === name ? {} : { key };
    switch (definition.type) {
      case "VARIANT":
        properties.push({
          name,
          type: "VARIANT",
          values: definition.variantOptions ?? [],
          default: String(definition.defaultValue),
        });
        break;
      case "TEXT":
        properties.push({
          name,
          ...withKey,
          type: "TEXT",
          default: String(definition.defaultValue),
        });
        break;
      case "BOOLEAN":
        properties.push({
          name,
          ...withKey,
          type: "BOOLEAN",
          default: definition.defaultValue === true,
        });
        break;
      case "INSTANCE_SWAP": {
        const component = await figma.getNodeByIdAsync(String(definition.defaultValue));
        const preferred = (definition.preferredValues ?? []).map(
          (value) => setIdByKey.get(value.key) ?? `unknown:${value.key}`,
        );
        if (component?.type === "COMPONENT" && engineSetOf(component)) {
          properties.push({
            name,
            ...withKey,
            type: "INSTANCE_SWAP",
            default: { component: engineId(component) },
            ...(preferred.length > 0 ? { preferred } : {}),
          });
          break;
        }
        const identity = component?.type === "COMPONENT" ? identify(component) : undefined;
        properties.push({
          name,
          ...withKey,
          type: "INSTANCE_SWAP",
          default: { icon: identity?.id ?? `unknown:${String(definition.defaultValue)}` },
          ...(preferred.length > 0 ? { preferred } : {}),
        });
        break;
      }
      case "SLOT":
        properties.push({
          name,
          ...withKey,
          type: "SLOT",
          description: definition.description ?? "",
          preferred: (definition.preferredValues ?? []).map(
            (value) => setIdByKey.get(value.key) ?? `unknown:${value.key}`,
          ),
          ...slotFields(definition.slotSettings),
        });
        break;
    }
  }
  return properties;
}

/**
 * Fields the plan's props don't describe but that still differ from what a sync writes: paints whose
 * cached values no longer match their variables, effects set on a frame itself, and a ring layer's
 * placement around its frame.
 */
function staleFields(node: SceneNode, props: NodeProps, handles: Handles): string[] {
  const variableById = (id: string) => {
    const path = handles.pathOfVariable.get(id);
    return path ? handles.variables.get(path) : undefined;
  };
  const isStale = (target: SceneNode, field: "fills" | "strokes") =>
    field in target &&
    hasStalePaint(
      (target as SceneNode & Record<typeof field, readonly Paint[] | symbol>)[field],
      target,
      variableById,
    );
  const fields: string[] = [];
  if (props.kind === "icon") {
    if ("findAll" in node && node.findAll((child) => isStale(child, "fills")).length > 0) {
      fields.push("color");
    }
    return fields;
  }
  if (isStale(node, "fills")) fields.push("fill");
  if (props.kind === "frame" && isStale(node, "strokes")) fields.push("stroke");
  if (
    props.kind === "frame" &&
    "strokesIncludedInLayout" in node &&
    node.layoutMode !== "NONE" &&
    node.strokesIncludedInLayout
  ) {
    fields.push("stroke: included in layout");
  }
  if (
    props.kind === "frame" &&
    "effects" in node &&
    !node.effectStyleId &&
    node.effects.length > 0
  ) {
    fields.push("effects");
  }
  if (props.kind === "ring" && node.type === "FRAME") fields.push(...ringPlacement(node, props));
  if (props.kind === "frame" && props.overlay && node.type === "FRAME") {
    fields.push(...overlayPlacement(node, props.overlay, handles));
  }
  return fields;
}

/** How an overlay differs from one placed against its anchor, outside a parent that clips. */
function overlayPlacement(
  node: FrameNode,
  placement: OverlayPlacement,
  handles: Handles,
): string[] {
  const anchor = handles.nodes.get(placement.anchor);
  if (!anchor) return ["position: no anchor"];
  const fields: string[] = [];
  const parent = node.parent;
  if (parent && "clipsContent" in parent && parent.clipsContent)
    fields.push("parent clips content");
  const box = overlayBox(anchor, node, placement);
  if (round(node.x) !== round(box.x) || round(node.y) !== round(box.y)) {
    fields.push("position: not against its anchor");
  }
  if (round(node.width) !== round(box.width)) fields.push("size: not as wide as its anchor");
  return fields;
}

/** How a ring layer differs from one that surrounds its frame and stays visible. */
function ringPlacement(node: FrameNode, props: RingProps): string[] {
  const fields: string[] = [];
  const frame = node.parent;
  if (node.layoutPositioning !== "ABSOLUTE") fields.push("position: not absolute");
  if (node.constraints.horizontal !== "STRETCH" || node.constraints.vertical !== "STRETCH") {
    fields.push("constraints: not stretched");
  }
  if (node.strokeAlign !== "OUTSIDE") fields.push("stroke: not outside");
  if (node.fills !== figma.mixed && node.fills.length > 0) fields.push("fill");
  if (frame && "clipsContent" in frame) {
    if (frame.clipsContent) fields.push("frame clips content");
    const size = (frameSize: number) => round(frameSize + props.offset * 2);
    if (round(node.width) !== size(frame.width) || round(node.height) !== size(frame.height)) {
      fields.push("size: doesn't surround the frame");
    }
  }
  return fields;
}

function isScene(node: BaseNode): node is SceneNode {
  return node.type !== "PAGE" && node.type !== "DOCUMENT";
}

/** The component set that contains a node, unless the node is inside an instance. */
function owningSet(node: BaseNode): ComponentSetNode | undefined {
  let current: BaseNode | null = node.parent;
  while (current) {
    if (current.type === "INSTANCE") return undefined;
    if (current.type === "COMPONENT_SET") return current;
    current = current.parent;
  }
  return undefined;
}

/** Reads every Engine-managed variable, collection and node into normalized state. */
export async function readDocument(
  identify: (component: ComponentNode) => IconIdentity | undefined,
): Promise<{ snapshot: DocumentSnapshot; handles: Handles }> {
  const snapshot = emptySnapshot();
  const handles = emptyHandles();

  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  const collectionById = new Map(collections.map((collection) => [collection.id, collection]));
  for (const collection of collections) {
    const id = engineId(collection);
    if (!id) continue;
    handles.collections.set(id, collection);
    const applied = readApplied<{ name: string; modes: string[] }>(collection);
    snapshot.collections[id] = {
      actual: { name: collection.name, modes: collection.modes.map((mode) => mode.name) },
      ...(applied ? { applied } : {}),
    };
  }

  const variables = await figma.variables.getLocalVariablesAsync();
  for (const variable of variables) {
    const path = engineId(variable);
    if (path) {
      handles.variables.set(path, variable);
      handles.pathOfVariable.set(variable.id, path);
    }
  }
  for (const [path, variable] of handles.variables) {
    const collection = collectionById.get(variable.variableCollectionId);
    if (!collection) continue;
    const applied = readApplied<VariableState>(variable);
    snapshot.variables[path] = {
      actual: readVariable(variable, collection, handles),
      ...(applied ? { applied } : {}),
    };
  }

  const styles = [
    ...(await figma.getLocalTextStylesAsync()),
    ...(await figma.getLocalEffectStylesAsync()),
  ];
  for (const style of styles) {
    const id = engineId(style);
    if (!id || handles.styles.has(id)) continue;
    handles.styles.set(id, style);
    handles.idOfStyle.set(style.id, id);
    const applied = readApplied<StyleState>(style);
    snapshot.styles[id] = {
      actual: readStyle(style, handles),
      ...(applied ? { applied } : {}),
    };
  }

  await figma.loadAllPagesAsync();
  const managed = figma.root.findAllWithCriteria({
    sharedPluginData: { namespace: NAMESPACE, keys: ["id"] },
  });
  for (const node of managed) {
    if (node.type !== "COMPONENT_SET") continue;
    const id = engineId(node);
    if (!handles.componentSets.has(id)) handles.componentSets.set(id, node);
  }
  // After every set is known: a swap property's preferred values name other sets.
  for (const [id, node] of handles.componentSets) {
    const applied = readApplied<DocumentSnapshot["componentSets"][string]["actual"]>(node);
    const fill = readPaint(node.fills, handles);
    const actual = {
      name: node.name,
      description: node.description,
      ...(fill ? { fill } : {}),
      properties: normalizeProperties(await readProperties(node, identify, handles)),
    };
    snapshot.componentSets[id] = {
      actual,
      ...(applied ? { applied: upgradeAppliedSet(applied, actual) } : {}),
    };
  }
  const parents = new Set<ChildrenMixin>();
  for (const set of handles.componentSets.values()) {
    if (set.parent && "children" in set.parent) parents.add(set.parent);
  }
  for (const parent of parents) {
    for (const set of separatedPositions(parent).keys()) {
      const observed = snapshot.componentSets[engineId(set)];
      if (observed) observed.stale = ["position"];
    }
  }
  const keysBySet = new Map<string, PropertyKeyOf>();
  for (const node of managed) {
    if (!isScene(node) || node.type === "COMPONENT_SET") continue;
    const id = engineId(node);
    const set = owningSet(node);
    if (!set || !id.startsWith(`${engineId(set)}/`) || handles.nodes.has(id)) continue;
    let keyOf = keysBySet.get(set.id);
    if (!keyOf) {
      keyOf = propertyKeyOf(set);
      keysBySet.set(set.id, keyOf);
    }
    const actual = await readNode(node, handles, identify, keyOf);
    if (!actual) continue;
    handles.nodes.set(id, node);
    const stored = readApplied<NodeProps>(node);
    const variant = node.type === "COMPONENT" && node.parent?.type === "COMPONENT_SET";
    const applied = stored && upgradeAppliedNode(stored, actual, variant);
    const stale = staleFields(node, actual, handles);
    if (node.type === "INSTANCE" && actual.kind === "instance") {
      const main = await node.getMainComponentAsync();
      if (main) stale.push(...frozenSizes(node, main, actual));
    }
    snapshot.nodes[id] = {
      actual,
      ...(applied ? { applied } : {}),
      ...(stale.length > 0 ? { stale } : {}),
    };
  }
  return { snapshot, handles };
}
