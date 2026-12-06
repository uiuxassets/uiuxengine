import {
  type CompositeTokenType,
  compositeRefs,
  createTokenResolver,
  cssVar,
  type TokenCollection,
} from "@uiuxengine/tokens";
import type { ComponentContract } from "./contract.ts";
import {
  type DesignDefinition,
  type DesignNode,
  type Dimension,
  type FrameNode,
  type FrameStyle,
  type IconStyle,
  isTokenRef,
  type Layout,
  type Overlay,
  type PartOverride,
  type RuleCondition,
  type Sizing,
  type StateDimension,
  type Stroke,
  type TextLayout,
  type TextStyle,
  type TokenRef,
  walkDesign,
} from "./design.ts";
import { componentClass } from "./ids.ts";
import { kebab } from "./kebab.ts";
import { restValue, suppressorsOf } from "./states.ts";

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
const STROKE_PROPERTY = "--_ue-stroke";
const SHADOW_PROPERTY = "--_ue-shadow";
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

function textStyleDeclarations(style: Partial<TextStyle>, expand: Composites): Declarations {
  const out: Declarations = [];
  if (style.typography) out.push(...expand.typography(style.typography.token));
  if (style.fontFamily) out.push(["font-family", tokenValue(style.fontFamily)]);
  if (style.fontSize !== undefined) out.push(["font-size", length(style.fontSize)]);
  if (style.lineHeight !== undefined) out.push(["line-height", length(style.lineHeight)]);
  if (style.fontWeight !== undefined) out.push(["font-weight", tokenValue(style.fontWeight)]);
  if (style.color) out.push(["color", tokenValue(style.color)]);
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
      return layoutDeclarations(
        { ...(width ? { width } : {}), ...(height ? { height } : {}) },
        parent,
      );
    }
    case "slot":
      return layoutDeclarations(override.layout ?? {}, parent);
  }
}

/**
 * A selector for one value of a dimension, without suppression. `chain` gives the path from the
 * root to a part, for pointer and focus dimensions that follow a part.
 */
function valueSelector(
  name: string,
  dimension: StateDimension,
  value: string | boolean,
  chain: (part: string) => string,
): string {
  const attribute = `data-${kebab(name)}`;
  /** The root's own pseudo-class, or the part's through `:has()`. */
  const on = (pseudo: string) =>
    "part" in dimension && dimension.part ? `:has(> ${chain(dimension.part)}${pseudo})` : pseudo;
  switch (dimension.kind) {
    case "prop":
      return value ? `[data-${kebab(dimension.prop)}]` : `:not([data-${kebab(dimension.prop)}])`;
    case "state":
      return value ? `[${attribute}]` : `:not([${attribute}])`;
    case "focus": {
      const focus = on(":focus-visible");
      return value ? `:is(${focus}, [${attribute}])` : `:not(${focus}, [${attribute}])`;
    }
    case "pointer": {
      const pressable = dimension.values.includes("pressed");
      const pressed = `${on(":active")}, [${attribute}="pressed"]`;
      if (value === "pressed") return `:is(${pressed})`;
      if (value === "hover") {
        const hover = `:is(${on(":hover")}, [${attribute}="hover"])`;
        return pressable ? `${hover}:not(${pressed})` : hover;
      }
      return pressable
        ? `:not(${on(":hover")}, ${on(":active")}, [${attribute}])`
        : `:not(${on(":hover")}, [${attribute}])`;
    }
  }
}

/**
 * A selector for one value of a dimension. While a suppressing prop is on, the dimension is at
 * rest whatever the pointer, focus or state does.
 */
function stateSelector(
  design: DesignDefinition,
  name: string,
  value: string | boolean,
  chain: (part: string) => string,
): string {
  const dimension = design.states[name] as StateDimension | undefined;
  if (!dimension) throw new Error(`Unknown state dimension "${name}".`);
  const selector = valueSelector(name, dimension, value, chain);
  const suppressors = suppressorsOf(design, name).map(
    ([, suppressor]) => `[data-${kebab(suppressor.prop)}]`,
  );
  if (suppressors.length === 0) return selector;
  return value === restValue(dimension)
    ? `:is(${selector}, ${suppressors.join(", ")})`
    : `${selector}:not(${suppressors.join(", ")})`;
}

function ringDeclarations(ring: FrameStyle["ring"]): Declarations {
  if (ring === undefined) return [];
  if (ring === "none") return [["outline", "none"]];
  return [
    ["outline", `${length(ring.width)} solid ${tokenValue(ring.color)}`],
    ["outline-offset", length(ring.offset ?? 0)],
  ];
}

