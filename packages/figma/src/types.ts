/**
 * The plan is the desired Figma state, as plain JSON. The Figma layer reads the same normalized
 * shapes back from the document, so desired, last applied and actual state compare directly.
 */

/** A bound variable (by Engine id: the token's key) or a literal number. */
export type Value = { variable: string } | { value: number };

export type FigmaVariableType = "COLOR" | "FLOAT" | "STRING";

export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

export type VariableValue = Rgba | number | string | { alias: string };

export interface VariablePlan {
  /**
   * The Engine id: the token's key, which is its path (`color.action.primary.bg`) unless the token
   * was renamed. Aliases and bindings refer to variables by this id.
   */
  path: string;
  /** Figma name, grouped with slashes: `color/action/primary/bg`. */
  name: string;
  collection: string;
  type: FigmaVariableType;
  /** Values by mode name. */
  values: Record<string, VariableValue>;
  scopes: string[];
  codeSyntax: string;
  description: string;
  hiddenFromPublishing: boolean;
}

export interface CollectionPlan {
  /** Engine id of the collection, for example `color-mode`. */
  id: string;
  name: string;
  modes: string[];
  variables: VariablePlan[];
}

/** A typography token as a Figma text style, every field bound to a variable by Engine id. */
export interface TextStylePlan {
  /** The Engine id: the token's key. */
  id: string;
  type: "TEXT";
  /** Figma name, grouped with slashes: `text/body/md`. */
  name: string;
  description: string;
  fontFamily: string;
  fontSize: string;
  lineHeight: string;
  fontWeight: string;
  /** Values in the default modes. Figma needs a loaded font before it binds one. Not compared. */
  literal: { fontFamily: string; fontStyle: string; fontSize: number; lineHeight: number };
  /**
   * Present only for the underlined copy of a typography style. A text bound to a component
   * property keeps only the decoration its style gives it.
   */
  underline?: true;
  /** Present only for the italic copy of a typography style. */
  italic?: true;
}

/** Each field is the Engine id of the variable it binds to. */
export interface ShadowLayerPlan {
  color: string;
  offsetX: string;
  offsetY: string;
  blur: string;
  spread: string;
}

export interface ShadowLayerLiteral {
  color: Rgba;
  offsetX: number;
  offsetY: number;
  blur: number;
  spread: number;
}

/** A shadow token as a Figma effect style: one drop shadow per layer, every field bound. */
export interface EffectStylePlan {
  id: string;
  type: "EFFECT";
  name: string;
  description: string;
  layers: ShadowLayerPlan[];
  /** Values in the default modes, to create the effects with. Not compared. */
  literal: ShadowLayerLiteral[];
}

export type StylePlan = TextStylePlan | EffectStylePlan;

/** Component properties are referenced by key, so renaming a property doesn't change nodes. */
export type Visibility = boolean | { property: string };

export type Sizing = "hug" | "fill" | { fixed: Value };

export interface FrameProps {
  kind: "frame";
  name: string;
  visible: Visibility;
  direction: "HORIZONTAL" | "VERTICAL";
  primaryAlign: "MIN" | "CENTER" | "MAX" | "SPACE_BETWEEN";
  counterAlign: "MIN" | "CENTER" | "MAX";
  gap: Value;
  /** Children that don't fit move to another row, `gap` below. Present only on a row that wraps. */
  wraps?: true;
  paddingLeft: Value;
  paddingRight: Value;
  paddingY: Value;
  width: Sizing;
  height: Sizing;
  /** Present only when the design sets them, so frames without limits keep their state. */
  minWidth?: Value;
  maxWidth?: Value;
  minHeight?: Value;
  maxHeight?: Value;
  fill: string | null;
  stroke: { color: string; weight: Value } | null;
  radius: Value;
  /** The effect style, by Engine id. Present only when the design sets a shadow. */
  shadow?: string;
  /** Present for an overlay, which is placed against a sibling instead of in the flow. */
  overlay?: OverlayPlacement;
  /** Clips its content and scrolls: vertically, up to `maxHeight` when it has one, or sideways. */
  scroll?: "vertical" | "horizontal";
  /**
   * The key of the SLOT property this frame is a slot of: a SLOT node in each variant, whose
   * children are the slot's default content.
   */
  slot?: string;
}

/**
 * An overlay as an absolutely positioned layer next to its anchor, a sibling by node id. Its height
 * is its content, up to `maxHeight` when it scrolls. With `matchWidth`, it is as wide as the anchor,
 * and the plan's width is `hug`, since the anchor's width is only known in Figma.
 */
export interface OverlayPlacement {
  anchor: string;
  side: "above" | "below" | "before" | "after";
  align: "MIN" | "CENTER" | "MAX";
  /** Positions can't be bound to variables, so the gap is a resolved number. */
  offset: number;
  matchWidth: boolean;
}

/**
 * A focus ring as a layer of its own, the last child of its frame: no fill and an outside stroke,
 * positioned absolutely `offset` px outside the frame and stretching with it. The frame doesn't
 * clip content, so the ring shows. Its id is the frame's id followed by `/:ring`.
 */
