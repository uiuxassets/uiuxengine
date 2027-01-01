import {
  type CompositeTokenType,
  dataAttribute,
  isCompositeType,
  type TokenType,
} from "@uiuxengine/tokens";
import {
  acceptedIds,
  acceptsComponent,
  isContentItem,
  ownerProps,
  slotItems,
} from "./composition.ts";
import type { ComponentContract, ContentSlotDef, PropDef } from "./contract.ts";
import {
  type ContentItem,
  type DesignDefinition,
  type DesignNode,
  type FrameStyle,
  type IconStyle,
  type Indicator,
  type InstanceNode,
  isPropBinding,
  isTokenRef,
  type Overlay,
  type PointerState,
  type SlotNode,
  type StateDimension,
  type TextLayout,
  type TextStyle,
  walkDesign,
} from "./design.ts";
import { emittedAttributes, pickTextLayout, TEXT_LAYOUT_KEYS } from "./design-resolve.ts";
import { iconRefProblem } from "./icon.ts";
import type { Issue } from "./issues.ts";
import { dimensionValues } from "./states.ts";
import { isPresent, reservedNameProblem, validateProps } from "./validate.ts";

const PART_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

const STYLE_KEYS: Record<DesignNode["kind"], ReadonlySet<string>> = {
  frame: new Set<keyof FrameStyle>(["fill", "stroke", "radius", "foreground", "shadow", "ring"]),
  text: new Set<keyof TextStyle>([
    "typography",
    "fontFamily",
    "fontSize",
    "lineHeight",
    "fontWeight",
    "color",
    "decoration",
    "fontStyle",
  ]),
  icon: new Set<keyof IconStyle>(["size", "color"]),
  // Owned instances and slot items style themselves.
  instance: new Set(),
  slot: new Set(),
};

/** Style keys that take a composite token, and its type. */
const COMPOSITE_KEYS: Readonly<Record<string, CompositeTokenType>> = {
  typography: "typography",
  shadow: "shadow",
};

const POINTER_STATES: readonly string[] = ["rest", "hover", "pressed"] satisfies PointerState[];

const FONT_KEYS = ["fontFamily", "fontSize", "lineHeight", "fontWeight"] as const;

/** Every token path a design binds to, in first-use order. */
export function collectTokenRefs(design: DesignDefinition): string[] {
  const paths = new Set<string>();
  const visit = (value: unknown) => {
    if (isTokenRef(value)) paths.add(value.token);
    else if (typeof value === "object" && value !== null) Object.values(value).forEach(visit);
  };
  visit(design.root);
  visit(design.rules);
  return [...paths];
}

const CONDITION_KEYS: ReadonlySet<string> = new Set(["props", "states", "present", "absent"]);

export interface ValidateDesignOptions {
  /** Reports token bindings to paths for which this returns false. */
  hasToken?: (path: string) => boolean;
  /** Reports bindings to tokens of the wrong type: composites only where a composite goes. */
  tokenType?: (path: string) => TokenType | undefined;
  /**
   * The contracts of other components, by id. Owned instances, slot placeholders and the items a
   * slot labels are checked against them, and a component it doesn't know is reported.
   */
  component: (id: string) => ComponentContract | undefined;
  /** The designs of other components, by id. An indicator is checked against its items' designs. */
  design?: (id: string) => DesignDefinition | undefined;
}

