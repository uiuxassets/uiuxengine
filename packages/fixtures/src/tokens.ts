import { parseHex } from "@uiuxengine/tokens";
import { FIXTURE_NAMESPACE } from "./revisions.ts";

/**
 * A token override file as a project writes it (ADR 0039): a project primitive, the primary
 * action pointed at it in light and at an Engine primitive in dark, and a taller compact control
 * with the icon inset that keeps it square when it shows only an icon.
 * Check it with `checkTokenOverrides` before use.
 */
export const fixtureTokenFile = {
  tokenOverridesVersion: 3,
  engineVersion: "0.5.0",
  namespace: FIXTURE_NAMESPACE,
  primitives: {
    [FIXTURE_NAMESPACE]: {
      brand: { "600": { $type: "color", $value: parseHex("#5b3df5") } },
    },
  },
  overrides: {
    "color-mode": {
      light: {
        color: {
          action: {
            primary: { bg: { $type: "color", $value: `{${FIXTURE_NAMESPACE}.brand.600}` } },
          },
        },
      },
      dark: {
        color: { action: { primary: { bg: { $type: "color", $value: "{palette.blue.700}" } } } },
      },
    },
    density: {
      compact: {
        control: {
          height: { md: { $type: "dimension", $value: "{size.32}" } },
          "padding-icon": { md: { $type: "dimension", $value: "{size.8}" } },
        },
      },
    },
  },
};

/** The paths the file overrides, in any mode. */
export const fixtureOverriddenPaths = [
  "color.action.primary.bg",
  "control.height.md",
  "control.padding-icon.md",
];
