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
  /** The leading side, before the first child in reading order. Overrides `x` there. */
  start?: Dimension;
  /** The trailing side. Overrides `x` there. */
  end?: Dimension;
}

export interface Layout {
  direction: "horizontal" | "vertical";
  /** Cross-axis alignment of children. Defaults to `start`; children that fill stretch. */
  align?: "start" | "center" | "end";
  /** Main-axis distribution of children. Defaults to `start`. */
  justify?: "start" | "center" | "end" | "space-between";
  /** Between children, and between rows when it wraps. */
  gap?: Dimension;
  /** Children that don't fit move to another row. Only for a horizontal frame. */
  wraps?: true;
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
  /** A shadow token. Drawn outside the frame, under the stroke. */
  shadow?: TokenRef | "none";
  /** A focus ring, drawn outside the frame without changing its size. */
  ring?: Ring | "none";
}

export interface Ring {
  color: TokenRef;
  width: Dimension;
  /** The gap between the frame and the ring. Defaults to 0. */
  offset?: Dimension;
}

export interface TextStyle {
  /** A typography token. A part that uses one sets none of the font fields. */
  typography?: TokenRef;
  fontFamily?: TokenRef;
  fontSize?: Dimension;
  lineHeight?: Dimension;
  fontWeight?: TokenRef | number;
  /** Defaults to the nearest foreground. */
  color?: TokenRef;
  /** A line under the text, such as a link's, so it isn't told from text by color alone. */
  decoration?: "underline" | "none";
  /** Italic, such as the name of a tab that the next page replaces. */
  fontStyle?: "italic" | "normal";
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
  /** The part name. Appears as `data-uiux-part` in the DOM and as the layer name in Figma. */
  id: string;
  /**
   * Identity in design tools when it differs from the id. Set it to the old id when renaming
   * (ADR 0012). It never changes after that.
   */
  key?: string;
  visibleWhen?: readonly VisibilityCondition[];
}

/**
 * A part that sits above the page next to another part while a state is on (ADR 0027). It names
 * intent only; each platform chooses how to deliver it.
 */
export interface Overlay {
  /** The part it is placed against. */
  anchor: string;
  /** The boolean state that shows it. A state dimension must follow the same state. */
  open: string;
  /** Logical: `block-end` is below and `inline-end` beside it, after it in reading order. */
  side: "block-start" | "block-end" | "inline-start" | "inline-end";
  /** Where it lines up with the anchor along the other axis. */
  align: "start" | "center" | "end";
  /** The gap between the anchor and the overlay. */
  offset?: Dimension;
  /** At least as wide as the anchor. */
  matchAnchorWidth?: boolean;
  /** Moves to the opposite side when there isn't room, along the axis of `side`. */
  flip?: "block" | "inline";
}

/**
 * How a frame scrolls, along one axis. `block` is the height past which its content scrolls, or
 * `fill` for a frame that its container gives a height. `inline` scrolls a row sideways instead of
 * shrinking or wrapping what it holds.
 */
export type Scroll = { block: Dimension | "fill" } | { inline: true };

export interface FrameNode extends NodeBase {
  kind: "frame";
  /** Renders inline (`inline-flex`) rather than as a block. */
  inline?: boolean;
  layout: Layout;
  style?: FrameStyle;
  overlay?: Overlay;
  scroll?: Scroll;
  children: readonly DesignNode[];
}

/**
 * How a text part takes space (ADR 0014). Without any of these, the text is one line that hugs
 * its content. Text that wraps or truncates needs a width its container decides, `fill` or fixed, or a
 * `maxWidth` that one line is cut at.
 */
export interface TextLayout {
  /** `words` breaks between words, and inside a word longer than the line. Defaults to `none`. */
  wrap?: "none" | "words";
  /**
   * `end` cuts the text with an ellipsis: on its one line, or on line `maxLines` when it wraps.
   * Defaults to `none`.
   */
  truncate?: "none" | "end";
  /** The most lines a wrapping text shows. Requires `truncate: "end"`. */
  maxLines?: number;
  width?: Sizing;
  minWidth?: Dimension;
  maxWidth?: Dimension;
}

/**
 * Where a text part's content comes from: a text prop, or the text of the item a state selects in
 * a content slot, as a select's trigger shows its chosen option (ADR 0025). `empty` is the text
 * prop shown while nothing is selected.
 */
export type TextContent =
  | { prop: string }
  | { selectedText: { state: string; slot: string; empty?: string } };

