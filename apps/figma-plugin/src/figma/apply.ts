import { stableStringify } from "@uiuxengine/core";
import {
  type Change,
  type ComponentPropertyPlan,
  type ComponentSetPlan,
  collectionState,
  componentSetState,
  type EffectStylePlan,
  type FrameProps,
  flattenNodes,
  type IconIdentity,
  type IconProps,
  type InstanceProps,
  iconVariantId,
  type NodePlan,
  propertyKey,
  type RingProps,
  SIZE_LIMITS,
  type Sizing,
  type SyncPlan,
  styleState,
  type TextProps,
  type TextStylePlan,
  type Value,
  type VariablePlan,
  type Visibility,
  variableState,
} from "../plan/index.ts";
import { isCurrentPaint, resolvePaint } from "./paint.ts";
import {
  engineId,
  type Handles,
  markApplied,
  markId,
  NAMESPACE,
  overlayBox,
  propertyBaseName,
  propertyKeyOf,
  type References,
  referencesOf,
  separatedPositions,
  slotFields,
  slotSettingsOf,
  writePropertyKeys,
} from "./read.ts";

const PROPERTY_TYPES: Record<ComponentPropertyType, string> = {
  BOOLEAN: "a boolean",
  TEXT: "a text",
  INSTANCE_SWAP: "an instance swap",
  VARIANT: "a variant",
  SLOT: "a slot",
};

