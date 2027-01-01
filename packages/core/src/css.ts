import {
  type CompositeTokenType,
  compositeRefs,
  createTokenResolver,
  cssVar,
  dataAttribute,
  type TokenCollection,
} from "@uiuxengine/tokens";
import type { ComponentContract } from "./contract.ts";
import {
  DEFAULT_INDICATOR_DURATION,
  type DesignDefinition,
  type DesignNode,
  type Dimension,
  type FrameNode,
  type FrameStyle,
  type IconStyle,
  type Indicator,
  isTokenRef,
  type Layout,
  type Overlay,
  type PartOverride,
  type RuleCondition,
  type Scroll,
  type Sizing,
  type SlotNode,
  type StateDimension,
  type StateValues,
  type Stroke,
  type TextLayout,
  type TextStyle,
  type TokenRef,
  walkDesign,
} from "./design.ts";
import { type ResolvedNode, resolveDesign } from "./design-resolve.ts";
import { componentClass } from "./ids.ts";
import { kebab } from "./kebab.ts";
import {
  type ComponentDefinitions,
  INDICATOR_PROPERTIES,
  type IndicatedItem,
  indicatedItems,
  indicatedSelector,
  indicatorSlot,
  partChains,
  stateSelector,
} from "./selectors.ts";
import { dimensionValues, effectiveStates, restValue } from "./states.ts";

export type { ComponentDefinitions };

type Declarations = [property: string, value: string][];

function length(value: Dimension): string {
  if (isTokenRef(value)) return `var(${cssVar(value.token)})`;
  return value === 0 ? "0" : `${value}px`;
}

function tokenValue(value: TokenRef | number): string {
  return isTokenRef(value) ? `var(${cssVar(value.token)})` : String(value);
}

const ALIGN = { start: "flex-start", center: "center", end: "flex-end" } as const;
const JUSTIFY = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
  "space-between": "space-between",
} as const;

/** What lays out a node: a frame, or a slot's frame for its items. */
type Container = { layout: Layout };

function sizing(
  axis: "width" | "height",
  value: Sizing,
  parent: Container | undefined,
): Declarations {
  if (value === "hug") return parent ? [["flex", "none"]] : [];
  if (value === "fill") {
    if (!parent) return [[axis, "100%"]];
    const main = (parent.layout.direction === "horizontal") === (axis === "width");
    return main
      ? [
          ["flex", "1 1 0"],
          [axis === "width" ? "min-width" : "min-height", "0"],
        ]
      : [["align-self", "stretch"]];
  }
  return [[axis, length(value.fixed)]];
}

function layoutDeclarations(layout: Partial<Layout>, parent: Container | undefined): Declarations {
  const out: Declarations = [];
  if (layout.direction)
    out.push(["flex-direction", layout.direction === "horizontal" ? "row" : "column"]);
  if (layout.align) out.push(["align-items", ALIGN[layout.align]]);
  if (layout.justify) out.push(["justify-content", JUSTIFY[layout.justify]]);
  if (layout.gap !== undefined) out.push(["gap", length(layout.gap)]);
  if (layout.wraps) out.push(["flex-wrap", "wrap"]);
  if (layout.padding?.x !== undefined) out.push(["padding-inline", length(layout.padding.x)]);
  if (layout.padding?.start !== undefined) {
    out.push(["padding-inline-start", length(layout.padding.start)]);
  }
  if (layout.padding?.end !== undefined) {
    out.push(["padding-inline-end", length(layout.padding.end)]);
  }
  if (layout.padding?.y !== undefined) out.push(["padding-block", length(layout.padding.y)]);
  if (layout.width) out.push(...sizing("width", layout.width, parent));
  if (layout.height) out.push(...sizing("height", layout.height, parent));
  if (layout.minWidth !== undefined) out.push(["min-width", length(layout.minWidth)]);
  if (layout.maxWidth !== undefined) out.push(["max-width", length(layout.maxWidth)]);
  if (layout.minHeight !== undefined) out.push(["min-height", length(layout.minHeight)]);
  if (layout.maxHeight !== undefined) out.push(["max-height", length(layout.maxHeight)]);
  return out;
}

/** Expands composite tokens to the variables of their fields. */
interface Composites {
  typography(path: string): Declarations;
  shadow(path: string): string;
}

const TYPOGRAPHY_PROPERTIES: Readonly<Record<string, string>> = {
  fontFamily: "font-family",
  fontSize: "font-size",
  lineHeight: "line-height",
  fontWeight: "font-weight",
};