/** Checks a design definition against its contract. A build-time check for authors. */
export function validateDesign(
  design: DesignDefinition,
  contract: ComponentContract,
  options: ValidateDesignOptions,
): Issue[] {
  const issues: Issue[] = [];
  const problem = (path: string, message: string) =>
    issues.push({ code: "invalid_definition", path, message });
  const props = contract.props;
  const slots = contract.slots ?? {};
  const known = (name: string) => Object.hasOwn(props, name) || Object.hasOwn(slots, name);

  if (design.component !== contract.id) {
    problem("component", `Design is for "${design.component}", contract is "${contract.id}".`);
  }

  for (const axis of design.axes) {
    if (props[axis]?.kind !== "enum") problem(`axes.${axis}`, `"${axis}" must be an enum prop.`);
  }

  const states = Object.entries(design.states);
  const kinds = new Set<string>();
  for (const [name, state] of states) {
    const path = `states.${name}`;
    if (state.kind === "prop" && props[state.prop]?.kind !== "boolean") {
      problem(path, `"${state.prop}" must be a boolean prop.`);
    }
    const dimension = state;
    if (dimension.kind === "prop" && design.axes.includes(dimension.prop)) {
      problem(path, `"${dimension.prop}" is a variant axis.`);
    }
    if (dimension.kind === "pointer" || dimension.kind === "focus") {
      if (kinds.has(dimension.kind))
        problem(path, `Only one ${dimension.kind} dimension is allowed.`);
      kinds.add(dimension.kind);
    }
    if (dimension.kind !== "prop" && reservedNameProblem(name)) {
      problem(path, reservedNameProblem(name) as string);
    }
    if (dimension.kind === "state" && contract.state?.[dimension.state]?.kind !== "boolean") {
      problem(path, `"${dimension.state}" must be a boolean state.`);
    }
    if (dimension.kind === "pointer") {
      const values = dimension.values;
      if (values[0] !== "rest") problem(path, 'A pointer dimension starts with "rest".');
      if (new Set(values).size !== values.length) problem(path, "Pointer values repeat.");
      for (const value of values) {
        if (!POINTER_STATES.includes(value)) problem(path, `"${value}" isn't a pointer state.`);
      }
    }
    if (dimension.kind === "prop") {
      for (const target of dimension.suppresses ?? []) {
        const suppressed = design.states[target] as StateDimension | undefined;
        if (!suppressed) problem(path, `Can't suppress unknown dimension "${target}".`);
        else if (suppressed.kind === "prop") {
          problem(path, `Can't suppress "${target}". Props can't be suppressed.`);
        }
      }
    }
  }
  const sources = new Map<string, string>();
  for (const [name, source] of emittedAttributes(design)) {
    const earlier = sources.get(name);
    if (earlier) {
      problem("states", `${dataAttribute(name)} would come from both ${earlier} and ${source}.`);
    } else sources.set(name, source);
  }
  for (const [state, value] of Object.entries(design.previewState ?? {})) {
    if (contract.state?.[state]?.kind !== "boolean" || value !== true) {
      problem(`previewState.${state}`, `"${state}" must be a boolean state, held on.`);
    } else if (
      states.some(([, dimension]) => dimension.kind === "state" && dimension.state === state)
    ) {
      problem(`previewState.${state}`, `"${state}" is a state dimension, which previews vary.`);
    }
  }

  /** Text and icons need a color of their own or a frame's foreground: no platform has a default. */
  const colored = (node: DesignNode, foreground: boolean) => {
    if (node.kind === "frame") {
      const inherited = foreground || node.style?.foreground !== undefined;
      for (const child of node.children) colored(child, inherited);
    } else if (
      (node.kind === "text" || node.kind === "icon") &&
      !foreground &&
      !node.style?.color
    ) {
      problem(
        `nodes.${node.id}`,
        `"${node.id}" has no color. Set its style.color, or a foreground on a frame around it.`,
      );
    }
  };
  colored(design.root, false);

  const nodes = new Map<string, DesignNode>();
  let indicators = 0;
  /** Every style a part can get: its base style and each rule's override. */
  const styles = new Map<string, object[]>();
  if (design.root.id !== "root") problem("root.id", 'The root node id must be "root".');
  walkDesign(design.root, (node) => {
    const path = `nodes.${node.id}`;
    if (!PART_ID.test(node.id)) problem(path, `"${node.id}" must be kebab-case.`);
    if (nodes.has(node.id)) problem(path, `Duplicate node id "${node.id}".`);
    nodes.set(node.id, node);
    for (const condition of node.visibleWhen ?? []) {
      if (!known(condition.prop))
        problem(path, `visibleWhen uses unknown prop "${condition.prop}".`);
    }
    if (node.kind === "text") {
      if ("prop" in node.content) {
        if (props[node.content.prop]?.kind !== "text") {
          problem(path, `Content "${node.content.prop}" must be a text prop.`);
        }
      } else {
        const { state, slot, empty } = node.content.selectedText;
        if (contract.state?.[state]?.kind !== "text") {
          problem(path, `"${state}" must be a text state.`);
        }
        if (slots[slot]?.kind !== "content") problem(path, `"${slot}" isn't a content slot.`);
        const keyed = contract.constraints?.some(
          (constraint) =>
            constraint.kind === "keyOf" && constraint.state === state && constraint.slot === slot,
        );
        if (!keyed) problem(path, `Needs a keyOf("${state}", "${slot}") constraint.`);
        if (empty !== undefined && props[empty]?.kind !== "text") {
          problem(path, `"${empty}" must be a text prop.`);
        }
      }
      for (const message of textLayoutProblems(node.layout ?? {})) problem(path, message);
    }
    if (node.kind === "frame" && node.scroll) {
      const path = `nodes.${node.id}.scroll`;
      if ("inline" in node.scroll && node.layout.direction !== "horizontal") {
        problem(path, "Only a horizontal frame scrolls sideways.");
      }
      if ("block" in node.scroll && node.scroll.block === "fill" && node.layout.height !== "fill") {
        problem(path, "A frame that scrolls in the height it is given has the height `fill`.");
      }
    }
    if (node.kind === "frame" && node.overlay) {
      const { open } = node.overlay;
      if (contract.state?.[open]?.kind !== "boolean")
        problem(path, `"${open}" must be a boolean state.`);
      const followed = Object.values(design.states).some(
        (dimension) => dimension.kind === "state" && dimension.state === open,
      );
      if (!followed) problem(path, `A state dimension must follow "${open}".`);
      for (const message of placementProblems(node.overlay)) problem(path, message);
    }
    if (node.kind === "icon") {
      if ("slot" in node.source) {
        if (slots[node.source.slot]?.kind !== "icon")
          problem(path, `"${node.source.slot}" isn't an icon slot.`);
      } else {
        const iconProblem = iconRefProblem(node.source.icon);
        if (iconProblem) problem(path, `Icon ${iconProblem}.`);
      }
      if (node.placeholder) {
        const iconProblem = iconRefProblem(node.placeholder);
        if (iconProblem) problem(path, `Placeholder icon ${iconProblem}.`);
      }
    }
    if (node.kind === "instance") {
      checkInstance(node, contract, options.component, path, problem);
    }
    if ((node.kind === "frame" || node.kind === "slot") && node.layout.wraps !== undefined) {
      const problems = wrapProblems(node.layout);
      for (const message of problems) problem(path, message);
    }
    if (node.kind === "slot") {
      const slot = slots[node.source.slot];
      if (slot?.kind !== "content") {
        problem(path, `"${node.source.slot}" isn't a content slot.`);
      } else {
        const items = node.placeholder ?? [];
        if (!slot.multiple && items.length > 1) problem(path, "The slot takes one item.");
        if (node.indicator) {
          indicators += 1;
          if (indicators > 1) problem(path, "A design has at most one indicator.");
          checkIndicator(node.indicator, slot, options, path, problem);
        }
        checkItemProps(node, slot, contract, options.component, path, problem);
        items.forEach((item, index) => {
          checkContent(item, slot, options.component, `${path}.placeholder.${index}`, 0, problem);
        });
      }
    }
    const style = "style" in node ? (node.style ?? {}) : {};
    checkStyleKeys(node.kind, style, path, problem);
    styles.set(node.id, [style]);
  });

  const covering = new Map(
    Object.entries(contract.semantics.parts ?? {}).flatMap(([part, { covers }]) =>
      covers === undefined ? [] : [[part, covers] as const],
    ),
  );
  for (const [name, dimension] of states) {
    if ((dimension.kind === "pointer" || dimension.kind === "focus") && dimension.part) {
      if (!nodes.has(dimension.part) && !covering.has(dimension.part))
        problem(`states.${name}`, `Unknown part "${dimension.part}".`);
    }
  }
  walkDesign(design.root, (node) => {
    if (node.kind !== "frame" || !node.overlay) return;
    const { anchor } = node.overlay;
    const anchorNode = nodes.get(anchor);
    const contains = (outer: DesignNode, id: string) => {
      let found = false;
      walkDesign(outer, (child) => {
        found ||= child.id === id;
      });
      return found;
    };
    if (!anchorNode) problem(`nodes.${node.id}`, `Unknown anchor part "${anchor}".`);
    else if (contains(node, anchor) || contains(anchorNode, node.id)) {
      problem(`nodes.${node.id}`, `The overlay and "${anchor}" can't be or contain each other.`);
    }
  });
  for (const part of contract.semantics.describedBy ?? []) {
    if (!nodes.has(part)) problem("semantics", `describedBy names "${part}", which isn't a part.`);
  }
  for (const [part, semantics] of Object.entries(contract.semantics.parts ?? {})) {
    const path = `semantics.parts.${part}`;
    if (semantics.covers !== undefined) {
      if (nodes.has(part)) problem(path, `"${part}" covers a part, so it can't be one.`);
      if (nodes.get(semantics.covers)?.kind !== "frame") {
        problem(path, `covers names "${semantics.covers}", which isn't a frame.`);
      }
    } else if (!nodes.has(part)) {
      problem(path, `The contract's semantic part "${part}" has no design part.`);
    }
    if (semantics.labelledBy !== undefined && !nodes.has(semantics.labelledBy)) {
      problem(path, `labelledBy names "${semantics.labelledBy}", which isn't a part.`);
    }
    for (const described of semantics.describedBy ?? []) {
      if (!nodes.has(described)) {
        problem(path, `describedBy names "${described}", which isn't a part.`);
      }
    }
    // An owned instance keeps its own role and name; its owner adds relationships and states.
    const node = nodes.get(part);
    const own = node?.kind === "instance" ? options.component(node.component) : undefined;
    if (own) {
      const element = own.semantics.nativeElement ?? "div";
      if (semantics.role !== own.semantics.role || (semantics.nativeElement ?? "div") !== element) {
        problem(
          path,
          `"${part}" is a ${own.name}, so its role is "${own.semantics.role}" on a <${element}>.`,
        );
      }
      if (semantics.label !== undefined || semantics.labelledBy !== undefined) {
        problem(path, `"${part}" is a ${own.name}, which names itself.`);
      }
    }
  }
  for (const [slot, semantics] of Object.entries(contract.semantics.slots ?? {})) {
    const path = `semantics.slots.${slot}`;
    for (const part of [semantics.labelledBy ?? [], semantics.describedBy ?? []].flat()) {
      if (!nodes.has(part)) problem(path, `"${part}" isn't a part.`);
    }
    const def = contract.slots?.[slot];
    for (const id of def?.kind === "content" ? acceptedIds(def) : []) {
      const item = options.component(id);
      if (item && item.semantics.labelable === undefined) {
        problem(path, `"${slot}" takes ${id}, which declares no labelable element.`);
      }
    }
  }

  const ruleIds = new Set<string>();
  for (const rule of design.rules) {
    const path = `rules.${rule.id}`;
    if (ruleIds.has(rule.id)) problem(path, `Duplicate rule id "${rule.id}".`);
    ruleIds.add(rule.id);
    for (const [name, value] of Object.entries(rule.when.props ?? {})) {
      const def = props[name];
      if (!design.axes.includes(name) || def?.kind !== "enum") {
        problem(path, `"${name}" is not a variant axis.`);
      } else if (!def.values.includes(value)) {
        problem(path, `"${value}" is not a value of "${name}".`);
      }
    }
    for (const key of Object.keys(rule.when)) {
      if (!CONDITION_KEYS.has(key)) problem(path, `"${key}" isn't a rule condition.`);
    }
    for (const [name, value] of Object.entries(rule.when.states ?? {})) {
      const dimension = design.states[name];
      if (!dimension) problem(path, `Unknown state dimension "${name}".`);
      else if (!dimensionValues(dimension).includes(value)) {
        problem(path, `${JSON.stringify(value)} is not a value of "${name}".`);
      }
    }
    for (const name of [...(rule.when.present ?? []), ...(rule.when.absent ?? [])]) {
      if (!known(name)) problem(path, `"${name}" is not a prop or slot.`);
    }
    for (const name of rule.when.present ?? []) {
      if (rule.when.absent?.includes(name)) {
        problem(path, `"${name}" can't be both present and absent, so the rule never applies.`);
      }
    }
    for (const [partId, override] of Object.entries(rule.set)) {
      const node = nodes.get(partId);
      if (!node) {
        problem(path, `Unknown part "${partId}".`);
        continue;
      }
      if (override.layout && node.kind === "text") {
        const allowed: readonly string[] = TEXT_LAYOUT_KEYS;
        for (const key of Object.keys(override.layout)) {
          if (!allowed.includes(key)) problem(path, `"${partId}" is a text; it can't set ${key}.`);
        }
        const merged = { ...node.layout, ...pickTextLayout(override.layout) };
        for (const message of textLayoutProblems(merged)) problem(`${path}.${partId}`, message);
      } else if (override.layout && node.kind !== "frame" && node.kind !== "slot") {
        const sizing = node.kind === "instance" ? ["width", "height"] : [];
        for (const key of Object.keys(override.layout)) {
          if (!sizing.includes(key)) {
            problem(
              path,
              `"${partId}" can't set ${key}. A parent sets only its children's sizing.`,
            );
          }
        }
      }
      if (override.layout && (node.kind === "frame" || node.kind === "slot")) {
        for (const message of wrapProblems({ ...node.layout, ...override.layout })) {
          problem(`${path}.${partId}`, message);
        }
      }
      if (override.overlay) {
        if (node.kind !== "frame" || !node.overlay) {
          problem(path, `"${partId}" isn't an overlay, so a rule can't place it.`);
        } else {
          for (const message of placementProblems({ ...node.overlay, ...override.overlay })) {
            problem(`${path}.${partId}`, message);
          }
        }
      }
      checkStyleKeys(node.kind, override.style ?? {}, `${path}.${partId}`, problem);
      if (override.style) styles.get(partId)?.push(override.style);
    }
  }

  for (const [partId, list] of styles) {
    const keys = new Set(list.flatMap((style) => Object.keys(style)));
    const fonts = FONT_KEYS.filter((key) => keys.has(key));
    if (keys.has("typography") && fonts.length > 0) {
      problem(
        `nodes.${partId}`,
        `Uses a typography token and sets ${fonts.join(", ")}. Use one or the other.`,
      );
    }
  }

  if (options.hasToken) {
    for (const tokenPath of collectTokenRefs(design)) {
      if (!options.hasToken(tokenPath)) problem("tokens", `Unknown token "${tokenPath}".`);
    }
  }
  if (options.tokenType) {
    const typeOf = options.tokenType;
    for (const [partId, list] of styles) {
      for (const style of list) {
        for (const [key, value] of Object.entries(style)) {
          const refs = isTokenRef(value)
            ? [value]
            : typeof value === "object" && value !== null
              ? Object.values(value).filter(isTokenRef)
              : [];
          for (const ref of refs) {
            const actual = typeOf(ref.token);
            if (actual === undefined) continue;
            const expected = COMPOSITE_KEYS[key];
            if (expected ? actual !== expected : isCompositeType(actual)) {
              problem(
                `nodes.${partId}`,
                expected
                  ? `${key} must be a ${expected} token; "${ref.token}" is ${actual}.`
                  : `${key} can't use the ${actual} token "${ref.token}".`,
              );
            }
          }
        }
      }
    }
  }
  return issues;
}

