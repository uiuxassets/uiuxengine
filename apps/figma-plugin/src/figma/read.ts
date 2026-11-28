import {
  type ComponentPropertyPlan,
  type DocumentSnapshot,
  emptySnapshot,
  type FrameProps,
  type IconIdentity,
  type IconProps,
  type NodeProps,
  normalizeProperties,
  type VariableValue as PlanVariableValue,
  type Rgba,
  SIZE_LIMITS,
  type SizeLimit,
  type Sizing,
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

export function markApplied(target: PluginDataMixin, id: string, state: unknown): void {
  target.setSharedPluginData(NAMESPACE, "id", id);
  target.setSharedPluginData(NAMESPACE, "applied", JSON.stringify(state));
}

/** Figma suffixes non-variant property names with `#id`. */
export function propertyBaseName(name: string): string {
  return name.replace(/#[^#]*$/, "");
}

/** The Engine-managed objects found in the document, by Engine id. */
export interface Handles {
  collections: Map<string, VariableCollection>;
  variables: Map<string, Variable>;
  componentSets: Map<string, ComponentSetNode>;
  nodes: Map<string, SceneNode>;
  /** Variable id to token path. */
  pathOfVariable: Map<string, string>;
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

function readVisible(node: SceneNode): Visibility {
  const reference = node.componentPropertyReferences?.visible;
  return reference ? { property: propertyBaseName(reference) } : node.visible;
}

/**
 * Figma reports some children that fill as FIXED, for example a hidden frame with no children, but
 * keeps the settings that make them fill: `layoutGrow` along the parent's direction and
 * `layoutAlign` across it.
 */
function fillsParent(node: FrameNode | ComponentNode, axis: "horizontal" | "vertical"): boolean {
  const parent = node.parent;
  if (!parent || !("layoutMode" in parent) || parent.layoutMode === "NONE") return false;
  const along = (parent.layoutMode === "HORIZONTAL") === (axis === "horizontal");
  return along ? node.layoutGrow === 1 : node.layoutAlign === "STRETCH";
}

function readSizing(
  node: FrameNode | ComponentNode,
  axis: "horizontal" | "vertical",
  handles: Handles,
): Sizing {
  const mode = axis === "horizontal" ? node.layoutSizingHorizontal : node.layoutSizingVertical;
  if (mode === "HUG") return "hug";
  if (mode === "FILL" || fillsParent(node, axis)) return "fill";
  const field = axis === "horizontal" ? "width" : "height";
  return { fixed: resolveValue(readValue(node, field, node[field]), handles) };
}

function readFrame(node: FrameNode | ComponentNode, handles: Handles): FrameProps {
  const value = (field: string, literal: number) =>
    resolveValue(readValue(node, field, literal), handles);
  const strokes = node.strokes;
  const limits: Pick<FrameProps, SizeLimit> = {};
  for (const limit of SIZE_LIMITS) {
    const literal = node[limit];
    if (literal !== null) limits[limit] = value(limit, literal);
  }
  return {
    kind: "frame",
    name: node.name,
    visible: readVisible(node),
    direction: node.layoutMode as FrameProps["direction"],
    primaryAlign: node.primaryAxisAlignItems as FrameProps["primaryAlign"],
    counterAlign: node.counterAxisAlignItems as FrameProps["counterAlign"],
    gap: value("itemSpacing", node.itemSpacing),
    paddingX:
      node.paddingLeft === node.paddingRight
        ? value("paddingLeft", node.paddingLeft)
        : { value: Number.NaN },
    paddingY:
      node.paddingTop === node.paddingBottom
        ? value("paddingTop", node.paddingTop)
        : { value: Number.NaN },
    width: readSizing(node, "horizontal", handles),
    height: readSizing(node, "vertical", handles),
    ...limits,
    fill: readPaint(node.fills, handles),
    stroke:
      strokes.length === 0
        ? null
        : {
            color: readPaint(strokes, handles) ?? "",
            weight: value(
              node.boundVariables?.strokeWeight ? "strokeWeight" : "strokeTopWeight",
              node.strokeWeight === figma.mixed ? node.strokeTopWeight : node.strokeWeight,
            ),
          },
    radius: value("topLeftRadius", node.topLeftRadius),
  };
}

function readText(node: TextNode, handles: Handles): TextProps {
  const font = node.fontName === figma.mixed ? { family: "mixed", style: "mixed" } : node.fontName;
  const lineHeight =
    node.lineHeight !== figma.mixed && node.lineHeight.unit === "PIXELS"
      ? node.lineHeight.value
      : 0;
  return {
    kind: "text",
    name: node.name,
    visible: readVisible(node),
    characters: {
      property: propertyBaseName(node.componentPropertyReferences?.characters ?? ""),
      default: node.characters,
    },
    fontFamily: font.family,
    fontStyle: font.style,
    fontSize: resolveValue(
      readValue(node, "fontSize", node.fontSize === figma.mixed ? 0 : node.fontSize),
      handles,
    ),
    lineHeight: resolveValue(readValue(node, "lineHeight", lineHeight), handles),
    fill: readPaint(node.fills, handles),
  };
}

async function readIcon(
  node: InstanceNode,
  handles: Handles,
  identify: (component: ComponentNode) => IconIdentity | undefined,
): Promise<IconProps> {
  const main = await node.getMainComponentAsync();
  const identity = main ? identify(main) : undefined;
  const painted = node.findOne(
    (child) => "fills" in child && Array.isArray(child.fills) && child.fills.length > 0,
  );
  const width = resolveValue(readValue(node, "width", node.width), handles);
  const height = resolveValue(readValue(node, "height", node.height), handles);
  return {
    kind: "icon",
    name: node.name,
    visible: readVisible(node),
    icon: identity ?? { id: `unknown:${main?.key ?? ""}`, style: "", weight: "" },
    swap: node.componentPropertyReferences?.mainComponent
      ? propertyBaseName(node.componentPropertyReferences.mainComponent)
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
): Promise<NodeProps | undefined> {
  if (node.type === "COMPONENT" || node.type === "FRAME") return readFrame(node, handles);
  if (node.type === "TEXT") return readText(node, handles);
  if (node.type === "INSTANCE") return readIcon(node, handles, identify);
  return undefined;
}

async function readProperties(
  set: ComponentSetNode,
  identify: (component: ComponentNode) => IconIdentity | undefined,
): Promise<ComponentPropertyPlan[]> {
  const properties: ComponentPropertyPlan[] = [];
  for (const [fullName, definition] of Object.entries(set.componentPropertyDefinitions)) {
    const name = propertyBaseName(fullName);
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
        properties.push({ name, type: "TEXT", default: String(definition.defaultValue) });
        break;
      case "BOOLEAN":
        properties.push({ name, type: "BOOLEAN", default: definition.defaultValue === true });
        break;
      case "INSTANCE_SWAP": {
        const component = await figma.getNodeByIdAsync(String(definition.defaultValue));
        const identity = component?.type === "COMPONENT" ? identify(component) : undefined;
        properties.push({
          name,
          type: "INSTANCE_SWAP",
          default: { icon: identity?.id ?? `unknown:${String(definition.defaultValue)}` },
        });
        break;
      }
    }
  }
  return properties;
}

/** Paint fields whose cached color no longer matches the variable they are bound to. */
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
  const handles: Handles = {
    collections: new Map(),
    variables: new Map(),
    componentSets: new Map(),
    nodes: new Map(),
    pathOfVariable: new Map(),
  };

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

  await figma.loadAllPagesAsync();
  const managed = figma.root.findAllWithCriteria({
    sharedPluginData: { namespace: NAMESPACE, keys: ["id"] },
  });
  for (const node of managed) {
    if (!isScene(node)) continue;
    const id = engineId(node);
    if (node.type === "COMPONENT_SET") {
      if (handles.componentSets.has(id)) continue;
      handles.componentSets.set(id, node);
      const applied = readApplied<DocumentSnapshot["componentSets"][string]["actual"]>(node);
      snapshot.componentSets[id] = {
        actual: {
          name: node.name,
          description: node.description,
          properties: normalizeProperties(await readProperties(node, identify)),
        },
        ...(applied ? { applied } : {}),
      };
    }
  }
  for (const node of managed) {
    if (!isScene(node) || node.type === "COMPONENT_SET") continue;
    const id = engineId(node);
    const set = owningSet(node);
    if (!set || !id.startsWith(`${engineId(set)}/`) || handles.nodes.has(id)) continue;
    const actual = await readNode(node, handles, identify);
    if (!actual) continue;
    handles.nodes.set(id, node);
    const applied = readApplied<NodeProps>(node);
    const stale = staleFields(node, actual, handles);
    snapshot.nodes[id] = {
      actual,
      ...(applied ? { applied } : {}),
      ...(stale.length > 0 ? { stale } : {}),
    };
  }
  return { snapshot, handles };
}