export interface RingProps {
  kind: "ring";
  name: string;
  visible: Visibility;
  color: string;
  width: Value;
  /** Positions can't be bound to variables, so the offset and the radius are resolved numbers. */
  offset: number;
  radius: number;
}

export type SizeLimit = "minWidth" | "maxWidth" | "minHeight" | "maxHeight";

export interface TextProps {
  kind: "text";
  name: string;
  visible: Visibility;
  characters: { property: string; default: string };
  /** The text style, by Engine id. A node with a text style has none of the font fields. */
  textStyle?: string;
  fontFamily?: string;
  fontStyle?: string;
  fontSize?: Value;
  lineHeight?: Value;
  fill: string | null;
  /** Present only for an underlined text. */
  underline?: true;
  /**
   * Present only for a text that wraps or truncates, which has a fixed or filling width and an
   * automatic height. Any other text sizes to its content.
   */
  width?: Sizing;
  minWidth?: Value;
  maxWidth?: Value;
  /** The lines shown before an ellipsis. Present only for a text that truncates. */
  maxLines?: number;
}

export interface IconProps {
  kind: "icon";
  name: string;
  visible: Visibility;
  icon: { id: string; variant: string; weight: string };
  swap: string | null;
  size: Value;
  color: string | null;
}

/**
 * An instance of another Engine component: an owned part, or a default item of a slot. Nested
 * instances are exposed, so designers edit their properties in place.
 */
export interface InstanceProps {
  kind: "instance";
  name: string;
  visible: Visibility;
  /** The Engine id of the main component: a variant root of the child's component set. */
  component: string;
  /** Every TEXT and BOOLEAN property of the child, by the child's property key. */
  overrides: Record<string, string | boolean>;
  /** `hug` keeps the child's own size. */
  width: Sizing;
  height: Sizing;
  /** The parent's INSTANCE_SWAP property that swaps this instance. Slots are SLOT properties. */
  swap: string | null;
}

export type NodeProps = FrameProps | TextProps | IconProps | InstanceProps | RingProps;

export interface NodePlan {
  /**
   * Engine id, unique in the document and built from keys, so it survives renames:
   * `uiux.button/variant=primary,size=md,state=default/label`.
   */
  id: string;
  props: NodeProps;
  children: NodePlan[];
}

/**
 * Non-variant properties have a `key` when it differs from the name. Variant properties are
 * identified by their names, which Figma derives from variant names.
 */
export type ComponentPropertyPlan =
  | { name: string; type: "VARIANT"; values: string[]; default: string }
  | { name: string; key?: string; type: "TEXT"; default: string }
  | { name: string; key?: string; type: "BOOLEAN"; default: boolean }
  | {
      name: string;
      key?: string;
      type: "INSTANCE_SWAP";
      /** An icon by id, or another Engine component's variant root by Engine id. */
      default: { icon: string } | { component: string };
      /** The Engine ids of the component sets offered for the swap. */
      preferred?: string[];
    }
  | {
      name: string;
      key?: string;
      /**
       * A content slot. Its default content is the slot's children in each variant, so the
       * property has no default. Figma flags content outside the limits and the preferred sets on
       * the slot, and doesn't refuse it.
       */
      type: "SLOT";
      description: string;
      /** The Engine ids of the component sets the slot accepts. Empty when it takes any. */
      preferred: string[];
      min: number | null;
      max: number | null;
      /** Whether an item added in Figma stretches across the slot. */
      stretch: boolean;
      /** Whether Figma flags content that isn't one of `preferred`. */
      onlyPreferred: boolean;
      /** Whether a new instance shows the slot empty instead of its default content. */
      emptyByDefault: boolean;
    };

export interface VariantPlan {
  /** Figma variant name: `variant=primary, size=md, state=default`. */
  name: string;
  values: Record<string, string>;
  root: NodePlan;
}

export interface ComponentSetPlan {
  id: string;
  name: string;
  hash: string;
  description: string;
  /**
   * The set's background, by Engine id: the canvas color, so variants without a fill of their
   * own show the way they do in an app. Absent when the manifest has no canvas color.
   */
  fill?: string;
  properties: ComponentPropertyPlan[];
  /** The VARIANT properties whose value combinations are the columns of the grid: the states. */
  columns: string[];
  /**
   * Focus dimensions that only show rings, which a BOOLEAN property of the same name toggles
   * instead of doubling the variants (ADR 0029). Absent when there are none.
   */
  toggles?: string[];
  variants: VariantPlan[];
  /** What Figma can't express, so the set differs from code. */
  limitations: string[];
  /** What the definition could do differently to sync better. */
  warnings: string[];
}

export interface SyncPlan {
  engineVersion: string;
  collections: CollectionPlan[];
  styles: StylePlan[];
  componentSets: ComponentSetPlan[];
  /** Every icon the plan places, as `id` with variant and weight. */
  icons: { id: string; variant: string; weight: string }[];
  /** Each set's limitations, by set name, and what no set syncs. */
  limitations: string[];
  /** Each set's warnings, by set name. */
  warnings: string[];
}