/** Only a row wraps: Figma has no column that does, and a column in CSS needs a height for it. */
function wrapProblems(layout: { direction: string; wraps?: unknown }): string[] {
  if (layout.wraps === undefined) return [];
  if (layout.wraps !== true) return ["wraps is true, or left out."];
  return layout.direction === "horizontal" ? [] : ["Only a horizontal frame wraps."];
}

/**
 * What makes a text layout mean different things on different platforms. Figma wraps any text with
 * a set width, so a text that neither wraps nor truncates must hug.
 */
function textLayoutProblems(layout: TextLayout): string[] {
  const problems: string[] = [];
  const { wrap = "none", truncate = "none", maxLines, width } = layout;
  if (wrap !== "none" && wrap !== "words") problems.push(`wrap "${wrap}" isn't "none" or "words".`);
  if (truncate !== "none" && truncate !== "end") {
    problems.push(`truncate "${truncate}" isn't "none" or "end".`);
  }
  const wraps = wrap === "words";
  const truncates = truncate === "end";
  if (maxLines !== undefined) {
    if (!Number.isInteger(maxLines) || maxLines < 1) {
      problems.push("maxLines must be a whole number of at least 1.");
    }
    if (!truncates) problems.push('maxLines needs truncate: "end".');
    if (maxLines > 1 && !wraps) problems.push('More than one line needs wrap: "words".');
  } else if (wraps && truncates) {
    problems.push("A wrapping text that truncates needs maxLines.");
  }
  const sized = width === "fill" || (typeof width === "object" && width !== null);
  // A text that hugs is cut at its `maxWidth`, as the name on a document tab is.
  const limited = truncates && !wraps && layout.maxWidth !== undefined;
  if ((wraps || truncates) && !sized && !limited) {
    problems.push("A text that wraps or truncates needs a width: fill or fixed.");
  }
  if (!wraps && !truncates && (sized || layout.maxWidth !== undefined)) {
    problems.push(
      "A text that neither wraps nor truncates hugs its content. Let it wrap or truncate.",
    );
  }
  return problems;
}