function composites(collections: readonly TokenCollection[]): Composites {
  const resolver = createTokenResolver(collections);
  const refs = (path: string, type: CompositeTokenType) => {
    const token = resolver.get(path);
    if (token?.$type !== type) throw new Error(`"${path}" is not a ${type} token.`);
    return compositeRefs(token);
  };
  return {
    typography: (path) =>
      refs(path, "typography").map(({ field, path: target }) => [
        TYPOGRAPHY_PROPERTIES[field] as string,
        `var(${cssVar(target)})`,
      ]),
    shadow(path) {
      const layers: Record<string, string>[] = [];
      for (const { field, layer = 0, path: target } of refs(path, "shadow")) {
        layers[layer] = { ...layers[layer], [field]: `var(${cssVar(target)})` };
      }
      return layers
        .map((layer) =>
          [layer.offsetX, layer.offsetY, layer.blur, layer.spread, layer.color].join(" "),
        )
        .join(", ");
    },
  };
}

/** Private properties that let rules change the stroke and the shadow of one `box-shadow`. */
const STROKE_PROPERTY = "--_uiux-stroke";
const SHADOW_PROPERTY = "--_uiux-shadow";
const NO_SHADOW = "0 0 #0000";

function strokeValue(stroke: Stroke): string {
  return `inset 0 0 0 ${length(stroke.width)} ${tokenValue(stroke.color)}`;
}

/**
 * A frame's style. Frames that use a shadow anywhere compose it with the stroke: the base sets
 * both private properties and the `box-shadow`, and rules set only the properties.
 */
function frameStyleDeclarations(
  style: Partial<FrameStyle>,
  expand: Composites,
  composed?: "base" | "override",
): Declarations {
  const out: Declarations = [];
  if (style.fill) out.push(["background-color", tokenValue(style.fill)]);
  if (composed) {
    const shadow = (value: FrameStyle["shadow"]) =>
      value && value !== "none" ? expand.shadow(value.token) : NO_SHADOW;
    const stroke = (value: FrameStyle["stroke"]) =>
      value && value !== "none" ? strokeValue(value) : NO_SHADOW;
    if (composed === "base" || style.shadow) out.push([SHADOW_PROPERTY, shadow(style.shadow)]);
    if (composed === "base" || style.stroke) out.push([STROKE_PROPERTY, stroke(style.stroke)]);
    if (composed === "base") {
      out.push(["box-shadow", `var(${SHADOW_PROPERTY}), var(${STROKE_PROPERTY})`]);
    }
  } else if (style.stroke === "none") out.push(["box-shadow", "none"]);
  else if (style.stroke) out.push(["box-shadow", strokeValue(style.stroke)]);
  if (style.radius !== undefined) out.push(["border-radius", length(style.radius)]);
  if (style.foreground) out.push(["color", tokenValue(style.foreground)]);
  out.push(...ringDeclarations(style.ring));
  return out;
}

function scrollDeclarations(scroll: Scroll): Declarations {
  if ("inline" in scroll) {
    return [
      ["min-inline-size", "0"],
      ["overflow-x", "auto"],
      // Without it, `overflow-x` makes the other axis scroll too.
      ["overflow-y", "hidden"],
      ["overscroll-behavior-inline", "contain"],
    ];
  }
  return [
    // From its content's height, so that in a container without a height it is as tall as that.
    ...((scroll.block === "fill"
      ? [
          ["flex-basis", "auto"],
          ["min-block-size", "0"],
        ]
      : [["max-block-size", length(scroll.block)]]) as Declarations),
    ["overflow-y", "auto"],
    ["overscroll-behavior", "contain"],
  ];
}

function textStyleDeclarations(style: Partial<TextStyle>, expand: Composites): Declarations {
  const out: Declarations = [];
  if (style.typography) out.push(...expand.typography(style.typography.token));
  if (style.fontFamily) out.push(["font-family", tokenValue(style.fontFamily)]);
  if (style.fontSize !== undefined) out.push(["font-size", length(style.fontSize)]);
  if (style.lineHeight !== undefined) out.push(["line-height", length(style.lineHeight)]);
  if (style.fontWeight !== undefined) out.push(["font-weight", tokenValue(style.fontWeight)]);
  if (style.color) out.push(["color", tokenValue(style.color)]);
  if (style.decoration) out.push(["text-decoration-line", style.decoration]);
  if (style.fontStyle) out.push(["font-style", style.fontStyle]);
  return out;
}

