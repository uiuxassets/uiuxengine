import { type DesignNode, defineDesign, type FrameNode, type Rule } from "@uiuxengine/core";
import { buttonDesign } from "../button/button.design.ts";

/** Button's rules that a link has no use for: it never loads and is never disabled. */
const unshared = (rule: Rule) =>
  rule.id.startsWith("loading") || rule.id === "disabled" || rule.id === "ghost-disabled";

/** Designs are JSON. A copy keeps LinkButton's design its own data. */
function copy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

const button = copy(buttonDesign.root) as FrameNode;

const parts: DesignNode[] = (button.children ?? []).flatMap((part): DesignNode[] => {
  if (part.id === "spinner") return [];
  if (part.id === "label" && part.kind === "text") return [{ ...part, placeholder: "Link" }];
  const visibleWhen = part.visibleWhen?.filter((condition) => condition.prop !== "loading");
  return [{ ...part, ...(visibleWhen ? { visibleWhen } : {}) }];
});

/** A Button rule without what it sets on the spinner. */
function withoutSpinner(rule: Rule): Rule {
  const { spinner: _, ...set } = rule.set;
  return { ...rule, set };
}

/**
 * A Button's look on a link: Button's own parts and rules, without the spinner and without
 * loading and disabled, so the two stay alike (ADR 0050).
 */
export const linkButtonDesign = defineDesign({
  component: "engine.link-button",
  axes: ["variant", "size"],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover", "pressed"] },
    focus: { kind: "focus" },
  },
  root: { ...button, children: parts },
  rules: copy(buttonDesign.rules)
    .filter((rule) => !unshared(rule))
    .map(withoutSpinner),
});
