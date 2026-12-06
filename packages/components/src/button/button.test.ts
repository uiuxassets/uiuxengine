import {
  applyDefaults,
  icon,
  previewCases,
  resolveDesign,
  specRegistry,
  validateProps,
  validateSpec,
} from "@uiuxengine/core";
import { describe, expect, it } from "vitest";
import { buttonContract, buttonDesign } from "../index.ts";

describe("button design", () => {
  it("gives every variant a fill and a foreground in every state", () => {
    for (const { axes, state, states, props } of previewCases(buttonContract, buttonDesign)) {
      const root = resolveDesign(buttonDesign, {
        props: applyDefaults(buttonContract, props),
        states,
      });
      expect(root.style.fill, `${axes.variant}/${state}`).toBeDefined();
      expect(root.style.foreground, `${axes.variant}/${state}`).toBeDefined();
    }
  });

  it("rings the focused button, and a disabled one can't take focus", () => {
    const ring = (props: Record<string, unknown>) =>
      resolveDesign(buttonDesign, {
        props: applyDefaults(buttonContract, { label: "Run", ...props }),
        states: { focus: true },
      }).style.ring;
    expect(ring({})).toBeDefined();
    expect(ring({ loading: true })).toBeDefined();
    expect(ring({ disabled: true })).toBeUndefined();
  });

  it("insets a side with an icon or the spinner as far as an icon-only button's sides", () => {
    const padding = (props: Record<string, unknown>, states: Record<string, boolean> = {}) =>
      resolveDesign(buttonDesign, { props: applyDefaults(buttonContract, props), states }).layout
        .padding;
    const label = { size: "sm", label: "Run" };
    const inset = { token: "control.padding-icon.sm" };
    const sm = { x: { token: "control.padding-x.sm" }, y: 0 };
    expect(padding(label)).toEqual(sm);
    expect(padding({ ...label, leadingIcon: icon("play") })).toEqual({ ...sm, start: inset });
    expect(padding({ ...label, trailingIcon: icon("chevron-down") })).toEqual({
      ...sm,
      end: inset,
    });
    expect(
      padding({ ...label, leadingIcon: icon("play"), trailingIcon: icon("chevron-down") }),
    ).toEqual({ ...sm, start: inset, end: inset });
    expect(padding({ ...label, loading: true }, { loading: true })).toEqual({
      ...sm,
      start: inset,
    });
    expect(padding({ size: "sm", leadingIcon: icon("gear") })).toEqual({ x: 0, y: 0 });
    expect(padding({ size: "sm", trailingIcon: icon("gear") })).toEqual({ x: 0, y: 0 });
  });
});

describe("button props validation", () => {
  const valid = (input: Record<string, unknown>) => validateProps(buttonContract, input);

  it("accepts labelled, icon-and-label and icon-only buttons", () => {
    expect(valid({ label: "Run analysis", variant: "primary" }).ok).toBe(true);
    expect(valid({ label: "Run", leadingIcon: icon("play") }).ok).toBe(true);
    expect(valid({ accessibleLabel: "Settings", leadingIcon: icon("gear") }).ok).toBe(true);
  });

  it("rejects an icon-only button without an accessible name", () => {
    const result = valid({ leadingIcon: icon("gear") });
    expect(result.ok).toBe(false);
    expect(result.issues).toEqual([
      expect.objectContaining({
        code: "constraint",
        message: "A button needs a label or an accessibleLabel.",
      }),
    ]);
  });

  it("rejects a button with neither label nor accessibleLabel", () => {
    expect(valid({}).issues.map((issue) => issue.code)).toEqual(["constraint", "constraint"]);
  });

  it("rejects unknown props, bad values and malformed icons", () => {
    const result = valid({
      label: "Run",
      variant: "huge",
      onClick: "steal()",
      leadingIcon: { type: "icon", id: "<svg>" },
    });
    expect(result.issues.map((issue) => issue.code).sort()).toEqual([
      "invalid_enum",
      "invalid_icon",
      "unknown_prop",
    ]);
  });
});

describe("agent spec", () => {
  it("accepts the button spec from the founding brief", () => {
    const spec = {
      component: "button",
      props: { variant: "primary", label: "Run analysis" },
      slots: { leadingIcon: { type: "icon", id: "play" } },
      events: { press: { action: "analysis.run" } },
    };
    const result = validateSpec(
      spec,
      specRegistry({
        components: [buttonContract],
        icons: ["play"],
        actions: { "analysis.run": { allowAgent: true } },
      }),
    );
    expect(result.issues).toEqual([]);
  });
});