/**
 * How a text wraps and truncates. The base always sets `white-space`; an override sets only the
 * groups it changes, each in full, so the cascade can combine rules.
 */
function textLayoutDeclarations(
  layout: TextLayout,
  parent: Container | undefined,
  base: boolean,
  wraps: boolean,
): Declarations {
  const out: Declarations = [];
  if (layout.wrap === "words") {
    out.push(["white-space", "normal"], ["overflow-wrap", "anywhere"]);
  } else if (base) out.push(["white-space", "nowrap"]);
  else if (layout.wrap === "none") out.push(["white-space", "nowrap"], ["overflow-wrap", "normal"]);
  if (layout.truncate === "end") {
    out.push(["overflow", "hidden"], ["text-overflow", "ellipsis"]);
  } else if (layout.truncate === "none" && !base) {
    out.push(["overflow", "visible"], ["text-overflow", "clip"]);
  }
  if (layout.maxLines !== undefined && wraps) {
    out.push(
      ["display", "-webkit-box"],
      ["-webkit-box-orient", "vertical"],
      ["-webkit-line-clamp", String(layout.maxLines)],
    );
  }
  const { width, minWidth, maxWidth } = layout;
  out.push(
    ...layoutDeclarations(
      {
        ...(width ? { width } : {}),
        ...(minWidth !== undefined ? { minWidth } : {}),
        ...(maxWidth !== undefined ? { maxWidth } : {}),
      },
      parent,
    ),
  );
  return out;
}

function iconStyleDeclarations(style: Partial<IconStyle>): Declarations {
  const out: Declarations = [];
  if (style.size !== undefined) {
    out.push(["width", length(style.size)], ["height", length(style.size)]);
  }
  if (style.color) out.push(["color", tokenValue(style.color)]);
  return out;
}

function baseDeclarations(
  node: DesignNode,
  parent: FrameNode | undefined,
  expand: Composites,
  composed: boolean,
): Declarations {
  switch (node.kind) {
    case "frame":
      return [
        ["display", node.inline ? "inline-flex" : "flex"],
        ["box-sizing", "border-box"],
        // What a popover gets from the user agent and the design doesn't set otherwise.
        ...(node.overlay
          ? ([
              ["border", "0"],
              ["padding", "0"],
              ["background", "none"],
              ["color", "inherit"],
            ] satisfies Declarations)
          : []),
        ...layoutDeclarations({ align: "start", ...node.layout }, parent),
        ...frameStyleDeclarations(node.style ?? {}, expand, composed ? "base" : undefined),
      ];
    case "text":
      return [
        ...textLayoutDeclarations(node.layout ?? {}, parent, true, node.layout?.wrap === "words"),
        ...textStyleDeclarations(node.style, expand),
      ];
    case "icon":
      return [["display", "inline-flex"], ["flex", "none"], ...iconStyleDeclarations(node.style)];
    case "instance":
      return layoutDeclarations(node.layout ?? {}, parent);
    case "slot":
      return [
        ["display", "flex"],
        ["box-sizing", "border-box"],
        ...layoutDeclarations({ align: "start", ...node.layout }, parent),
      ];
  }
}

/**
 * How a root that fills takes part in a row that holds any component (ADR 0062). The row can't tell
 * which of its items fill, so it offers each one `ROW_PROPERTY`, and only a root that fills uses it:
 * it grows from its minimum width, and moves to the next row when there's less room than that.
 */
const ROW_PROPERTY = "--_uiux-row";
const MINIMUM_PROPERTY = "--_uiux-minimum";

/** For a root that fills. No specificity, so any other `flex` on the element wins. */
function rowItemBlock(root: string, layout: Layout): string {
  return block(`:where(${root})`, [
    [MINIMUM_PROPERTY, layout.minWidth ? length(layout.minWidth) : "0px"],
    ["flex", `var(${ROW_PROPERTY}, 0 1 auto)`],
  ]);
}

/** For a slot that takes any component, while it's a row. */
const ROW_ITEMS: Declarations = [[ROW_PROPERTY, `1 1 var(${MINIMUM_PROPERTY}, 0px)`]];

/** Keeps what a row offers its items from reaching what's inside them. */
const ROW_REGISTRATION = `@property ${ROW_PROPERTY} {\n  syntax: "*";\n  inherits: false;\n}`;

/** Undoes what a fill set on an axis of a child laid out by `parent`. */
function undoFill(axis: "width" | "height", parent: Container): Declarations {
  const main = (parent.layout.direction === "horizontal") === (axis === "width");
  return main
    ? [
        ["flex", "0 1 auto"],
        [axis === "width" ? "min-width" : "min-height", "auto"],
      ]
    : [["align-self", "auto"]];
}

