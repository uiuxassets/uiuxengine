import {
  type Change,
  type ComponentSetPlan,
  collectionState,
  componentSetState,
  type FrameProps,
  flattenNodes,
  type IconIdentity,
  type IconProps,
  iconVariantId,
  type NodePlan,
  SIZE_LIMITS,
  type Sizing,
  type SyncPlan,
  type TextProps,
  type Value,
  type VariablePlan,
  type Visibility,
  variableState,
} from "../plan/index.ts";
import { isCurrentPaint, resolvePaint } from "./paint.ts";
import { type Handles, markApplied, NAMESPACE, propertyBaseName } from "./read.ts";

export interface ApplyOptions {
  overwriteConflicts: boolean;
  /** Icon components by `id/style/weight`, imported from the library or created from SVG. */
  icons: Map<string, ComponentNode>;
  /** Where new component sets go. Defaults to the "Components" page, or the current page. */
  page?: PageNode;
}

class Applier {
  readonly errors: string[] = [];
  applied = 0;
  skippedConflicts = 0;
  private readonly status = new Map<string, Change["status"]>();
  private readonly propertyNames = new Map<string, string>();
  private readonly plan: SyncPlan;
  private readonly handles: Handles;
  private readonly options: ApplyOptions;

  constructor(plan: SyncPlan, changes: Change[], handles: Handles, options: ApplyOptions) {
    this.plan = plan;
    this.handles = handles;
    this.options = options;
    for (const change of changes) this.status.set(change.id, change.status);
  }

  /** Whether an object needs writing. Conflicts are written only when the designer chose to. */
  private shouldWrite(id: string): boolean {
    const status = this.status.get(id) ?? "create";
    if (status === "unchanged") return false;
    if (status === "conflict" && !this.options.overwriteConflicts) {
      this.skippedConflicts += 1;
      return false;
    }
    this.applied += 1;
    return true;
  }

  private variable(path: string): Variable {
    const variable = this.handles.variables.get(path);
    if (!variable) throw new Error(`Variable for token "${path}" doesn't exist.`);
    return variable;
  }

  // Variables

  applyVariables(): void {
    for (const collectionPlan of this.plan.collections) {
      let collection = this.handles.collections.get(collectionPlan.id);
      const write = this.shouldWrite(collectionPlan.id);
      if (!collection) {
        collection = figma.variables.createVariableCollection(collectionPlan.name);
        const [first] = collection.modes;
        if (first && collectionPlan.modes[0])
          collection.renameMode(first.modeId, collectionPlan.modes[0]);
        this.handles.collections.set(collectionPlan.id, collection);
      }
      if (write) {
        collection.name = collectionPlan.name;
        for (const mode of collectionPlan.modes) {
          if (!collection.modes.some((existing) => existing.name === mode))
            collection.addMode(mode);
        }
        markApplied(collection, collectionPlan.id, collectionState(collectionPlan));
      }
      for (const variablePlan of collectionPlan.variables) {
        if (!this.handles.variables.has(variablePlan.path)) {
          const variable = figma.variables.createVariable(
            variablePlan.name,
            collection,
            variablePlan.type,
          );
          variable.setSharedPluginData(NAMESPACE, "id", variablePlan.path);
          this.handles.variables.set(variablePlan.path, variable);
          this.handles.pathOfVariable.set(variable.id, variablePlan.path);
        }
      }
    }
    // Values in a second pass, so aliases can point at variables created above.
    for (const collectionPlan of this.plan.collections) {
      const collection = this.handles.collections.get(collectionPlan.id);
      if (!collection) continue;
      for (const variablePlan of collectionPlan.variables) {
        if (this.shouldWrite(variablePlan.path)) this.writeVariable(variablePlan, collection);
      }
    }
  }