export interface TextNode extends NodeBase {
  kind: "text";
  content: TextContent;
  /** Text shown in design tools when the prop has no value. */
  placeholder: string;
  layout?: TextLayout;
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

/** An item of content: another component and its props, slots included. */
export interface ContentItem {
  /** The contract id. */
  component: string;
  props?: Readonly<Record<string, unknown>>;
}

/**
 * A parent prop that an owned instance's prop follows, or a parent icon slot that one of the
 * instance's icon slots follows.
 */
export interface PropBinding {
  prop: string;
  /** Shown in design tools and previews when the parent prop has no value. */
  placeholder?: string;
}

/** How an owned instance or a slot's items size inside their parent. Nothing else is set on them. */
export interface ChildSizing {
  width?: Sizing;
  height?: Sizing;
}

/** Another component as a fixed part, such as a dialog's close button. */
export interface InstanceNode extends NodeBase {
  kind: "instance";
  /** The contract id. */
  component: string;
  /**
   * The child's props and icon slots: literal values, such as a fixed icon, or bindings to the
   * parent's props and icon slots.
   */
  props: Readonly<Record<string, string | number | boolean | IconRef | PropBinding>>;
  layout?: ChildSizing;
}

/**
 * One layer that draws how the item a state is on looks, and moves between items when the state
 * moves, as a segmented control's selection slides (ADR 0048). The look stays in the item's
 * design: its `part`'s fill, stroke, shadow and radius while `state` is on.
 */
export interface Indicator {
  /** An owner-set boolean state of every item the slot accepts, such as `checked`. */
  state: string;
  /** The frame of the item whose look the layer takes: `root`, or a part such as a tab's mark. */
  part: string;
  /** How long a move takes. Defaults to `duration.movement`. */
  duration?: TokenRef;
}

/** Where a content slot's items go: a frame that lays them out. */
export interface SlotNode extends NodeBase {
  kind: "slot";
  source: { slot: string };
  layout: Layout;
  /** Sizing of each item. */
  items?: ChildSizing;
  /**
   * The items' props that this component sets, each from an enum prop of its own (ADR 0066):
   * `{ size: "size" }`. Every one is `setBy: "owner"` in the item's contract.
   */
  itemProps?: Readonly<Record<string, string>>;
  /** Content shown in design tools and previews when the slot is empty. */
  placeholder?: readonly ContentItem[];
  indicator?: Indicator;
}

export const DEFAULT_INDICATOR_DURATION: TokenRef = { token: "duration.movement" };

export type DesignNode = FrameNode | TextNode | IconNode | InstanceNode | SlotNode;

export type PointerState = "rest" | "hover" | "pressed";

/**
 * One independent dimension of visual state. Dimensions combine freely, except that an active prop
 * dimension can suppress others, which then look as they do at rest.
 */
export type StateDimension =
  /**
   * Hover and press. `rest` comes first. Forced with `data-uiux-<name>="hover"`. Follows `part` when the
   * part, not the whole component, is what a pointer interacts with.
   */
  | { kind: "pointer"; values: readonly PointerState[]; part?: string }
  /** Keyboard focus, `:focus-visible`, on the root or on `part`. Forced with `data-uiux-<name>`. */
  | { kind: "focus"; part?: string }
  /** A boolean prop. It can suppress the pointer, focus and state dimensions. */
  | { kind: "prop"; prop: string; suppresses?: readonly string[] }
  /** A boolean state of the contract (ADR 0024). Renderers and previews set `data-uiux-<name>`. */
  | { kind: "state"; state: string };

/** A value per state dimension: a pointer state, or whether another dimension is on. */
export type StateValues = Readonly<Record<string, string | boolean>>;

export interface RuleCondition {
  /** Enum prop values that must match. */
  props?: Readonly<Record<string, string>>;
  /** Values of state dimensions that must match. Unnamed dimensions match any value. */
  states?: StateValues;
  /** Props or slots that must be present. */
  present?: readonly string[];
  /** Props or slots that must be absent. */
  absent?: readonly string[];
}

export interface PartOverride {
  /** For an owned instance, only its sizing. For a text, its text layout. */
  layout?: Partial<Layout> & TextLayout;
  style?: Partial<FrameStyle & TextStyle & IconStyle>;
  /** For a frame with an overlay, where it stands. */
  overlay?: Partial<Pick<Overlay, "side" | "align" | "flip">>;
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
  /** Visual state dimensions by name, in the order previews and Figma variants list them. */
  states: Readonly<Record<string, StateDimension>>;
  root: FrameNode;
  /** Ordered overrides. Later rules win. */
  rules: readonly Rule[];
  /**
   * Boolean contract states that previews hold on, for a component that shows nothing without
   * them, such as a dialog's `{ open: true }`. Previews set `data-uiux-<state>`.
   */
  previewState?: Readonly<Record<string, true>>;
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

/** A design's state dimensions, in order. */
export function stateDimensions(
  design: Pick<DesignDefinition, "states">,
): [name: string, dimension: StateDimension][] {
  return Object.entries(design.states);
}

export function findNode(design: DesignDefinition, id: string): DesignNode | undefined {
  let found: DesignNode | undefined;
  walkDesign(design.root, (node) => {
    if (node.id === id) found = node;
  });
  return found;
}

export function isPropBinding(value: unknown): value is PropBinding {
  return (
    typeof value === "object" && value !== null && typeof (value as PropBinding).prop === "string"
  );
}

export function isTokenRef(value: unknown): value is TokenRef {
  return (
    typeof value === "object" && value !== null && typeof (value as TokenRef).token === "string"
  );
}
