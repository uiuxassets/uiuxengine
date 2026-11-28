/**
 * The plan is the desired Figma state, as plain JSON. The Figma layer reads the same normalized
 * shapes back from the document, so desired, last applied and actual state compare directly.
 */

/** A bound variable (by token path) or a literal number. */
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
  /** Token path, for example `color.action.primary.bg`. Used as the Engine id. */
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
  /** Engine id of the collection, for example `theme`. */
  id: string;
  name: string;
  modes: string[];
  variables: VariablePlan[];
}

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
  paddingX: Value;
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
}

export type SizeLimit = "minWidth" | "maxWidth" | "minHeight" | "maxHeight";

export interface TextProps {
  kind: "text";
  name: string;
  visible: Visibility;
  characters: { property: string; default: string };
  fontFamily: string;
  fontStyle: string;
  fontSize: Value;
  lineHeight: Value;
  fill: string | null;
}

export interface IconProps {
  kind: "icon";
  name: string;
  visible: Visibility;
  icon: { id: string; style: string; weight: string };
  swap: string | null;
  size: Value;
  color: string | null;
}

export type NodeProps = FrameProps | TextProps | IconProps;

export interface NodePlan {
  /** Engine id, unique in the document: `engine.button/variant=primary,size=md,state=default/label`. */
  id: string;
  props: NodeProps;
  children: NodePlan[];
}

export type ComponentPropertyPlan =
  | { name: string; type: "VARIANT"; values: string[]; default: string }
  | { name: string; type: "TEXT"; default: string }
  | { name: string; type: "BOOLEAN"; default: boolean }
  | { name: string; type: "INSTANCE_SWAP"; default: { icon: string } };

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
  properties: ComponentPropertyPlan[];
  variants: VariantPlan[];
  unsupported: string[];
}

export interface SyncPlan {
  engineVersion: string;
  collections: CollectionPlan[];
  componentSets: ComponentSetPlan[];
  /** Every icon the plan places, as `id` with style and weight. */
  icons: { id: string; style: string; weight: string }[];
  unsupported: string[];
}