  private writeVariable(plan: VariablePlan, collection: VariableCollection): void {
    const variable = this.variable(plan.path);
    if (variable.resolvedType !== plan.type) {
      this.errors.push(
        `${plan.path}: type changed from ${variable.resolvedType} to ${plan.type}. Delete the variable in Figma and sync again.`,
      );
      return;
    }
    variable.name = plan.name;
    variable.description = plan.description;
    variable.hiddenFromPublishing = plan.hiddenFromPublishing;
    variable.scopes = plan.scopes as VariableScope[];
    variable.setVariableCodeSyntax("WEB", plan.codeSyntax);
    for (const [modeName, value] of Object.entries(plan.values)) {
      const mode = collection.modes.find((candidate) => candidate.name === modeName);
      if (!mode) continue;
      const figmaValue =
        typeof value === "object" && "alias" in value
          ? figma.variables.createVariableAlias(this.variable(value.alias))
          : value;
      variable.setValueForMode(mode.modeId, figmaValue);
    }
    markApplied(variable, plan.path, variableState(plan));
  }

  // Shared node helpers

  private bind(
    node: SceneNode,
    field: VariableBindableNodeField | VariableBindableTextField,
    value: Value,
    set: (n: number) => void,
  ): void {
    if ("variable" in value) {
      node.setBoundVariable(field, this.variable(value.variable));
    } else {
      node.setBoundVariable(field, null);
      set(value.value);
    }
  }

  /** Binds a node's fills or strokes to a color variable, writing only when they aren't current. */
  private paint(node: SceneNode, field: "fills" | "strokes", path: string | null): void {
    const target = node as SceneNode & Record<"fills" | "strokes", readonly Paint[] | symbol>;
    const current = target[field];
    if (!path) {
      if (Array.isArray(current) && current.length === 0) return;
      target[field] = [];
      return;
    }
    const variable = this.variable(path);
    if (Array.isArray(current) && current.length === 1) {
      const [existing] = current as readonly Paint[];
      if (existing && isCurrentPaint(existing, variable, node)) return;
    }
    const paint: SolidPaint = { type: "SOLID", ...resolvePaint(variable, node) };
    target[field] = [figma.variables.setBoundVariableForPaint(paint, "color", variable)];
  }

  private visibility(node: SceneNode, visible: Visibility): void {
    const references = { ...(node.componentPropertyReferences ?? {}) };
    if (typeof visible === "boolean") {
      delete references.visible;
      node.componentPropertyReferences = references;
      node.visible = visible;
      return;
    }
    const name = this.propertyNames.get(visible.property);
    if (!name) throw new Error(`Component property "${visible.property}" doesn't exist.`);
    node.componentPropertyReferences = { ...references, visible: name };
  }

  private sizing(
    node: FrameNode | ComponentNode,
    axis: "horizontal" | "vertical",
    sizing: Sizing,
  ): void {
    const key = axis === "horizontal" ? "layoutSizingHorizontal" : "layoutSizingVertical";
    if (sizing === "hug") node[key] = "HUG";
    else if (sizing === "fill") node[key] = "FILL";
    else {
      node[key] = "FIXED";
      this.bind(node, axis === "horizontal" ? "width" : "height", sizing.fixed, (n) =>
        axis === "horizontal" ? node.resize(n, node.height) : node.resize(node.width, n),
      );
    }
  }

  private writeFrame(node: FrameNode | ComponentNode, props: FrameProps): void {
    node.name = props.name;
    node.layoutMode = props.direction;
    node.primaryAxisAlignItems = props.primaryAlign;
    node.counterAxisAlignItems = props.counterAlign;
    this.bind(node, "itemSpacing", props.gap, (n) => {
      node.itemSpacing = n;
    });
    this.bind(node, "paddingLeft", props.paddingX, (n) => {
      node.paddingLeft = n;
    });
    this.bind(node, "paddingRight", props.paddingX, (n) => {
      node.paddingRight = n;
    });
    this.bind(node, "paddingTop", props.paddingY, (n) => {
      node.paddingTop = n;
    });
    this.bind(node, "paddingBottom", props.paddingY, (n) => {
      node.paddingBottom = n;
    });
    this.sizing(node, "horizontal", props.width);
    this.sizing(node, "vertical", props.height);
    for (const limit of SIZE_LIMITS) {
      const value = props[limit];
      if (value) {
        this.bind(node, limit, value, (n) => {
          node[limit] = n;
        });
      } else if (node[limit] !== null) {
        if (node.boundVariables?.[limit]) node.setBoundVariable(limit, null);
        node[limit] = null;
      }
    }
    this.paint(node, "fills", props.fill);
    if (props.stroke) {
      this.paint(node, "strokes", props.stroke.color);
      node.strokeAlign = "INSIDE";
      this.bind(node, "strokeWeight", props.stroke.weight, (n) => {
        node.strokeWeight = n;
      });
    } else {
      this.paint(node, "strokes", null);
    }
    this.bind(node, "cornerRadius", props.radius, (n) => {
      node.cornerRadius = n;
    });
    if (node.type === "FRAME") this.visibility(node, props.visible);
  }