/** Whether a child prop can follow a parent prop: the same kind, and no enum values it lacks. */
function bindingProblem(parent: PropDef | undefined, child: PropDef, name: string, prop: string) {
  if (!parent) return `binds "${name}" to unknown prop "${prop}".`;
  if (parent.kind !== child.kind) {
    return `binds "${name}", a ${child.kind} prop, to "${prop}", which is ${parent.kind}.`;
  }
  if (parent.kind === "enum" && child.kind === "enum") {
    const missing = parent.values.filter((value) => !child.values.includes(value));
    if (missing.length > 0) {
      return `binds "${name}" to "${prop}", which can be ${missing.map((v) => `"${v}"`).join(", ")}. "${name}" can't.`;
    }
  }
  return undefined;
}

function checkInstance(
  node: InstanceNode,
  contract: ComponentContract,
  lookup: ValidateDesignOptions["component"],
  path: string,
  problem: (path: string, message: string) => void,
) {
  if (node.component === contract.id) problem(path, "A component can't contain itself.");
  for (const key of Object.keys(node.layout ?? {})) {
    if (key !== "width" && key !== "height") problem(path, `"${key}" isn't sizing.`);
  }
  const child = lookup(node.component);
  if (!child) {
    problem(path, `Unknown component "${node.component}".`);
    return;
  }
  const literals: Record<string, unknown> = {};
  const bound = new Set<string>();
  for (const [name, value] of Object.entries(node.props)) {
    if (!isPropBinding(value)) {
      literals[name] = value;
      continue;
    }
    bound.add(name);
    const def = child.props[name];
    if (!def && child.slots?.[name]?.kind === "icon") {
      if (contract.slots?.[value.prop]?.kind !== "icon") {
        problem(
          path,
          `The instance binds icon slot "${name}" to "${value.prop}", not an icon slot.`,
        );
      }
      continue;
    }
    if (!def) {
      problem(path, `"${child.name}" has no prop "${name}".`);
      continue;
    }
    const parent = contract.props[value.prop];
    const mismatch = bindingProblem(parent, def, name, value.prop);
    if (mismatch) problem(path, `The instance ${mismatch}`);
    else if (def.required && !parent?.required && parent?.default === undefined) {
      problem(path, `"${name}" is required by "${child.name}", but "${value.prop}" may be absent.`);
    }
  }
  // What a bound prop holds is only known on an instance of the parent, so a constraint that a bound
  // prop can meet isn't checked here.
  const constraints = child.constraints?.filter((constraint) => {
    if (constraint.kind === "requireOneOf") return !constraint.props.some((p) => bound.has(p));
    return constraint.kind !== "requires" || !bound.has(constraint.requires);
  });
  const checked = { ...child, constraints: constraints ?? [] };
  for (const issue of validateProps(checked, literals).issues) {
    const name = issue.path.split(".")[0] ?? "";
    if (bound.has(name)) continue;
    problem(path, `${issue.path ? `${issue.path}: ` : ""}${issue.message}`);
  }
  for (const constraint of constraints ?? []) {
    if (constraint.kind !== "requires" || !bound.has(constraint.prop)) continue;
    if (isPresent(literals[constraint.requires])) continue;
    problem(
      path,
      `${constraint.prop}: ${constraint.message ?? `"${constraint.prop}" needs "${constraint.requires}" as well.`}`,
    );
  }
}