/** Undoes what a fill set on an axis, for an override that sizes it another way. */
function unfill(
  axis: "width" | "height",
  base: Sizing | undefined,
  value: Sizing | undefined,
  parent: Container | undefined,
): Declarations {
  if (base !== "fill" || value === undefined || value === "fill") return [];
  if (parent) return undoFill(axis, parent);
  // A root that fills has a full size of its own, and grows in a row that takes any component.
  return axis === "width"
    ? [
        ["width", "auto"],
        ["flex", "0 1 auto"],
      ]
    : [["height", "auto"]];
}

type ChildSizes = Pick<Layout, "width" | "height" | "minWidth" | "minHeight">;

/**
 * The sizing of a child whose parent a rule turns. A fill grows along the parent's direction and
 * stretches across it, so each axis that fills is undone for the base direction, then set for the
 * turned one, with the minimum the fill along it replaces.
 */
function turnedSizing(sizes: ChildSizes, from: Container, to: Container): Declarations {
  const axes = (["width", "height"] as const).filter((axis) => sizes[axis] === "fill");
  if (axes.length === 0) return [];
  const { minWidth, minHeight } = sizes;
  const declarations = new Map([
    ...axes.flatMap((axis) => undoFill(axis, from)),
    ...axes.flatMap((axis) => sizing(axis, "fill", to)),
    ...layoutDeclarations(
      {
        ...(minWidth !== undefined ? { minWidth } : {}),
        ...(minHeight !== undefined ? { minHeight } : {}),
      },
      to,
    ),
  ]);
  return [...declarations];
}

function unfilled(
  base: { width?: Sizing; height?: Sizing } | undefined,
  value: { width?: Sizing; height?: Sizing } | undefined,
  parent: Container | undefined,
): Declarations {
  return [
    ...unfill("width", base?.width, value?.width, parent),
    ...unfill("height", base?.height, value?.height, parent),
  ];
}

function overrideDeclarations(
  node: DesignNode,
  parent: FrameNode | undefined,
  override: PartOverride,
  expand: Composites,
  composed: boolean,
): Declarations {
  const style = override.style ?? {};
  switch (node.kind) {
    case "frame":
      return [
        ...unfilled(node.layout, override.layout, parent),
        ...layoutDeclarations(override.layout ?? {}, parent),
        ...frameStyleDeclarations(style, expand, composed ? "override" : undefined),
      ];
    case "text":
      return [
        ...textLayoutDeclarations(
          override.layout ?? {},
          parent,
          false,
          (override.layout?.wrap ?? node.layout?.wrap) === "words",
        ),
        ...textStyleDeclarations(style, expand),
      ];
    case "icon":
      return iconStyleDeclarations(style);
    case "instance": {
      const { width, height } = override.layout ?? {};
      return [
        ...unfilled(node.layout, override.layout, parent),
        ...layoutDeclarations(
          { ...(width ? { width } : {}), ...(height ? { height } : {}) },
          parent,
        ),
      ];
    }
    case "slot":
      return [
        ...unfilled(node.layout, override.layout, parent),
        ...layoutDeclarations(override.layout ?? {}, parent),
      ];
  }
}

function ringDeclarations(ring: FrameStyle["ring"]): Declarations {
  if (ring === undefined) return [];
  if (ring === "none") return [["outline", "none"]];
  return [
    ["outline", `${length(ring.width)} solid ${tokenValue(ring.color)}`],
    ["outline-offset", length(ring.offset ?? 0)],
  ];
}

const FLEX_ALIGN = { start: "flex-start", center: "center", end: "flex-end" } as const;

/** The margin that keeps an overlay from its anchor, on the side that faces it. */
const OVERLAY_MARGIN = {
  "block-start": "margin-block-end",
  "block-end": "margin-block-start",
  "inline-start": "margin-inline-end",
  "inline-end": "margin-inline-start",
} as const;

/**
 * Where a part rendered without `popover`, as a forced preview is, sits in the flow: right after
 * its anchor, below it in a vertical frame or beside it in a horizontal one, with the popover's
 * offset, alignment and minimum width. The frame already puts its gap between them, so the margin
 * is the offset less the frame's base gap; a rule that changes the gap isn't followed. Any other
 * placement keeps the part where the flow puts it.
 */
