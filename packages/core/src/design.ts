import type { TokenRef } from "@uiuxengine/tokens";
import type { IconRef } from "./icon.ts";

export type { TokenRef };

/** A length: a token binding, or a literal number of pixels. */
export type Dimension = TokenRef | number;

/** How a node sizes along an axis. Maps to Figma's hug, fill and fixed sizing. */
export type Sizing = "hug" | "fill" | { fixed: Dimension };

export interface Padding {
  x?: Dimension;
  y?: Dimension;
}

export interface Layout {
  direction: "horizontal" | "vertical";
  /** Cross-axis alignment of children. Defaults to `start`; children that fill stretch. */
  align?: "start" | "center" | "end";
  /** Main-axis distribution of children. Defaults to `start`. */
  justify?: "start" | "center" | "end" | "space-between";
  gap?: Dimension;
  padding?: Padding;
  width?: Sizing;
  height?: Sizing;
  minWidth?: Dimension;
  maxWidth?: Dimension;
  minHeight?: Dimension;
  maxHeight?: Dimension;
}

export interface Stroke {
  color: TokenRef;
  width: Dimension;
}

export interface FrameStyle {
  fill?: TokenRef;
  /** Drawn inside the frame, so it never changes the frame's size. */
  stroke?: Stroke | "none";
  radius?: Dimension;
  /** Color inherited by text and icons inside the frame. */
  foreground?: TokenRef;
}

export interface TextStyle {
  fontFamily?: TokenRef;
  fontSize?: Dimension;
  lineHeight?: Dimension;
  fontWeight?: TokenRef | number;
  /** Defaults to the nearest foreground. */
  color?: TokenRef;
}

export interface IconStyle {
  size?: Dimension;
  /** Defaults to the nearest foreground. */
  color?: TokenRef;
}

/** Shows a node only when the condition holds. All conditions in a list must hold. */
export type VisibilityCondition =
  | { prop: string; present: boolean }
  | { prop: string; equals: string | boolean };

interface NodeBase {
  /** Stable identity. Appears as `data-part` in the DOM and as plugin data in Figma. */
  id: string;
  visibleWhen?: readonly VisibilityCondition[];
}

export interface FrameNode extends NodeBase {
  kind: "frame";
  /** Renders inline (`inline-flex`) rather than as a block. */
  inline?: boolean;
  layout: Layout;
  style?: FrameStyle;
  children: readonly DesignNode[];
}

export interface TextNode extends NodeBase {
  kind: "text";
  /** The text prop that provides the content. */
  content: { prop: string };
  /** Text shown in design tools when the prop has no value. */
  placeholder: string;
  style: TextStyle;
}

export interface IconNode extends NodeBase {
  kind: "icon";
  /** Either an icon slot of the contract, or a fixed icon. */
  source: { slot: string } | { icon: IconRef };
  /** Icon shown in design tools for a slot without a value. */
  placeholder?: IconRef;
  style: IconStyle;
}

export type DesignNode = FrameNode | TextNode | IconNode;

export type StateDef =
  | { kind: "default" }
  | { kind: "interaction"; interaction: "hover" | "pressed" }
  | { kind: "prop"; prop: string };

export interface RuleCondition {
  /** Enum prop values that must match. */
  props?: Readonly<Record<string, string>>;
  /** The state that must be active. Rules without a state apply in every state. */
  state?: string;
  /** Props or slots that must be absent. */
  absent?: readonly string[];
}

export interface PartOverride {
  layout?: Partial<Layout>;
  style?: Partial<FrameStyle & TextStyle & IconStyle>;
}

export interface Rule {
  /** Stable identity, used in reports. */
  id: string;
  when: RuleCondition;
  /** Overrides keyed by part id. */
  set: Readonly<Record<string, PartOverride>>;
}

export interface DesignDefinition {
  /** The contract id this design belongs to. */
  component: string;
  /** Enum props that become variant axes (Figma VARIANT properties). */
  axes: readonly string[];
  /** Visual states, in order. The first must be `{ kind: "default" }`. */
  states: Readonly<Record<string, StateDef>>;
  root: FrameNode;
  /** Ordered overrides. Later rules win. */
  rules: readonly Rule[];
}

/** Declares a design definition. The definition is plain data and is returned unchanged. */
export function defineDesign<const D extends DesignDefinition>(design: D): D {
  return design;
}

/** Visits every node of a design, parents before children. */
export function walkDesign(
  node: DesignNode,
  visit: (node: DesignNode, parent: FrameNode | undefined) => void,
  parent?: FrameNode,
): void {
  visit(node, parent);
  if (node.kind === "frame") for (const child of node.children) walkDesign(child, visit, node);
}

export function findNode(design: DesignDefinition, id: string): DesignNode | undefined {
  let found: DesignNode | undefined;
  walkDesign(design.root, (node) => {
    if (node.id === id) found = node;
  });
  return found;
}

export function isTokenRef(value: unknown): value is TokenRef {
  return (
    typeof value === "object" && value !== null && typeof (value as TokenRef).token === "string"
  );
}