/**
 * Checks an indicator against the items its slot accepts: each holds the state, set by its owner,
 * and draws the part, the same for every value of its props, so one layer can take its look. Axes
 * its owner sets are the same for every item, and may change anything but that look.
 */
function checkIndicator(
  indicator: Indicator,
  slot: ContentSlotDef,
  options: ValidateDesignOptions,
  path: string,
  problem: (path: string, message: string) => void,
) {
  const at = `${path}.indicator`;
  if (!slot.multiple) problem(at, "An indicator moves between items, so the slot takes several.");
  if (slot.accepts === "any") problem(at, "An indicator draws its items, so the slot names them.");
  if (indicator.duration !== undefined) {
    const type = isTokenRef(indicator.duration)
      ? options.tokenType?.(indicator.duration.token)
      : undefined;
    if (!isTokenRef(indicator.duration)) problem(at, "duration must be a duration token.");
    else if (type !== undefined && type !== "duration") {
      problem(at, `duration must be a duration token; "${indicator.duration.token}" is ${type}.`);
    }
  }
  for (const id of acceptedIds(slot)) {
    const item = options.component(id);
    if (!item) continue;
    const state = item.state?.[indicator.state];
    if (state?.kind !== "boolean" || state.event !== undefined) {
      problem(at, `"${indicator.state}" must be a boolean state that ${id}'s owner sets.`);
    }
    const design = options.design?.(id);
    if (!design) continue;
    const follows = Object.values(design.states).some(
      (dimension) => dimension.kind === "state" && dimension.state === indicator.state,
    );
    if (!follows) problem(at, `A state dimension of ${id} must follow "${indicator.state}".`);
    const own = design.axes.filter((axis) => !ownerProps(item).includes(axis));
    if (own.length > 0) {
      problem(at, `${id} sets its own ${own.join(" and ")}, so one layer can't draw its items.`);
    }
    for (const rule of design.rules) {
      const look = rule.when.props ? Object.keys(rule.set[indicator.part]?.style ?? {}) : [];
      const drawn = look.filter((key) => LOOK_KEYS.has(key));
      if (drawn.length > 0) {
        problem(at, `Rule "${rule.id}" of ${id} gives ${drawn.join(" and ")} by a prop.`);
      }
    }
    const frames: string[] = [];
    walkDesign(design.root, (node) => {
      if (node.kind === "frame") frames.push(node.id);
    });
    if (!frames.includes(indicator.part)) {
      problem(at, `"${indicator.part}" isn't a frame of ${id}.`);
    }
  }
}

