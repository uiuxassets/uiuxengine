import { cssVar } from "@uiuxengine/tokens";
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
  type PartOverride,
  type RuleCondition,
  type Sizing,
  type TextStyle,
  type TokenRef,
  walkDesign,
} from "./design.ts";
import { componentClass, kebab } from "./design-resolve.ts";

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

function sizing(
  axis: "width" | "height",
  value: Sizing,
  parent: FrameNode | undefined,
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

function layoutDeclarations(layout: Partial<Layout>, parent: FrameNode | undefined): Declarations {
  const out: Declarations = [];
  if (layout.direction)
    out.push(["flex-direction", layout.direction === "horizontal" ? "row" : "column"]);
  if (layout.align) out.push(["align-items", ALIGN[layout.align]]);
  if (layout.justify) out.push(["justify-content", JUSTIFY[layout.justify]]);
  if (layout.gap !== undefined) out.push(["gap", length(layout.gap)]);
  if (layout.padding?.x !== undefined) out.push(["padding-inline", length(layout.padding.x)]);
  if (layout.padding?.y !== undefined) out.push(["padding-block", length(layout.padding.y)]);
  if (layout.width) out.push(...sizing("width", layout.width, parent));
  if (layout.height) out.push(...sizing("height", layout.height, parent));
  if (layout.minWidth !== undefined) out.push(["min-width", length(layout.minWidth)]);
  if (layout.maxWidth !== undefined) out.push(["max-width", length(layout.maxWidth)]);
  if (layout.minHeight !== undefined) out.push(["min-height", length(layout.minHeight)]);
  if (layout.maxHeight !== undefined) out.push(["max-height", length(layout.maxHeight)]);
  return out;
}

function frameStyleDeclarations(style: Partial<FrameStyle>): Declarations {
  const out: Declarations = [];
  if (style.fill) out.push(["background-color", tokenValue(style.fill)]);
  if (style.stroke === "none") out.push(["box-shadow", "none"]);
  else if (style.stroke) {
    out.push([
      "box-shadow",
      `inset 0 0 0 ${length(style.stroke.width)} ${tokenValue(style.stroke.color)}`,
    ]);
  }
  if (style.radius !== undefined) out.push(["border-radius", length(style.radius)]);
  if (style.foreground) out.push(["color", tokenValue(style.foreground)]);
  return out;
}

function textStyleDeclarations(style: Partial<TextStyle>): Declarations {
  const out: Declarations = [];
  if (style.fontFamily) out.push(["font-family", tokenValue(style.fontFamily)]);
  if (style.fontSize !== undefined) out.push(["font-size", length(style.fontSize)]);
  if (style.lineHeight !== undefined) out.push(["line-height", length(style.lineHeight)]);
  if (style.fontWeight !== undefined) out.push(["font-weight", tokenValue(style.fontWeight)]);
  if (style.color) out.push(["color", tokenValue(style.color)]);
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

function baseDeclarations(node: DesignNode, parent: FrameNode | undefined): Declarations {
  switch (node.kind) {
    case "frame":
      return [
        ["display", node.inline ? "inline-flex" : "flex"],
        ["box-sizing", "border-box"],
        ...layoutDeclarations({ align: "start", ...node.layout }, parent),
        ...frameStyleDeclarations(node.style ?? {}),
      ];
    case "text":
      return [["white-space", "nowrap"], ...textStyleDeclarations(node.style)];
    case "icon":
      return [["display", "inline-flex"], ["flex", "none"], ...iconStyleDeclarations(node.style)];
  }
}

function overrideDeclarations(
  node: DesignNode,
  parent: FrameNode | undefined,
  override: PartOverride,
): Declarations {
  const style = override.style ?? {};
  switch (node.kind) {
    case "frame":
      return [
        ...layoutDeclarations(override.layout ?? {}, parent),
        ...frameStyleDeclarations(style),
      ];
    case "text":
      return textStyleDeclarations(style);
    case "icon":
      return iconStyleDeclarations(style);
  }
}

function block(selector: string, declarations: Declarations): string {
  const body = declarations.map(([property, value]) => `  ${property}: ${value};`).join("\n");
  return `${selector} {\n${body}\n}`;
}

/**
 * Emits plain CSS for a design definition. Every rule condition sits inside `:where()`, so all
 * rules for a part have the same specificity and the cascade follows rule order.
 */
export function emitCSS(contract: ComponentContract, design: DesignDefinition): string {
  const root = `.${componentClass(contract)}`;
  const parents = new Map<string, FrameNode | undefined>();
  const nodes = new Map<string, DesignNode>();
  walkDesign(design.root, (node, parent) => {
    parents.set(node.id, parent);
    nodes.set(node.id, node);
  });

  const propStates = Object.values(design.states).flatMap((state) =>
    state.kind === "prop" ? [`[data-${kebab(state.prop)}]`] : [],
  );
  const notPropState = propStates.length > 0 ? `:not(${propStates.join(", ")})` : "";

  const condition = (when: RuleCondition): string => {
    let selector = "";
    for (const [name, value] of Object.entries(when.props ?? {})) {
      selector += `[data-${kebab(name)}="${value}"]`;
    }
    if (when.state !== undefined) {
      const state = design.states[when.state];
      if (state?.kind === "interaction") {
        const pseudo = state.interaction === "hover" ? ":hover" : ":active";
        selector += `:is(${pseudo}, [data-state="${when.state}"])${notPropState}`;
      } else if (state?.kind === "prop") {
        selector += `[data-${kebab(state.prop)}]`;
      }
    }
    for (const name of when.absent ?? []) selector += `:not([data-has-${kebab(name)}])`;
    return selector;
  };

  const partSelector = (rootSelector: string, id: string): string => {
    const chain: string[] = [];
    let current = nodes.get(id);
    while (current && current.id !== design.root.id) {
      chain.unshift(`[data-part="${current.id}"]`);
      current = parents.get(current.id);
    }
    return [rootSelector, ...chain].join(" > ");
  };

  const blocks: string[] = [
    `/* Generated from the ${contract.id} design definition. Do not edit. */`,
  ];

  walkDesign(design.root, (node, parent) => {
    const selector = partSelector(root, node.id);
    blocks.push(block(selector, baseDeclarations(node, parent)));
    if (node.kind === "icon") {
      blocks.push(
        block(`${selector} > svg`, [
          ["display", "block"],
          ["width", "100%"],
          ["height", "100%"],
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
      const declarations = overrideDeclarations(node, parents.get(partId), override);
      if (declarations.length === 0) continue;
      blocks.push(`/* ${rule.id} */\n${block(partSelector(rootSelector, partId), declarations)}`);
    }
  }

  return `${blocks.join("\n\n")}\n`;
}