function inPlaceDeclarations(
  overlay: Overlay,
  id: string,
  parent: FrameNode | undefined,
  direction = parent?.layout.direction,
): Declarations | undefined {
  const along = { "block-end": "vertical", "inline-end": "horizontal" } as const;
  if (!parent || !(overlay.side in along)) return undefined;
  if (along[overlay.side as keyof typeof along] !== direction) return undefined;
  const index = parent.children.findIndex((child) => child.id === id);
  if (parent.children[index - 1]?.id !== overlay.anchor) return undefined;
  const declarations: Declarations = [["align-self", FLEX_ALIGN[overlay.align]]];
  const offset = overlay.offset ?? 0;
  const gap = parent.layout.gap ?? 0;
  if (gap !== 0) {
    const from = offset === 0 ? "0px" : length(offset);
    declarations.push([OVERLAY_MARGIN[overlay.side], `calc(${from} - ${length(gap)})`]);
  } else if (offset !== 0) {
    declarations.push([OVERLAY_MARGIN[overlay.side], length(offset)]);
  }
  if (overlay.matchAnchorWidth) declarations.push(["min-inline-size", "100%"]);
  return declarations;
}

/** Where a popover stands against its anchor, for browsers with anchor positioning. */
function placementBlock(overlay: Overlay, selector: string): string {
  const across = overlay.side.startsWith("block") ? "inline" : "block";
  const align = { start: ` span-${across}-end`, center: "", end: ` span-${across}-start` };
  const placement: Declarations = [
    ["margin", "0"],
    ["inset", "auto"],
    ["position-area", `${overlay.side}${align[overlay.align]}`],
  ];
  if (overlay.offset !== undefined) {
    placement.push([OVERLAY_MARGIN[overlay.side], length(overlay.offset)]);
  }
  if (overlay.matchAnchorWidth) placement.push(["min-inline-size", "anchor-size(inline)"]);
  if (overlay.flip) placement.push(["position-try-fallbacks", `flip-${overlay.flip}`]);
  return `@supports (position-area: block-end) {\n${indented(block(`${selector}[popover]`, placement))}\n}`;
}

/**
 * The web projection of an overlay (ADR 0027). Renderers give the part `popover`, and the browser
 * puts it in the top layer and dismisses it. Anchor positioning places it next to its anchor, which
 * the popover's invoker is implicitly. Without anchor positioning it stays where the user agent
 * puts a popover, centred, which is why the reset is inside `@supports`. A part rendered without
 * `popover`, as a forced preview does, sits in place below its anchor and shows while the open
 * state is on.
 */
function overlayBlocks(
  overlay: Overlay,
  selector: string,
  closedSelector: string,
  inPlace: Declarations | undefined,
): string[] {
  return [
    block(`${selector}[popover]:not(:popover-open)`, [["display", "none"]]),
    block(`${closedSelector}:not([popover])`, [["display", "none"]]),
    ...(inPlace ? [block(`${selector}:not([popover])`, inPlace)] : []),
    placementBlock(overlay, selector),
  ];
}

function block(selector: string, declarations: Declarations): string {
  const body = declarations.map(([property, value]) => `  ${property}: ${value};`).join("\n");
  return `${selector} {\n${body}\n}`;
}

/**
 * Emits plain CSS for a design definition. Every rule condition sits inside `:where()`, so all
 * rules for a part have the same specificity and the cascade follows rule order. The collections
 * expand the composite tokens the design uses. `definitions` holds the items a slot's indicator
 * draws.
 */