const SIDES: readonly string[] = ["block-start", "block-end", "inline-start", "inline-end"];

/** What is wrong with where an overlay stands. */
function placementProblems({ side, align, flip }: Overlay): string[] {
  const problems: string[] = [];
  const axis = side.split("-")[0];
  if (!SIDES.includes(side)) problems.push(`side "${side}" isn't ${SIDES.join(", ")}.`);
  else if (flip !== undefined && flip !== axis) {
    problems.push(`flip "${flip}" isn't "${axis}", the axis of its side.`);
  }
  if (align !== "start" && align !== "center" && align !== "end") {
    problems.push(`align "${align}" isn't start, center or end.`);
  }
  return problems;
}

/** What an indicator's layer draws of the part it covers. */
const LOOK_KEYS: ReadonlySet<string> = new Set(["fill", "stroke", "shadow", "radius"]);

/**
 * Checks the props a slot sets on its items. An enum is a prop of every item the slot accepts, which
 * its owner sets, with the values of the owner's own. A boolean is one of at least one of them, and
 * one the slot doesn't set is off.
 */
function checkItemProps(
  node: SlotNode,
  slot: ContentSlotDef,
  contract: ComponentContract,
  lookup: ValidateDesignOptions["component"],
  path: string,
  problem: (path: string, message: string) => void,
) {
  const at = `${path}.itemProps`;
  const set = Object.entries(node.itemProps ?? {});
  if (slot.accepts === "any" && set.length > 0) {
    problem(at, "A slot that sets props of its items names the components it accepts.");
  }
  for (const [name, from] of set) {
    const kind = contract.props[from]?.kind;
    if (kind !== "enum" && kind !== "boolean") {
      problem(`${at}.${name}`, `"${from}" must be an enum or a boolean prop.`);
    }
    const items = acceptedIds(slot).flatMap((id) => lookup(id) ?? []);
    if (kind === "boolean" && !items.some((item) => ownerProps(item).includes(name))) {
      problem(`${at}.${name}`, `No item of the slot has a "${name}" that its owner sets.`);
    }
  }
  for (const id of acceptedIds(slot)) {
    const item = lookup(id);
    if (!item) continue;
    const owned = ownerProps(item);
    for (const [name, from] of set) {
      const own = contract.props[from];
      const def = item.props[name];
      if (own?.kind === "boolean" && def === undefined) continue;
      if (!owned.includes(name) || (own !== undefined && def?.kind !== own.kind)) {
        problem(`${at}.${name}`, `"${name}" must be a prop that ${id}'s owner sets.`);
      } else if (
        own?.kind === "enum" &&
        def?.kind === "enum" &&
        own.values.some((value) => !def.values.includes(value))
      ) {
        problem(`${at}.${name}`, `${id}'s "${name}" doesn't have every value of "${from}".`);
      }
    }
    for (const name of owned) {
      if (item.props[name]?.kind === "boolean") continue;
      if (!node.itemProps || !Object.hasOwn(node.itemProps, name)) {
        problem(at, `${id}'s "${name}" is set by its owner, so the slot sets it.`);
      }
    }
  }
}

