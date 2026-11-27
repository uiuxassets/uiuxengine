import {
  collectTokenRefs,
  icon,
  resolveDesign,
  toJSONSchema,
  validateContract,
  validateDesign,
  validateProps,
  validateSpec,
} from "@uiuxengine/core";
import { emitCSS } from "@uiuxengine/core/css";
import { collections, createTokenResolver, emitTokensCSS } from "@uiuxengine/tokens";
import { describe, expect, it } from "vitest";
import { buildManifest, buttonContract, buttonDesign } from "../index.ts";

const resolver = createTokenResolver(collections);
const definedVariables = new Set(emitTokensCSS(collections).match(/--ue-[a-z0-9-]+(?=:)/g));

describe("button definition", () => {
  it("has a valid contract and design that bind only to semantic tokens", () => {
    expect(validateContract(buttonContract)).toEqual([]);
    expect(
      validateDesign(buttonDesign, buttonContract, {
        hasToken: (path) => {
          const collection = resolver.collectionOf(path);
          return collection !== undefined && collection.id !== "primitives";
        },
      }),
    ).toEqual([]);
  });

  it("binds every state of every variant to resolvable tokens", () => {
    for (const variant of buttonContract.props.variant.values) {
      for (const state of Object.keys(buttonDesign.states)) {
        const root = resolveDesign(buttonDesign, {
          props: { variant, size: "md", label: "Run", [state]: true },
          state,
        });
        expect(root.style.fill, `${variant}/${state}`).toBeDefined();
        expect(root.style.foreground, `${variant}/${state}`).toBeDefined();
      }
    }
    for (const path of collectTokenRefs(buttonDesign)) {
      for (const mode of ["light", "dark"]) {
        expect(() => resolver.resolve(path, { theme: mode })).not.toThrow();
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

describe("button CSS", () => {
  const css = emitCSS(buttonContract, buttonDesign);

  it("references only variables that tokens.css defines", () => {
    const used = new Set(css.match(/--ue-[a-z0-9-]+/g));
    expect([...used].filter((name) => !definedVariables.has(name))).toEqual([]);
  });

  it("changes when the design changes", () => {
    const changed = {
      ...buttonDesign,
      root: {
        ...buttonDesign.root,
        layout: { ...buttonDesign.root.layout, gap: { token: "control.gap.lg" } },
      },
    };
    expect(emitCSS(buttonContract, changed)).not.toBe(css);
  });

  it("is stable", () => {
    expect(css).toMatchSnapshot();
  });
});

describe("JSON schema", () => {
  it("is stable", () => {
    expect(toJSONSchema(buttonContract)).toMatchSnapshot();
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

describe("manifest", () => {
  const manifest = buildManifest();

  it("round-trips through JSON unchanged", () => {
    expect(JSON.parse(JSON.stringify(manifest))).toStrictEqual(manifest);
  });

  it("is deterministic", () => {
    expect(JSON.stringify(buildManifest())).toBe(JSON.stringify(manifest));
  });

  it("lists icon defaults and referenced icons", () => {
    expect(manifest.icons).toEqual({
      defaults: { style: "line", weight: "regular" },
      referenced: ["chevron-down", "plus", "spinner"],
    });
  });

  it("is stable", () => {
    expect(manifest).toMatchSnapshot();
  });
});