export function emitCSS(
  contract: ComponentContract,
  design: DesignDefinition,
  collections: readonly TokenCollection[],
  definitions: ComponentDefinitions = [],
): string {
  const expand = composites(collections);
  const root = `.${componentClass(contract)}`;
  const parents = new Map<string, FrameNode | undefined>();
  const nodes = new Map<string, DesignNode>();
  const shadowed = new Set<string>();
  walkDesign(design.root, (node, parent) => {
    parents.set(node.id, parent);
    nodes.set(node.id, node);
    if (node.kind === "frame" && node.style?.shadow) shadowed.add(node.id);
  });
  for (const rule of design.rules) {
    for (const [partId, override] of Object.entries(rule.set)) {
      if (override.style?.shadow) shadowed.add(partId);
    }
  }

  const condition = (when: RuleCondition): string => {
    let selector = "";
    for (const [name, value] of Object.entries(when.props ?? {})) {
      selector += `[${dataAttribute(kebab(name))}="${value}"]`;
    }
    for (const [name, value] of Object.entries(when.states ?? {})) {
      selector += stateSelector(design, name, value, partChain);
    }
    for (const name of when.present ?? []) selector += `[${dataAttribute(`has-${kebab(name)}`)}]`;
    for (const name of when.absent ?? [])
      selector += `:not([${dataAttribute(`has-${kebab(name)}`)}])`;
    return selector;
  };

  const partChain = partChains(contract, design);

  const partSelector = (rootSelector: string, id: string): string => {
    const chain = partChain(id);
    return chain ? `${rootSelector} > ${chain}` : rootSelector;
  };

  const blocks: string[] = [
    `/* Generated from the ${contract.id} design definition. Do not edit. */`,
  ];

  walkDesign(design.root, (node, parent) => {
    const selector = partSelector(root, node.id);
    const declarations = baseDeclarations(node, parent, expand, shadowed.has(node.id));
    if (declarations.length > 0) blocks.push(block(selector, declarations));
    if (!parent && node.kind === "frame" && node.layout.width === "fill") {
      blocks.push(rowItemBlock(root, node.layout));
    }
    if (takesAny(contract, node)) {
      const rows = design.rules.some(
        (rule) => rule.set[node.id]?.layout?.direction === "horizontal",
      );
      if (rows || node.layout.direction === "horizontal") blocks.push(ROW_REGISTRATION);
      if (node.layout.direction === "horizontal") {
        blocks.push(block(`${selector} > *`, ROW_ITEMS));
      }
    }
    if (node.kind === "slot" && node.items) {
      const items = layoutDeclarations(node.items, node);
      if (items.length > 0) blocks.push(block(`${selector} > *`, items));
    }
    if (node.kind === "icon") {
      blocks.push(
        block(`${selector} > svg`, [
          ["display", "block"],
          ["width", "100%"],
          ["height", "100%"],
        ]),
      );
    }
    if (node.kind === "frame" && node.overlay) {
      const open = Object.entries(design.states).find(
        ([, dimension]) => dimension.kind === "state" && dimension.state === node.overlay?.open,
      )?.[0];
      if (!open) throw new Error(`No state dimension follows "${node.overlay.open}".`);
      const closed = partSelector(`${root}:where(:not([${dataAttribute(kebab(open))}]))`, node.id);
      const inPlace = inPlaceDeclarations(node.overlay, node.id, parent);
      blocks.push(...overlayBlocks(node.overlay, selector, closed, inPlace));
    }
    if (node.kind === "frame" && node.scroll) {
      blocks.push(block(selector, scrollDeclarations(node.scroll)));
    }
  });

  for (const rule of design.rules) {
    const when = condition(rule.when);
    const rootSelector = when ? `${root}:where(${when})` : root;
    for (const [partId, override] of Object.entries(rule.set)) {
      const node = nodes.get(partId);
      if (!node) throw new Error(`Rule "${rule.id}" targets unknown part "${partId}".`);
      const declarations = overrideDeclarations(
        node,
        parents.get(partId),
        override,
        expand,
        shadowed.has(partId),
      );
      const selector = partSelector(rootSelector, partId);
      if (declarations.length > 0) {
        blocks.push(`/* ${rule.id} */\n${block(selector, declarations)}`);
      }
      if (node.kind === "frame" && node.overlay && override.overlay) {
        const overlay = { ...node.overlay, ...override.overlay };
        const parent = parents.get(partId);
        const direction = parent && rule.set[parent.id]?.layout?.direction;
        const inPlace = inPlaceDeclarations(overlay, partId, parent, direction);
        blocks.push(
          `/* ${rule.id} */\n${block(`${selector}:not([popover])`, [["margin", "0"], ...(inPlace ?? [])])}`,
          placementBlock(overlay, selector),
        );
      }
    }
  }

  blocks.push(...turnedBlocks(contract, design, nodes, partSelector, root, condition));

  const indicated = indicatorSlot(design);
  if (indicated?.indicator) {
    const items = indicatedItems(contract, indicated, definitions);
    blocks.push(
      ...indicatorBlocks(indicated.indicator, items, root, partChain(indicated.id), expand),
    );
  }

  return `${blocks.join("\n\n")}\n`;
}

/**
 * The sizing of the children of every frame and slot a rule turns, under the rule's condition. They
 * come after all the rules, so a rule that sizes such a child itself is applied again with the
 * turned direction, under both conditions.
 */