const POSITION_AREA_ALIGN = {
  start: " span-inline-end",
  center: "",
  end: " span-inline-start",
} as const;

const FLEX_ALIGN = { start: "flex-start", center: "center", end: "flex-end" } as const;

/**
 * Where a part rendered without `popover`, as a forced preview is, sits in the flow: right after
 * its anchor in a vertical frame, with the popover's offset, alignment and minimum width. The frame
 * already puts its gap between them, so the margin is the offset less the frame's base gap; a rule
 * that changes the gap isn't followed. Any other placement keeps the part where the flow puts it.
 */
function inPlaceDeclarations(
  overlay: Overlay,
  id: string,
  parent: FrameNode | undefined,
): Declarations | undefined {
  if (overlay.side !== "block-end" || parent?.layout.direction !== "vertical") return undefined;
  const index = parent.children.findIndex((child) => child.id === id);
  if (parent.children[index - 1]?.id !== overlay.anchor) return undefined;
  const declarations: Declarations = [["align-self", FLEX_ALIGN[overlay.align]]];
  const offset = overlay.offset ?? 0;
  const gap = parent.layout.gap ?? 0;
  if (gap !== 0) {
    const from = offset === 0 ? "0px" : length(offset);
    declarations.push(["margin-block-start", `calc(${from} - ${length(gap)})`]);
  } else if (offset !== 0) {
    declarations.push(["margin-block-start", length(offset)]);
  }
  if (overlay.matchAnchorWidth) declarations.push(["min-inline-size", "100%"]);
  return declarations;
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
  const placement: Declarations = [
    ["margin", "0"],
    ["inset", "auto"],
    ["position-area", `${overlay.side}${POSITION_AREA_ALIGN[overlay.align]}`],
  ];
  if (overlay.offset !== undefined) {
    const margin = overlay.side === "block-end" ? "margin-block-start" : "margin-block-end";
    placement.push([margin, length(overlay.offset)]);
  }
  if (overlay.matchAnchorWidth) placement.push(["min-inline-size", "anchor-size(inline)"]);
  if (overlay.flip) placement.push(["position-try-fallbacks", `flip-${overlay.flip}`]);
  const supported = block(`${selector}[popover]`, placement)
    .split("\n")
    .map((line) => `  ${line}`)
    .join("\n");
  return [
    block(`${selector}[popover]:not(:popover-open)`, [["display", "none"]]),
    block(`${closedSelector}:not([popover])`, [["display", "none"]]),
    ...(inPlace ? [block(`${selector}:not([popover])`, inPlace)] : []),
    `@supports (position-area: block-end) {\n${supported}\n}`,
  ];
}

function block(selector: string, declarations: Declarations): string {
  const body = declarations.map(([property, value]) => `  ${property}: ${value};`).join("\n");
  return `${selector} {\n${body}\n}`;
}

/**
 * Emits plain CSS for a design definition. Every rule condition sits inside `:where()`, so all
 * rules for a part have the same specificity and the cascade follows rule order. The collections
 * expand the composite tokens the design uses.
 */
export function emitCSS(
  contract: ComponentContract,
  design: DesignDefinition,
  collections: readonly TokenCollection[],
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
      selector += `[data-${kebab(name)}="${value}"]`;
    }
    for (const [name, value] of Object.entries(when.states ?? {})) {
      selector += stateSelector(design, name, value, partChain);
    }
    for (const name of when.present ?? []) selector += `[data-has-${kebab(name)}]`;
    for (const name of when.absent ?? []) selector += `:not([data-has-${kebab(name)}])`;
    return selector;
  };

  /** The selector from the root's children to a part: `[data-part="a"] > [data-part="b"]`. */
  function partChain(id: string): string {
    const chain: string[] = [];
    let current = nodes.get(id);
    while (current && current.id !== design.root.id) {
      chain.unshift(`[data-part="${current.id}"]`);
      current = parents.get(current.id);
    }
    return chain.join(" > ");
  }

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
      const closed = partSelector(`${root}:where(:not([data-${kebab(open)}]))`, node.id);
      const inPlace = inPlaceDeclarations(node.overlay, node.id, parent);
      blocks.push(...overlayBlocks(node.overlay, selector, closed, inPlace));
    }
    if (node.kind === "frame" && node.scroll) {
      blocks.push(
        block(selector, [
          ["max-block-size", length(node.scroll.block)],
          ["overflow-y", "auto"],
          ["overscroll-behavior", "contain"],
        ]),
      );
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
      if (declarations.length === 0) continue;
      blocks.push(`/* ${rule.id} */\n${block(partSelector(rootSelector, partId), declarations)}`);
    }
  }

  return `${blocks.join("\n\n")}\n`;
}