  private writeText(node: TextNode, props: TextProps): void {
    node.name = props.name;
    node.fontName = { family: props.fontFamily, style: props.fontStyle };
    node.textAutoResize = "WIDTH_AND_HEIGHT";
    if (node.characters !== props.characters.default) node.characters = props.characters.default;
    this.bind(node, "fontSize", props.fontSize, (n) => {
      node.fontSize = n;
    });
    this.bind(node, "lineHeight", props.lineHeight, (n) => {
      node.lineHeight = { unit: "PIXELS", value: n };
    });
    this.paint(node, "fills", props.fill);
    const name = this.propertyNames.get(props.characters.property);
    if (!name) throw new Error(`Component property "${props.characters.property}" doesn't exist.`);
    node.componentPropertyReferences = {
      ...(node.componentPropertyReferences ?? {}),
      characters: name,
    };
    this.visibility(node, props.visible);
  }

  private iconComponent(icon: IconIdentity): ComponentNode {
    const component = this.options.icons.get(iconVariantId(icon));
    if (!component)
      throw new Error(`Icon "${icon.id}" (${icon.style}, ${icon.weight}) isn't available.`);
    return component;
  }

  private async writeIcon(node: InstanceNode, props: IconProps): Promise<void> {
    node.name = props.name;
    const component = this.iconComponent(props.icon);
    const main = await node.getMainComponentAsync();
    if (main?.id !== component.id) node.swapComponent(component);
    // Library icons lock their aspect ratio, and binding one axis of a locked node unbinds the other.
    if (node.targetAspectRatio) node.unlockAspectRatio();
    this.bind(node, "width", props.size, (n) => node.resize(n, node.height));
    this.bind(node, "height", props.size, (n) => node.resize(node.width, n));
    if (props.color) {
      for (const child of node.findAll((candidate) => "fills" in candidate)) {
        const fills = (child as SceneNode & MinimalFillsMixin).fills;
        if (Array.isArray(fills) && fills.length > 0) this.paint(child, "fills", props.color);
      }
    }
    const references = { ...(node.componentPropertyReferences ?? {}) };
    if (props.swap) {
      const name = this.propertyNames.get(props.swap);
      if (!name) throw new Error(`Component property "${props.swap}" doesn't exist.`);
      references.mainComponent = name;
    } else {
      delete references.mainComponent;
    }
    node.componentPropertyReferences = references;
    this.visibility(node, props.visible);
  }

  private create(plan: NodePlan): SceneNode {
    switch (plan.props.kind) {
      case "frame": {
        const frame = figma.createFrame();
        frame.fills = [];
        return frame;
      }
      case "text":
        return figma.createText();
      case "icon":
        return this.iconComponent(plan.props.icon).createInstance();
    }
  }

  private async writeNode(node: SceneNode, plan: NodePlan): Promise<void> {
    if (plan.props.kind === "frame" && (node.type === "FRAME" || node.type === "COMPONENT")) {
      this.writeFrame(node, plan.props);
    } else if (plan.props.kind === "text" && node.type === "TEXT") {
      this.writeText(node, plan.props);
    } else if (plan.props.kind === "icon" && node.type === "INSTANCE") {
      await this.writeIcon(node, plan.props);
    } else {
      throw new Error(
        `${plan.id} is a ${node.type} in Figma but the plan expects a ${plan.props.kind}.`,
      );
    }
    markApplied(node, plan.id, plan.props);
  }