function turnedBlocks(
  contract: ComponentContract,
  design: DesignDefinition,
  nodes: ReadonlyMap<string, DesignNode>,
  partSelector: (rootSelector: string, id: string) => string,
  root: string,
  condition: (when: RuleCondition) => string,
): string[] {
  const blocks: string[] = [];
  const add = (name: string, when: string, id: string, items: string, sizes: Declarations) => {
    if (sizes.length === 0) return;
    const rootSelector = when ? `${root}:where(${when})` : root;
    blocks.push(`/* ${name} */\n${block(`${partSelector(rootSelector, id)}${items}`, sizes)}`);
  };
  for (const rule of design.rules) {
    for (const [id, override] of Object.entries(rule.set)) {
      const node = nodes.get(id);
      const direction = override.layout?.direction;
      if (node?.kind !== "frame" && node?.kind !== "slot") continue;
      if (direction === undefined || direction === node.layout.direction) continue;
      const to: Container = { layout: { ...node.layout, direction } };
      const when = condition(rule.when);
      if (node.kind === "slot") {
        const items = turnedSizing(node.items ?? {}, node, to);
        const row: Declarations = takesAny(contract, node)
          ? direction === "horizontal"
            ? ROW_ITEMS
            : [[ROW_PROPERTY, "initial"]]
          : [];
        add(rule.id, when, id, " > *", [...items, ...row]);
        continue;
      }
      for (const child of node.children) {
        const base: ChildSizes = (child.kind !== "icon" && child.layout) || {};
        const own = rule.set[child.id]?.layout ?? {};
        add(rule.id, when, child.id, "", turnedSizing({ ...base, ...own }, node, to));
        for (const other of design.rules) {
          const sizes = other.set[child.id]?.layout;
          if (other === rule || (!sizes?.width && !sizes?.height)) continue;
          add(
            `${rule.id} and ${other.id}`,
            `${when}${condition(other.when)}`,
            child.id,
            "",
            resizedWhileTurned({ ...base, ...own }, sizes, to),
          );
        }
      }
    }
  }
  return blocks;
}

/** Whether a node is the frame of a slot that takes any component. */
function takesAny(contract: ComponentContract, node: DesignNode): node is SlotNode {
  if (node.kind !== "slot") return false;
  const slot = contract.slots?.[node.source.slot];
  return slot?.kind === "content" && slot.accepts === "any";
}

/** What a rule's own sizing of a child is while another rule turns its parent. */
function resizedWhileTurned(
  before: ChildSizes,
  sizes: Partial<Layout>,
  to: Container,
): Declarations {
  const { width, height } = sizes;
  const own = { ...(width ? { width } : {}), ...(height ? { height } : {}) };
  return [...new Map([...unfilled(before, own, to), ...layoutDeclarations(own, to)])];
}

type Look = { [K in "fill" | "stroke" | "shadow" | "radius"]: FrameStyle[K] | undefined };

/**
 * Every combination of an item's dimensions but the indicated state and focus, naming only the
 * dimensions that aren't at rest. Each comes after every combination it extends, so a later rule
 * for a combination wins over the ones it extends.
 */
function lookCases(item: IndicatedItem): StateValues[] {
  let cases: Record<string, string | boolean>[] = [{}];
  for (const [name, dimension] of Object.entries(item.design.states)) {
    if (name === item.dimension || dimension.kind === "focus") continue;
    cases = cases.flatMap((values) =>
      dimensionValues(dimension).map((value) =>
        value === restValue(dimension) ? values : { ...values, [name]: value },
      ),
    );
  }
  return cases;
}

/** The props and forced states an item has while the indicated state is on and the others are `values`. */
function contextOf(item: IndicatedItem, values: StateValues) {
  const props: Record<string, unknown> = {};
  const states: Record<string, string | boolean> = { [item.dimension]: true };
  for (const [name, value] of Object.entries(values)) {
    const dimension = item.design.states[name] as StateDimension;
    if (dimension.kind === "prop") props[dimension.prop] = value;
    else states[name] = value;
  }
  return { props, states };
}

/** Whether the selector of case `base` matches an item in case `values`, after suppression. */
function caseMatches(item: IndicatedItem, base: StateValues, values: StateValues): boolean {
  const { props, states } = contextOf(item, values);
  const effective = effectiveStates(item.design, props, states);
  return Object.entries(base).every(([name, value]) => effective[name] === value);
}