/** Checks a content item against the components a slot accepts, and its own content in turn. */
function checkContent(
  item: ContentItem,
  slot: ContentSlotDef,
  lookup: ValidateDesignOptions["component"],
  path: string,
  depth: number,
  problem: (path: string, message: string) => void,
) {
  if (!isContentItem(item)) {
    problem(path, "Expected { component, props }.");
    return;
  }
  const child = lookup(item.component);
  if (!acceptsComponent(slot, child ?? { id: item.component })) {
    problem(path, `The slot doesn't accept "${item.component}".`);
    return;
  }
  if (!child) {
    problem(path, `Unknown component "${item.component}".`);
    return;
  }
  for (const name of ownerProps(child)) {
    if (item.props?.[name] !== undefined) {
      problem(`${path}.props.${name}`, `"${name}" is set by the component that holds the item.`);
    }
  }
  for (const issue of validateProps(child, item.props ?? {}).issues) {
    problem(`${path}.props${issue.path ? `.${issue.path}` : ""}`, issue.message);
  }
  if (depth >= 8) return;
  for (const [name, nestedSlot] of Object.entries(child.slots ?? {})) {
    if (nestedSlot.kind !== "content") continue;
    slotItems(item.props?.[name]).forEach((nested, index) => {
      checkContent(
        nested as ContentItem,
        nestedSlot,
        lookup,
        `${path}.props.${name}.${index}`,
        depth + 1,
        problem,
      );
    });
  }
}

function checkStyleKeys(
  kind: DesignNode["kind"],
  style: object,
  path: string,
  problem: (path: string, message: string) => void,
) {
  for (const key of Object.keys(style)) {
    if (!STYLE_KEYS[kind].has(key)) problem(path, `"${key}" doesn't apply to ${kind} nodes.`);
  }
  const { decoration, fontStyle } = style as TextStyle;
  if (kind === "text" && decoration !== undefined && !["underline", "none"].includes(decoration)) {
    problem(`${path}.decoration`, 'A decoration is "underline" or "none".');
  }
  if (kind === "text" && fontStyle !== undefined && !["italic", "normal"].includes(fontStyle)) {
    problem(`${path}.fontStyle`, 'A font style is "italic" or "normal".');
  }
}