  /** Creates missing nodes, writes changed ones and keeps children in plan order. */
  private async syncTree(node: SceneNode, plan: NodePlan): Promise<void> {
    if (this.shouldWrite(plan.id)) await this.writeNode(node, plan);
    if (!("children" in node)) return;
    const parent = node as FrameNode | ComponentNode;
    for (const [index, childPlan] of plan.children.entries()) {
      let child = this.handles.nodes.get(childPlan.id);
      if (!child) {
        child = this.create(childPlan);
        this.handles.nodes.set(childPlan.id, child);
        this.status.set(childPlan.id, "create");
      }
      if (parent.children[index] !== child) parent.insertChild(index, child);
      await this.syncTree(child, childPlan);
    }
  }

  // Component sets

  private ensureProperties(set: ComponentSetNode, plan: ComponentSetPlan): void {
    const existing = new Map(
      Object.keys(set.componentPropertyDefinitions).map((name) => [propertyBaseName(name), name]),
    );
    for (const property of plan.properties) {
      if (property.type === "VARIANT") continue;
      const defaultValue =
        property.type === "INSTANCE_SWAP"
          ? this.iconComponent({ id: property.default.icon, ...this.defaultIconStyle() }).id
          : property.default;
      const current = existing.get(property.name);
      if (current) {
        const unchanged = set.componentPropertyDefinitions[current]?.defaultValue === defaultValue;
        this.propertyNames.set(
          property.name,
          unchanged ? current : set.editComponentProperty(current, { defaultValue }),
        );
      } else {
        this.propertyNames.set(
          property.name,
          set.addComponentProperty(property.name, property.type, defaultValue),
        );
      }
    }
  }

  private defaultIconStyle(): { style: string; weight: string } {
    const first = this.plan.icons[0];
    return { style: first?.style ?? "line", weight: first?.weight ?? "regular" };
  }

  private targetPage(): PageNode {
    return (
      this.options.page ??
      figma.root.children.find((page) => page.name === "Components") ??
      figma.currentPage
    );
  }

  async applyComponentSet(plan: ComponentSetPlan): Promise<void> {
    let set = this.handles.componentSets.get(plan.id);
    const components: ComponentNode[] = [];
    let addedVariants = false;
    for (const variant of plan.variants) {
      let component = this.handles.nodes.get(variant.root.id);
      if (!component) {
        component = figma.createComponent();
        component.fills = [];
        this.handles.nodes.set(variant.root.id, component);
        this.status.set(variant.root.id, "create");
        if (set) set.appendChild(component);
        addedVariants = true;
      }
      if (component.type !== "COMPONENT") throw new Error(`${variant.root.id} isn't a component.`);
      component.name = variant.name;
      components.push(component);
    }
    const created = !set;
    if (!set) {
      const page = this.targetPage();
      await page.loadAsync();
      set = figma.combineAsVariants(components, page);
      placeBelowContent(set, page);
      this.handles.componentSets.set(plan.id, set);
      this.status.set(plan.id, "create");
    }
    if (this.shouldWrite(plan.id)) {
      set.name = plan.name;
      set.description = plan.description;
    }
    // Properties must exist before nodes reference them, so they're ensured on every sync.
    this.ensureProperties(set, plan);
    for (const [index, variant] of plan.variants.entries()) {
      const component = components[index];
      if (component) await this.syncTree(component, variant.root);
    }
    if (created || addedVariants) layoutVariants(set, plan, components);
    markApplied(set, plan.id, componentSetState(plan));
  }
}

/**
 * Places variants in a grid: one column per value of the last variant property (the state), one
 * row per combination of the others. Positions come from variant values, so variants added later
 * land in their own cell.
 */
