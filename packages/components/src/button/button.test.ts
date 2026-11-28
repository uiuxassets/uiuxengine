import { applyDefaults, icon, resolveDesign, validateProps, validateSpec } from "@uiuxengine/core";
import { describe, expect, it } from "vitest";
import { buttonContract, buttonDesign } from "../index.ts";

describe("button design", () => {
  it("gives every variant a fill and a foreground in every state", () => {
    for (const variant of buttonContract.props.variant.values) {
      for (const state of Object.keys(buttonDesign.states)) {
        const props = applyDefaults(buttonContract, { variant, label: "Run", [state]: true });
        const root = resolveDesign(buttonDesign, { props, state });
        expect(root.style.fill, `${variant}/${state}`).toBeDefined();
        expect(root.style.foreground, `${variant}/${state}`).toBeDefined();
      }
    }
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
    const result = validateSpec(spec, {
      components: [buttonContract],
      hasIcon: (id) => id === "play",
      hasAction: (name) => name === "analysis.run",
    });
    expect(result.issues).toEqual([]);
  });
});