/** Figma refuses any write of references to a layer inside a slot, even one that changes nothing. */
function setReferences(node: SceneNode, references: References): void {
  if (stableStringify(references) === stableStringify(referencesOf(node))) return;
  node.componentPropertyReferences = references;
}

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

  private willWrite(id: string): boolean {
    const status = this.status.get(id) ?? "create";
    return status !== "unchanged" && (status !== "conflict" || this.options.overwriteConflicts);
  }

  /** Whether an object needs writing, counted. Conflicts are written only when the designer chose to. */
  private shouldWrite(id: string): boolean {
    if (this.willWrite(id)) {
      this.applied += 1;
      return true;
    }
    if (this.status.get(id) === "conflict") this.skippedConflicts += 1;
    return false;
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
    // Names are unique in a collection, so renamed variables move aside first and two can swap.
    for (const collectionPlan of this.plan.collections) {
      for (const variablePlan of collectionPlan.variables) {
        const variable = this.handles.variables.get(variablePlan.path);
        if (
          variable &&
          variable.name !== variablePlan.name &&
          variable.resolvedType === variablePlan.type &&
          this.willWrite(variablePlan.path)
        ) {
          variable.name = `renaming/${variablePlan.name}`;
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

  // Styles

  applyStyles(): void {
    for (const plan of this.plan.styles) {
      let style = this.handles.styles.get(plan.id);
      if (style && style.type !== plan.type) {
        this.errors.push(
          `${plan.id}: style type changed from ${style.type} to ${plan.type}. Delete the style in Figma and sync again.`,
        );
        continue;
      }
      if (!style) {
        style = plan.type === "TEXT" ? figma.createTextStyle() : figma.createEffectStyle();
        style.setSharedPluginData(NAMESPACE, "id", plan.id);
        this.handles.styles.set(plan.id, style);
        this.handles.idOfStyle.set(style.id, plan.id);
      }
      if (!this.shouldWrite(plan.id)) continue;
      style.name = plan.name;
      style.description = plan.description;
      if (plan.type === "TEXT" && style.type === "TEXT") this.writeTextStyle(style, plan);
      if (plan.type === "EFFECT" && style.type === "EFFECT") this.writeEffectStyle(style, plan);
      markApplied(style, plan.id, styleState(plan));
    }
  }

  private writeTextStyle(style: TextStyle, plan: TextStylePlan): void {
    const { literal } = plan;
    style.fontName = { family: literal.fontFamily, style: literal.fontStyle };
    style.fontSize = literal.fontSize;
    style.lineHeight = { unit: "PIXELS", value: literal.lineHeight };
    style.setBoundVariable("fontFamily", this.variable(plan.fontFamily));
    style.setBoundVariable("fontWeight", this.variable(plan.fontWeight));
    style.setBoundVariable("fontSize", this.variable(plan.fontSize));
    style.setBoundVariable("lineHeight", this.variable(plan.lineHeight));
    style.textDecoration = plan.underline ? "UNDERLINE" : "NONE";
  }

  private writeEffectStyle(style: EffectStyle, plan: EffectStylePlan): void {
    const effects = plan.layers.map((layer, index) => {
      const literal = plan.literal[index];
      if (!literal) throw new Error(`${plan.id} has no values for layer ${index}.`);
      let effect: Effect = {
        type: "DROP_SHADOW",
        color: literal.color,
        offset: { x: literal.offsetX, y: literal.offsetY },
        radius: literal.blur,
        spread: literal.spread,
        visible: true,
        blendMode: "NORMAL",
        showShadowBehindNode: false,
      };
      const fields: [VariableBindableEffectField, string][] = [
        ["color", layer.color],
        ["offsetX", layer.offsetX],
        ["offsetY", layer.offsetY],
        ["radius", layer.blur],
        ["spread", layer.spread],
      ];
      const literalEffect = effect;
      for (const [field, path] of fields) {
        effect = figma.variables.setBoundVariableForEffect(effect, field, this.variable(path));
      }
      return { literal: literalEffect, bound: effect };
    });
    // The binding helper zeroes the bound numbers, and Figma resolves them again only when a binding
    // is added, not when an effect is rewritten with the same binding. Writing the values unbound
    // first makes every binding new.
    style.effects = effects.map(({ literal }) => literal);
    style.effects = effects.map(({ bound }) => bound);
  }

  private style(id: string): TextStyle | EffectStyle {
    const style = this.handles.styles.get(id);
    if (!style) throw new Error(`Style "${id}" doesn't exist.`);
    return style;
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
    const references = referencesOf(node);
    if (typeof visible === "boolean") {
      delete references.visible;
      setReferences(node, references);
      node.visible = visible;
      return;
    }
    const name = this.propertyNames.get(visible.property);
    if (!name) throw new Error(`Component property "${visible.property}" doesn't exist.`);
    setReferences(node, { ...references, visible: name });
  }

  private sizing(
    node: FrameNode | ComponentNode | SlotNode,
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

  private async writeFrame(
    node: FrameNode | ComponentNode | SlotNode,
    props: FrameProps,
  ): Promise<void> {
    node.name = props.name;
    node.layoutMode = props.direction;
    node.primaryAxisAlignItems = props.primaryAlign;
    node.counterAxisAlignItems = props.counterAlign;
    this.bind(node, "itemSpacing", props.gap, (n) => {
      node.itemSpacing = n;
    });
    this.bind(node, "paddingLeft", props.paddingLeft, (n) => {
      node.paddingLeft = n;
    });
    this.bind(node, "paddingRight", props.paddingRight, (n) => {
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
    // A stroke takes no space, as the inset box-shadow it is in CSS, so a wider one moves nothing.
    if (node.strokesIncludedInLayout) node.strokesIncludedInLayout = false;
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
    if (props.shadow) {
      const style = this.style(props.shadow);
      if (node.effectStyleId !== style.id) await node.setEffectStyleIdAsync(style.id);
    } else {
      if (node.effectStyleId) await node.setEffectStyleIdAsync("");
      if (node.effects.length > 0) node.effects = [];
    }
    if (props.scroll) {
      node.clipsContent = true;
      node.overflowDirection = "VERTICAL";
    } else if (node.overflowDirection !== "NONE") {
      node.overflowDirection = "NONE";
    }
    if (node.type === "FRAME" || node.type === "SLOT") {
      if (props.overlay) {
        const parent = node.parent;
        if (parent && "clipsContent" in parent) parent.clipsContent = false;
        node.layoutPositioning = "ABSOLUTE";
      } else if (node.layoutPositioning === "ABSOLUTE") {
        node.layoutPositioning = "AUTO";
      }
      this.visibility(node, props.visible);
      this.slotContent(node, props.slot);
    }
  }

  /** Points a slot node at its SLOT property, which the slots of every variant share. */
  private slotContent(node: FrameNode | SlotNode, slot: string | undefined): void {
    const references = referencesOf(node);
    if (!slot) {
      if (references.slotContentId === undefined) return;
      delete references.slotContentId;
    } else {
      const name = this.propertyNames.get(slot);
      if (!name) throw new Error(`Component property "${slot}" doesn't exist.`);
      references.slotContentId = name;
    }
    setReferences(node, references);
  }

  /** Places an overlay against its anchor, once both are laid out. */
  private placeOverlay(node: SceneNode, props: FrameProps): void {
    const { overlay } = props;
    const anchor = overlay && this.handles.nodes.get(overlay.anchor);
    if (!overlay || !anchor || node.type !== "FRAME") {
      throw new Error(`The overlay "${node.name}" has no anchor beside it.`);
    }
    if (overlay.matchWidth) {
      node.layoutSizingHorizontal = "FIXED";
      node.resize(anchor.width, node.height);
      this.sizing(node, "vertical", props.height);
    }
    const box = overlayBox(anchor, node, overlay);
    node.x = box.x;
    node.y = box.y;
  }

  /** The ring layer: absolutely positioned around its frame, which mustn't clip it. */
  private writeRing(node: FrameNode, props: RingProps): void {
    const frame = node.parent;
    if (!frame || (frame.type !== "FRAME" && frame.type !== "COMPONENT")) {
      throw new Error(`The focus ring "${node.name}" isn't inside a frame.`);
    }
    node.name = props.name;
    this.visibility(node, props.visible);
    frame.clipsContent = false;
    node.layoutPositioning = "ABSOLUTE";
    node.constraints = { horizontal: "STRETCH", vertical: "STRETCH" };
    node.resize(frame.width + props.offset * 2, frame.height + props.offset * 2);
    node.x = -props.offset;
    node.y = -props.offset;
    node.fills = [];
    this.paint(node, "strokes", props.color);
    node.strokeAlign = "OUTSIDE";
    this.bind(node, "strokeWeight", props.width, (n) => {
      node.strokeWeight = n;
    });
    node.cornerRadius = props.radius;
  }

  private async writeText(node: TextNode, props: TextProps): Promise<void> {
    node.name = props.name;
    if (props.textStyle) {
      // Node bindings would override the style's.
      for (const field of ["fontSize", "lineHeight"] as const) {
        if (node.boundVariables?.[field]) node.setBoundVariable(field, null);
      }
      const style = this.style(props.textStyle);
      if (node.textStyleId !== style.id) await node.setTextStyleIdAsync(style.id);
    } else {
      if (node.textStyleId) await node.setTextStyleIdAsync("");
      node.fontName = { family: props.fontFamily ?? "Inter", style: props.fontStyle ?? "Regular" };
      this.bind(node, "fontSize", props.fontSize ?? { value: 14 }, (n) => {
        node.fontSize = n;
      });
      this.bind(node, "lineHeight", props.lineHeight ?? { value: 20 }, (n) => {
        node.lineHeight = { unit: "PIXELS", value: n };
      });
    }
    // After the font: Figma edits characters in the node's current font, which must be loaded.
    if (node.characters !== props.characters.default) node.characters = props.characters.default;
    // After the characters: Figma keeps the width it gives an empty text that fills its parent.
    this.textLayout(node, props);
    this.paint(node, "fills", props.fill);
    const name = this.propertyNames.get(props.characters.property);
    if (!name) throw new Error(`Component property "${props.characters.property}" doesn't exist.`);
    // A styled text takes its decoration from its style. Setting one on a text bound to a component
    // property sets it on every text bound to that property.
    if (!props.textStyle) {
      const decoration = props.underline ? "UNDERLINE" : "NONE";
      if (node.textDecoration !== decoration) node.textDecoration = decoration;
    }
    setReferences(node, { ...referencesOf(node), characters: name });
    this.visibility(node, props.visible);
  }

  /**
   * A text with a width gets an automatic height, then the width: setting the resize mode after
   * the sizing would reset it. Truncation goes before the line count, which needs it.
   */
  private textLayout(node: TextNode, props: TextProps): void {
    const { width } = props;
    if (width === undefined || width === "hug") {
      node.textAutoResize = "WIDTH_AND_HEIGHT";
    } else {
      node.textAutoResize = "HEIGHT";
      if (width === "fill") node.layoutSizingHorizontal = "FILL";
      else {
        node.layoutSizingHorizontal = "FIXED";
        this.bind(node, "width", width.fixed, (n) => node.resize(n, node.height));
      }
    }
    for (const limit of ["minWidth", "maxWidth"] as const) {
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
    node.textTruncation = props.maxLines === undefined ? "DISABLED" : "ENDING";
    node.maxLines = props.maxLines ?? null;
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
    this.swap(node, props.swap);
    this.visibility(node, props.visible);
  }

  private swap(node: InstanceNode, swap: string | null): void {
    const references = referencesOf(node);
    if (swap) {
      const name = this.propertyNames.get(swap);
      if (!name) throw new Error(`Component property "${swap}" doesn't exist.`);
      references.mainComponent = name;
    } else {
      delete references.mainComponent;
    }
    setReferences(node, references);
  }

  /** The variant root of another Engine component, which the plan applies first. */
  private engineComponent(id: string): ComponentNode {
    const component = this.handles.nodes.get(id);
    if (component?.type !== "COMPONENT") throw new Error(`Component "${id}" doesn't exist.`);
    return component;
  }

  /** A slot's items are layers of the placed instance, edited there, so they aren't exposed. */
  private async writeInstance(
    node: InstanceNode,
    props: InstanceProps,
    inSlot: boolean,
  ): Promise<void> {
    node.name = props.name;
    const component = this.engineComponent(props.component);
    const main = await node.getMainComponentAsync();
    if (main?.id !== component.id) node.swapComponent(component);
    const set = component.parent?.type === "COMPONENT_SET" ? component.parent : undefined;
    if (set) {
      const keyOf = propertyKeyOf(set);
      const names = new Map(
        Object.keys(set.componentPropertyDefinitions).map((name) => [keyOf(name), name]),
      );
      const values: Record<string, string | boolean> = {};
      for (const [key, value] of Object.entries(props.overrides)) {
        const name = names.get(key);
        if (!name) throw new Error(`"${props.component}" has no property "${key}".`);
        values[name] = value;
      }
      await loadInstanceFonts(node);
      node.setProperties(values);
    }
    this.instanceSizing(node, component, "horizontal", props.width);
    this.instanceSizing(node, component, "vertical", props.height);
    this.swap(node, props.swap);
    this.visibility(node, props.visible);
    if (!inSlot && !node.isExposedInstance) node.isExposedInstance = true;
  }

  /**
   * `hug` keeps the child's own size: its sizing if it hugs, else its fixed size, bound to the same
   * variable as the child's so it follows every mode. A resize to the child's number would freeze
   * the instance at the size of the mode it was synced in.
   */
  private instanceSizing(
    node: InstanceNode,
    component: ComponentNode,
    axis: "horizontal" | "vertical",
    sizing: Sizing,
  ): void {
    const key = axis === "horizontal" ? "layoutSizingHorizontal" : "layoutSizingVertical";
    const field = axis === "horizontal" ? "width" : "height";
    if (sizing === "fill") {
      node[key] = "FILL";
    } else if (sizing === "hug") {
      const own = component.boundVariables?.[field];
      const path = own && this.handles.pathOfVariable.get(own.id);
      if (component[key] === "HUG") {
        if (node.boundVariables?.[field]) node.setBoundVariable(field, null);
        node[key] = "HUG";
      } else if (path) {
        node[key] = "FIXED";
        if (node.boundVariables?.[field]?.id !== own?.id) {
          node.setBoundVariable(field, this.variable(path));
        }
      } else {
        if (node.boundVariables?.[field]) node.setBoundVariable(field, null);
        node[key] = "FIXED";
        if (Math.abs(node[field] - component[field]) >= 0.01) {
          if (axis === "horizontal") node.resize(component.width, node.height);
          else node.resize(node.width, component.height);
        }
      }
    } else {
      node[key] = "FIXED";
      this.bind(node, field, sizing.fixed, (n) =>
        axis === "horizontal" ? node.resize(n, node.height) : node.resize(node.width, n),
      );
    }
  }

  private create(plan: NodePlan, owner: ComponentNode): SceneNode {
    switch (plan.props.kind) {
      case "frame": {
        const frame = plan.props.slot
          ? this.createSlot(owner, plan.props.slot)
          : figma.createFrame();
        frame.fills = [];
        return frame;
      }
      case "text":
        return figma.createText();
      case "icon":
        return this.iconComponent(plan.props.icon).createInstance();
      case "instance":
        return this.engineComponent(plan.props.component).createInstance();
      case "ring":
        return figma.createFrame();
    }
  }

  /**
   * A frame that a SLOT property merely references turns, later and on its own, into a slot with a
   * property of its own. A slot made by `createSlot` and pointed at the set's property stays one,
   * once the property `createSlot` adds is gone.
   */
  private createSlot(owner: ComponentNode, slot: string): SlotNode {
    const name = this.propertyNames.get(slot);
    if (!name) throw new Error(`Component property "${slot}" doesn't exist.`);
    const node = owner.createSlot();
    const added = referencesOf(node).slotContentId;
    setReferences(node, { slotContentId: name });
    const set = owner.parent;
    if (added && added !== name && set?.type === "COMPONENT_SET")
      set.deleteComponentProperty(added);
    return node;
  }

  /** A node that can't become what the plan needs, such as a frame that must be a slot. */
  private replaceable(node: SceneNode, plan: NodePlan): boolean {
    return plan.props.kind === "frame" && node.type !== "COMPONENT"
      ? (node.type === "SLOT") !== Boolean(plan.props.slot)
      : false;
  }

  private async writeNode(node: SceneNode, plan: NodePlan, inSlot: boolean): Promise<void> {
    if (
      plan.props.kind === "frame" &&
      (node.type === "FRAME" || node.type === "COMPONENT" || node.type === "SLOT")
    ) {
      await this.writeFrame(node, plan.props);
    } else if (plan.props.kind === "text" && node.type === "TEXT") {
      await this.writeText(node, plan.props);
    } else if (plan.props.kind === "icon" && node.type === "INSTANCE") {
      await this.writeIcon(node, plan.props);
    } else if (plan.props.kind === "instance" && node.type === "INSTANCE") {
      await this.writeInstance(node, plan.props, inSlot);
    } else if (plan.props.kind === "ring" && node.type === "FRAME") {
      this.writeRing(node, plan.props);
    } else {
      throw new Error(
        `${plan.id} is a ${node.type} in Figma but the plan expects a ${plan.props.kind}. Delete its component set in Figma and sync again.`,
      );
    }
    markApplied(node, plan.id, plan.props);
  }

  /** Creates missing nodes, writes changed ones and keeps children in plan order. */
  private async syncTree(
    node: SceneNode,
    plan: NodePlan,
    owner: ComponentNode,
    inSlot = false,
  ): Promise<void> {
    if (this.shouldWrite(plan.id)) await this.writeNode(node, plan, inSlot);
    // An instance's layers belong to its main component.
    if (node.type === "INSTANCE" || !("children" in node)) return;
    const parent = node as FrameNode | ComponentNode | SlotNode;
    for (const [index, childPlan] of plan.children.entries()) {
      let child = this.handles.nodes.get(childPlan.id);
      if (child && this.replaceable(child, childPlan)) {
        child.remove();
        for (const { id } of flattenNodes(childPlan)) {
          if (this.handles.nodes.get(id)?.removed) this.handles.nodes.delete(id);
        }
        child = undefined;
      }
      if (!child) {
        child = this.create(childPlan, owner);
        markId(child, childPlan.id);
        this.handles.nodes.set(childPlan.id, child);
        this.status.set(childPlan.id, "create");
      }
      if (parent.children[index] !== child) parent.insertChild(index, child);
      await this.syncTree(
        child,
        childPlan,
        owner,
        plan.props.kind === "frame" && !!plan.props.slot,
      );
    }
    // An overlay follows its anchor, which can move or resize when the overlay itself is unchanged.
    for (const childPlan of plan.children) {
      const child = this.handles.nodes.get(childPlan.id);
      if (child && childPlan.props.kind === "frame" && childPlan.props.overlay) {
        const kept =
          this.status.get(childPlan.id) === "conflict" && !this.options.overwriteConflicts;
        if (!kept) this.placeOverlay(child, childPlan.props);
      }
    }
  }

  // Component sets

  /**
   * Finds each planned property by key and edits it in place, so a renamed prop keeps its Figma
   * property and with it the overrides of every instance. Renames go through temporary names
   * first, so that two properties can swap names. When the set itself is written, properties the
   * plan no longer has are deleted.
   */
  private ensureProperties(set: ComponentSetNode, plan: ComponentSetPlan, write: boolean): void {
    const keyOf = propertyKeyOf(set);
    const byKey = new Map<string, string>();
    for (const [name, definition] of Object.entries(set.componentPropertyDefinitions)) {
      const key = keyOf(name);
      if (definition.type !== "VARIANT" && !byKey.has(key)) byKey.set(key, name);
    }
    const planned = plan.properties.filter((property) => property.type !== "VARIANT");
    // Figma can't change a property's type, and its layers would need replacing. No migration.
    for (const property of planned) {
      const current = byKey.get(propertyKey(property));
      const type = current && set.componentPropertyDefinitions[current]?.type;
      if (type && type !== property.type) {
        throw new Error(
          `"${property.name}" is ${PROPERTY_TYPES[type]} property in Figma and is now ${PROPERTY_TYPES[property.type]}. Delete the "${set.name}" component set in Figma and sync again.`,
        );
      }
    }
    if (write) {
      const keys = new Set(planned.map(propertyKey));
      for (const [key, name] of byKey) {
        if (keys.has(key)) continue;
        set.deleteComponentProperty(name);
        byKey.delete(key);
      }
    }
    for (const property of planned) {
      const key = propertyKey(property);
      const current = byKey.get(key);
      if (current && propertyBaseName(current) !== property.name) {
        byKey.set(key, set.editComponentProperty(current, { name: `renaming-${property.name}` }));
      }
    }
    this.propertyNames.clear();
    for (const property of planned) {
      const key = propertyKey(property);
      if (property.type === "SLOT") {
        this.propertyNames.set(key, this.ensureSlotProperty(set, property, byKey.get(key)));
        continue;
      }
      const defaultValue =
        property.type !== "INSTANCE_SWAP"
          ? property.default
          : "icon" in property.default
            ? this.iconComponent({ id: property.default.icon, ...this.defaultIconStyle() }).id
            : this.engineComponent(property.default.component).id;
      const preferredValues =
        property.type === "INSTANCE_SWAP" && property.preferred
          ? this.preferredSets(property.preferred)
          : undefined;
      const current = byKey.get(key);
      if (!current) {
        this.propertyNames.set(
          key,
          set.addComponentProperty(
            property.name,
            property.type,
            defaultValue,
            preferredValues ? { preferredValues } : undefined,
          ),
        );
        continue;
      }
      const edits: {
        name?: string;
        defaultValue?: string | boolean;
        preferredValues?: InstanceSwapPreferredValue[];
      } = {};
      if (propertyBaseName(current) !== property.name) edits.name = property.name;
      const definition = set.componentPropertyDefinitions[current];
      if (definition?.defaultValue !== defaultValue) {
        edits.defaultValue = defaultValue;
      }
      if (
        preferredValues &&
        JSON.stringify(definition?.preferredValues ?? []) !== JSON.stringify(preferredValues)
      ) {
        edits.preferredValues = preferredValues;
      }
      this.propertyNames.set(
        key,
        Object.keys(edits).length > 0 ? set.editComponentProperty(current, edits) : current,
      );
    }
    writePropertyKeys(set, this.propertyNames);
  }

  private preferredSets(ids: readonly string[]): InstanceSwapPreferredValue[] {
    return ids.map((id) => {
      const preferred = this.handles.componentSets.get(id);
      if (!preferred) throw new Error(`Component set "${id}" doesn't exist.`);
      return { type: "COMPONENT_SET", key: preferred.key };
    });
  }

  /** Creates or edits a SLOT property, which has no default: Figma refuses to edit one. */
  private ensureSlotProperty(
    set: ComponentSetNode,
    property: Extract<ComponentPropertyPlan, { type: "SLOT" }>,
    current: string | undefined,
  ): string {
    const preferredValues = this.preferredSets(property.preferred);
    const slotSettings = slotSettingsOf(property);
    if (!current) {
      return set.addComponentProperty(property.name, "SLOT", "", {
        preferredValues,
        description: property.description,
        slotSettings,
      });
    }
    const definition = set.componentPropertyDefinitions[current];
    const edits: {
      name?: string;
      description?: string;
      preferredValues?: InstanceSwapPreferredValue[];
      slotSettings?: SlotSettings;
    } = {};
    if (propertyBaseName(current) !== property.name) edits.name = property.name;
    // A property created without a description reads back with `null`.
    if ((definition?.description ?? "") !== property.description) {
      edits.description = property.description;
    }
    if (stableStringify(definition?.preferredValues ?? []) !== stableStringify(preferredValues)) {
      edits.preferredValues = preferredValues;
    }
    if (
      stableStringify(slotSettingsOf(slotFields(definition?.slotSettings))) !==
      stableStringify(slotSettings)
    ) {
      edits.slotSettings = slotSettings;
    }
    return Object.keys(edits).length > 0 ? set.editComponentProperty(current, edits) : current;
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

  /**
   * An earlier plugin that failed partway through a set left the variants it had created without an
   * Engine id.
   * One named like a missing variant becomes it. An empty one named like a variant that exists
   * would duplicate its name, which Figma refuses, so it's removed.
   */
  private reclaimVariants(set: ComponentSetNode, plan: ComponentSetPlan): boolean {
    const byName = new Map(plan.variants.map((variant) => [variant.name, variant]));
    let reclaimed = false;
    for (const child of [...set.children]) {
      const variant = byName.get(child.name);
      if (child.type !== "COMPONENT" || engineId(child) || !variant) continue;
      if (!this.handles.nodes.has(variant.root.id)) {
        markId(child, variant.root.id);
        this.handles.nodes.set(variant.root.id, child);
        this.status.set(variant.root.id, "create");
        reclaimed = true;
      } else if (child.children.length === 0) {
        child.remove();
      }
    }
    return reclaimed;
  }

  async applyComponentSet(plan: ComponentSetPlan): Promise<void> {
    let set = this.handles.componentSets.get(plan.id);
    const components: ComponentNode[] = [];
    let addedVariants = set ? this.reclaimVariants(set, plan) : false;
    for (const variant of plan.variants) {
      let component = this.handles.nodes.get(variant.root.id);
      if (!component) {
        component = figma.createComponent();
        component.fills = [];
        markId(component, variant.root.id);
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
    const write = this.shouldWrite(plan.id);
    if (write) {
      set.name = plan.name;
      set.description = plan.description;
      this.paint(set, "fills", plan.fill ?? null);
    }
    // Properties must exist before nodes reference them, so they're ensured on every sync.
    this.ensureProperties(set, plan, write);
    for (const [index, variant] of plan.variants.entries()) {
      const component = components[index];
      if (component) await this.syncTree(component, variant.root, component);
    }
    if (created || addedVariants || !variantsFit(set, components)) {
      layoutVariants(set, plan, components);
    }
    markApplied(set, plan.id, componentSetState(plan));
  }
}

/** A variant's height, down to the bottom of an open overlay that hangs below it. */
function variantBottom(component: ComponentNode): number {
  return Math.max(
    component.height,
    ...component.children
      .filter((child) => child.visible && "layoutPositioning" in child)
      .map((child) => child.y + child.height),
  );
}

/**
 * Whether variants sit apart inside their set, overlays included. A design or token change that
 * makes them larger leaves them overlapping in the grid they were laid out in.
 */
export function variantsFit(set: ComponentSetNode, components: readonly ComponentNode[]): boolean {
  const tolerance = 0.01;
  const boxes = components.map((component) => ({
    left: component.x,
    top: component.y,
    right: component.x + component.width,
    bottom: component.y + variantBottom(component),
  }));
  const inside = boxes.every(
    (box) =>
      box.left >= -tolerance &&
      box.top >= -tolerance &&
      box.right <= set.width + tolerance &&
      box.bottom <= set.height + tolerance,
  );
  if (!inside) return false;
  return boxes.every((a, index) =>
    boxes
      .slice(index + 1)
      .every(
        (b) =>
          a.left >= b.right - tolerance ||
          b.left >= a.right - tolerance ||
          a.top >= b.bottom - tolerance ||
          b.top >= a.bottom - tolerance,
      ),
  );
}

/**
 * Places variants in a grid: one column per combination of state values, one row per combination
 * of the other variant properties. Without states, the last variant property is the columns.
 * Positions come from variant values, so variants added later land in their own cell.
 */
function layoutVariants(
  set: ComponentSetNode,
  plan: ComponentSetPlan,
  components: ComponentNode[],
): void {
  const gap = 24;
  const variantNames = plan.properties.flatMap((property) =>
    property.type === "VARIANT" ? [property.name] : [],
  );
  const last = variantNames.slice(-1);
  const columnNames = plan.columns.length > 0 ? plan.columns : last;
  const key = (names: readonly string[]) => (values: Record<string, string>) =>
    names.map((name) => values[name]).join(",");
  const columnKey = key(columnNames);
  const rowKey = key(variantNames.filter((name) => !columnNames.includes(name)));
  const columns = [...new Set(plan.variants.map((variant) => columnKey(variant.values)))];
  const rows = [...new Set(plan.variants.map((variant) => rowKey(variant.values)))];
  const columnCount = Math.max(columns.length, 1);
  const columnWidth = Math.max(...components.map((component) => component.width)) + gap * 2;
  const rowHeight = Math.max(...components.map(variantBottom)) + gap;
  plan.variants.forEach((variant, index) => {
    const component = components[index];
    if (!component) return;
    const columnIndex = Math.max(columns.indexOf(columnKey(variant.values)), 0);
    component.x = gap + columnIndex * columnWidth;
    component.y = gap + rows.indexOf(rowKey(variant.values)) * rowHeight;
  });
  set.resizeWithoutConstraints(
    gap + columnCount * columnWidth,
    gap + rows.length * rowHeight + gap,
  );
}

/** Figma edits an instance's text properties only once the fonts of its text are loaded. */
export async function loadInstanceFonts(instance: InstanceNode): Promise<void> {
  const fonts = new Map<string, FontName>();
  for (const text of instance.findAllWithCriteria({ types: ["TEXT"] })) {
    const names =
      text.fontName === figma.mixed
        ? text.getRangeAllFontNames(0, text.characters.length)
        : [text.fontName];
    for (const font of names) fonts.set(`${font.family}/${font.style}`, font);
  }
  for (const font of fonts.values()) await figma.loadFontAsync(font);
}

export function separateComponentSets(parent: ChildrenMixin): void {
  for (const [set, y] of separatedPositions(parent)) set.y = y;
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
  // Figma can't read a removed node's parent, other than a component's, so everything that
  // depends on the tree is read before anything is removed.
  const tops = nodes.map(([id, node]) => ({ id, node, top: topmost(node).id }));
  const gone = new Set<string>();
  for (const { id, node, top } of tops) {
    if (top !== node.id) continue;
    if (remove(id, `${node.type} in ${node.parent?.type ?? "nothing"}`, node)) gone.add(top);
  }
  let removed = tops.filter(({ top }) => gone.has(top)).length;

  // Styles go after the nodes that use them and before the variables they bind to.
  for (const id of ids) {
    const style = handles.styles.get(id);
    if (style && remove(id, "style", style)) removed += 1;
  }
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
  const addFont = (font: FontName) => fonts.set(`${font.family}/${font.style}`, font);
  for (const style of plan.styles) {
    if (style.type === "TEXT") {
      addFont({ family: style.literal.fontFamily, style: style.literal.fontStyle });
    }
  }
  for (const set of plan.componentSets) {
    for (const variant of set.variants) {
      for (const node of flattenNodes(variant.root)) {
        if (node.props.kind === "text" && !node.props.textStyle) {
          addFont({
            family: node.props.fontFamily ?? "Inter",
            style: node.props.fontStyle ?? "Regular",
          });
        }
      }
    }
  }
  const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));
  for (const font of fonts.values()) {
    await figma.loadFontAsync(font).catch((error: unknown) => {
      applier.errors.push(`Couldn't load ${font.family} ${font.style}: ${reason(error)}`);
    });
  }
  applier.applyStyles();
  // One set that fails doesn't stop the others. Verification reports what it left undone.
  for (const set of plan.componentSets) {
    try {
      await applier.applyComponentSet(set);
    } catch (error) {
      applier.errors.push(`${set.name}: ${reason(error)}`);
    }
  }
  const parents = new Set<ChildrenMixin>();
  for (const set of plan.componentSets) {
    const parent = handles.componentSets.get(set.id)?.parent;
    if (parent && "children" in parent) parents.add(parent);
  }
  for (const parent of parents) separateComponentSets(parent);
  return {
    applied: applier.applied,
    skippedConflicts: applier.skippedConflicts,
    errors: applier.errors,
  };
}
