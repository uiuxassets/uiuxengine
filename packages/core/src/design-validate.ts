import type { ComponentContract } from "./contract.ts";
import {
  type DesignDefinition,
  type DesignNode,
  type FrameStyle,
  type IconStyle,
  isTokenRef,
  type TextStyle,
  walkDesign,
} from "./design.ts";
import { iconRefProblem } from "./icon.ts";
import type { Issue } from "./issues.ts";

const PART_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

const STYLE_KEYS: Record<DesignNode["kind"], ReadonlySet<string>> = {
  frame: new Set<keyof FrameStyle>(["fill", "stroke", "radius", "foreground"]),
  text: new Set<keyof TextStyle>(["fontFamily", "fontSize", "lineHeight", "fontWeight", "color"]),
  icon: new Set<keyof IconStyle>(["size", "color"]),
};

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

export interface ValidateDesignOptions {
  /** Reports token bindings to paths for which this returns false. */
  hasToken?: (path: string) => boolean;
}

/** Checks a design definition against its contract. A build-time check for authors. */
export function validateDesign(
  design: DesignDefinition,
  contract: ComponentContract,
  options: ValidateDesignOptions = {},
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
  if (states[0]?.[1].kind !== "default")
    problem("states", "The first state must be the default state.");
  for (const [name, state] of states) {
    if (state.kind === "prop" && props[state.prop]?.kind !== "boolean") {
      problem(`states.${name}`, `"${state.prop}" must be a boolean prop.`);
    }
  }

  const nodes = new Map<string, DesignNode>();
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
    if (node.kind === "text" && props[node.content.prop]?.kind !== "text") {
      problem(path, `Content "${node.content.prop}" must be a text prop.`);
    }
    if (node.kind === "icon") {
      if ("slot" in node.source) {
        if (!Object.hasOwn(slots, node.source.slot))
          problem(path, `Unknown slot "${node.source.slot}".`);
      } else {
        const iconProblem = iconRefProblem(node.source.icon);
        if (iconProblem) problem(path, `Icon ${iconProblem}.`);
      }
      if (node.placeholder) {
        const iconProblem = iconRefProblem(node.placeholder);
        if (iconProblem) problem(path, `Placeholder icon ${iconProblem}.`);
      }
    }
    checkStyleKeys(
      node.kind,
      node.kind === "frame" ? (node.style ?? {}) : node.style,
      path,
      problem,
    );
  });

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
    if (rule.when.state !== undefined && !Object.hasOwn(design.states, rule.when.state)) {
      problem(path, `Unknown state "${rule.when.state}".`);
    }
    for (const name of rule.when.absent ?? []) {
      if (!known(name)) problem(path, `"${name}" is not a prop or slot.`);
    }
    for (const [partId, override] of Object.entries(rule.set)) {
      const node = nodes.get(partId);
      if (!node) {
        problem(path, `Unknown part "${partId}".`);
        continue;
      }
      if (override.layout && node.kind !== "frame") problem(path, `"${partId}" has no layout.`);
      checkStyleKeys(node.kind, override.style ?? {}, `${path}.${partId}`, problem);
    }
  }

  if (options.hasToken) {
    for (const tokenPath of collectTokenRefs(design)) {
      if (!options.hasToken(tokenPath)) problem("tokens", `Unknown token "${tokenPath}".`);
    }
  }
  return issues;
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
}