function layoutVariants(
  set: ComponentSetNode,
  plan: ComponentSetPlan,
  components: ComponentNode[],
): void {
  const gap = 24;
  const variantProperties = plan.properties.filter((property) => property.type === "VARIANT");
  const column = variantProperties[variantProperties.length - 1];
  const columnValues = column?.type === "VARIANT" ? column.values : [];
  const rowKey = (values: Record<string, string>) =>
    variantProperties
      .filter((property) => property !== column)
      .map((property) => values[property.name])
      .join(",");
  const rows = [...new Set(plan.variants.map((variant) => rowKey(variant.values)))];
  const columnCount = Math.max(columnValues.length, 1);
  const columnWidth = Math.max(...components.map((component) => component.width)) + gap * 2;
  const rowHeight = Math.max(...components.map((component) => component.height)) + gap;
  plan.variants.forEach((variant, index) => {
    const component = components[index];
    if (!component) return;
    const columnIndex = Math.max(columnValues.indexOf(variant.values[column?.name ?? ""] ?? ""), 0);
    component.x = gap + columnIndex * columnWidth;
    component.y = gap + rows.indexOf(rowKey(variant.values)) * rowHeight;
  });
  set.resizeWithoutConstraints(
    gap + columnCount * columnWidth,
    gap + rows.length * rowHeight + gap,
  );
}

/** Moves a new component set below everything else on its page, so sets never overlap. */
function placeBelowContent(set: ComponentSetNode, page: PageNode): void {
  const others = page.children.filter((child) => child !== set);
  if (others.length === 0) return;
  set.x = Math.min(...others.map((child) => child.x));
  set.y = Math.max(...others.map((child) => child.y + child.height)) + 120;
}

/**
 * Removes Engine objects by id, and returns how many went. Only the topmost of nested nodes is
 * removed: Figma refuses to remove a node whose ancestor is already gone, and doesn't mark it as
 * removed. Variables go before their collections.
 */
export function removeObjects(
  ids: readonly string[],
  handles: Handles,
): { removed: number; errors: string[] } {
  const errors: string[] = [];
  const remove = (id: string, describe: string, target: { remove(): void }): boolean => {
    try {
      target.remove();
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`Couldn't remove ${id} (${describe}): ${message}`);
      return false;
    }
  };

  const nodes = ids.flatMap((id): [string, SceneNode][] => {
    const node = handles.componentSets.get(id) ?? handles.nodes.get(id);
    return node && !node.removed ? [[id, node]] : [];
  });
  const targets = new Set(nodes.map(([, node]) => node.id));
  const topmost = (node: BaseNode): BaseNode => {
    let top = node;
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (targets.has(parent.id)) top = parent;
    }
    return top;
  };
  const gone = new Set<string>();
  for (const [id, node] of nodes) {
    if (topmost(node) !== node) continue;
    if (remove(id, `${node.type} in ${node.parent?.type ?? "nothing"}`, node)) gone.add(node.id);
  }
  let removed = nodes.filter(([, node]) => gone.has(topmost(node).id)).length;

  for (const id of ids) {
    const variable = handles.variables.get(id);
    if (variable && remove(id, "variable", variable)) removed += 1;
  }
  for (const id of ids) {
    const collection = handles.collections.get(id);
    if (collection && remove(id, "collection", collection)) removed += 1;
  }
  return { removed, errors };
}

export async function applySync(
  plan: SyncPlan,
  changes: Change[],
  handles: Handles,
  options: ApplyOptions,
): Promise<{ applied: number; skippedConflicts: number; errors: string[] }> {
  const applier = new Applier(plan, changes, handles, options);
  applier.applyVariables();
  const fonts = new Map<string, FontName>();
  for (const set of plan.componentSets) {
    for (const variant of set.variants) {
      for (const node of flattenNodes(variant.root)) {
        if (node.props.kind === "text") {
          const font = { family: node.props.fontFamily, style: node.props.fontStyle };
          fonts.set(`${font.family}/${font.style}`, font);
        }
      }
    }
  }
  for (const font of fonts.values()) await figma.loadFontAsync(font);
  for (const set of plan.componentSets) await applier.applyComponentSet(set);
  return {
    applied: applier.applied,
    skippedConflicts: applier.skippedConflicts,
    errors: applier.errors,
  };
}