/** What the indicated part looks like while the state is on and the other dimensions are `values`. */
function lookOf(item: IndicatedItem, part: string, values: StateValues): Look {
  const { props, states } = contextOf(item, values);
  let found: FrameStyle = {};
  const visit = (node: ResolvedNode) => {
    if (node.kind !== "frame") return;
    if (node.id === part) found = node.style;
    node.children.forEach(visit);
  };
  visit(resolveDesign(item.design, { props, states }));
  const { fill, stroke, shadow, radius } = found;
  return { fill, stroke, shadow, radius };
}

function lookDeclarations(look: Look, expand: Composites): Declarations {
  const shadows = [
    ...(look.shadow && look.shadow !== "none" ? [expand.shadow(look.shadow.token)] : []),
    ...(look.stroke && look.stroke !== "none" ? [strokeValue(look.stroke)] : []),
  ];
  return [
    ["background-color", look.fill ? tokenValue(look.fill) : "transparent"],
    ["box-shadow", shadows.length > 0 ? shadows.join(", ") : "none"],
    ["border-radius", look.radius !== undefined ? length(look.radius) : "0"],
  ];
}

function indented(css: string): string {
  return css
    .split("\n")
    .map((line) => (line === "" ? line : `  ${line}`))
    .join("\n");
}

/**
 * The web projection of an indicator (ADR 0048). The slot frame draws one layer, `::before`, with
 * the look of the item the state is on, at the box the renderer measures and sets as variables on
 * the root with `data-uiux-indicator`. While it does, that item draws no fill, stroke or shadow of its
 * own. Without `data-uiux-indicator`, before a renderer measures or without script, and under forced
 * colors, each item draws itself. The layer moves only under `data-uiux-indicator="moving"`, so its
 * first placement and a resize don't animate, and not at all under reduced motion.
 */
function indicatorBlocks(
  indicator: Indicator,
  items: readonly IndicatedItem[],
  root: string,
  slotChain: string,
  expand: Composites,
): string[] {
  const within = (rootSelector: string) =>
    slotChain ? `${rootSelector} > ${slotChain}` : rootSelector;
  const slot = within(`${root}[${dataAttribute("indicator")}]`);
  const looks: string[] = [
    block(`${slot}::before`, [
      ["content", '""'],
      ["position", "absolute"],
      ["z-index", "-1"],
      // Not `translate`: WebKit runs it on the compositor, ahead of `width`, so an edge overshoots.
      ["top", `var(${INDICATOR_PROPERTIES.y})`],
      ["left", `var(${INDICATOR_PROPERTIES.x})`],
      ["width", `var(${INDICATOR_PROPERTIES.width})`],
      ["height", `var(${INDICATOR_PROPERTIES.height})`],
      ["pointer-events", "none"],
    ]),
  ];
  for (const item of items) {
    const emitted: [values: StateValues, look: string][] = [];
    for (const values of lookCases(item)) {
      const look = lookOf(item, indicator.part, values);
      const applied = emitted.findLast(([base]) => caseMatches(item, base, values))?.[1];
      if (JSON.stringify(look) === applied) continue;
      emitted.push([values, JSON.stringify(look)]);
      const qualifiers = Object.entries(values)
        .map(([name, value]) => stateSelector(item.design, name, value, item.chain))
        .join("");
      looks.push(
        block(
          `${slot}:has(> ${indicatedSelector(item, qualifiers)})::before`,
          lookDeclarations(look, expand),
        ),
      );
    }
    const part = item.chain(indicator.part);
    looks.push(
      block(`${slot} > ${indicatedSelector(item)}${part ? ` > ${part}` : ""}`, [
        ["background-color", "transparent"],
        ["box-shadow", "none"],
      ]),
    );
  }
  const duration = length(indicator.duration ?? DEFAULT_INDICATOR_DURATION);
  const fade = `background-color var(${cssVar("duration.feedback")}) ease-out, box-shadow var(${cssVar("duration.feedback")}) ease-out`;
  const motion = [
    block(`${slot}::before`, [["transition", fade]]),
    block(`${within(`${root}[${dataAttribute("indicator")}="moving"]`)}::before`, [
      [
        "transition",
        `left ${duration} ease-out, top ${duration} ease-out, width ${duration} ease-out, height ${duration} ease-out, ${fade}`,
      ],
    ]),
  ];
  return [
    `/* indicator */\n${block(within(root), [
      ["position", "relative"],
      ["isolation", "isolate"],
    ])}`,
    `@media (forced-colors: none) {\n${indented(looks.join("\n\n"))}\n}`,
    `@media (forced-colors: none) and (prefers-reduced-motion: no-preference) {\n${indented(motion.join("\n\n"))}\n}`,
  ];
}
