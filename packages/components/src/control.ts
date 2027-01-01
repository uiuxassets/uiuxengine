import { prop, type Rule } from "@uiuxengine/core";
import { token } from "@uiuxengine/tokens";

/** The sizes every control shares, so that controls of one size line up (ADR 0066). */
export const CONTROL_SIZES = ["sm", "md", "lg"] as const;
export type ControlSize = (typeof CONTROL_SIZES)[number];

/** The `size` prop of a control. */
export const controlSize = () =>
  prop.enum(CONTROL_SIZES, {
    default: "md",
    description:
      "Size within the current density. Controls of one size are equally high, so give those in a row the same one.",
  });

/** The density tokens of one control size. */
export const controlTokens = (size: ControlSize) =>
  ({
    height: token(`control.height.${size}`),
    paddingX: token(`control.padding-x.${size}`),
    paddingIcon: token(`control.padding-icon.${size}`),
    gap: token(`control.gap.${size}`),
    iconSize: token(`icon.size.${size}`),
  }) as const;

/** The rules for the sizes that differ from the base, which is drawn at `md`. */
export function sizeRules(set: (size: ControlSize) => Rule["set"]): Rule[] {
  return CONTROL_SIZES.filter((size) => size !== "md").map((size) => ({
    id: `size-${size}`,
    when: { props: { size } },
    set: set(size),
  }));
}
