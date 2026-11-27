import { createManifest, type EngineManifest } from "@uiuxengine/core";
import { emitCSS } from "@uiuxengine/core/css";
import { collections, iconDefaults } from "@uiuxengine/tokens";
import { buttonContract } from "./button/button.contract.ts";
import { buttonDesign } from "./button/button.design.ts";

export { buttonContract } from "./button/button.contract.ts";
export { buttonDesign } from "./button/button.design.ts";

export const ENGINE_VERSION = "0.1.0";

/** Every Engine component, as contract and design pairs. */
export const components = [{ contract: buttonContract, design: buttonDesign }] as const;

export function buildManifest(): EngineManifest {
  return createManifest({
    engineVersion: ENGINE_VERSION,
    collections,
    iconDefaults: iconDefaults(),
    components,
  });
}

/** Generated files of this package, keyed by path relative to `generated/`. */
export function componentArtifacts(): Record<string, string> {
  const files: Record<string, string> = {};
  for (const { contract, design } of components) {
    files[`${contract.name}.css`] = emitCSS(contract, design);
  }
  files["engine.manifest.json"] = `${JSON.stringify(buildManifest(), null, 2)}\n`;
  return files;
}
