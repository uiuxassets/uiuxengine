import {
  createManifest,
  type DefinitionSet,
  ENGINE_NAMESPACE,
  type EngineManifest,
  type IdentityRecord,
  mergeDefinitionSets,
} from "@uiuxengine/core";
import { emitCSS } from "@uiuxengine/core/css";
import {
  applyTokenOverrides,
  collections,
  iconDefaults,
  type TokenOverrides,
  tokenRecords,
} from "@uiuxengine/tokens";
import { buttonContract } from "./button/button.contract.ts";
import { buttonDesign } from "./button/button.design.ts";
import { checkboxContract } from "./checkbox/checkbox.contract.ts";
import { checkboxDesign } from "./checkbox/checkbox.design.ts";
import { dialogContract } from "./dialog/dialog.contract.ts";
import { dialogDesign } from "./dialog/dialog.design.ts";
import { fieldContract } from "./field/field.contract.ts";
import { fieldDesign } from "./field/field.design.ts";
import { ENGINE_VERSION } from "./generated/version.ts";
import { inputContract } from "./input/input.contract.ts";
import { inputDesign } from "./input/input.design.ts";
import { linkContract } from "./link/link.contract.ts";
import { linkDesign } from "./link/link.design.ts";
import { linkButtonContract } from "./linkButton/linkButton.contract.ts";
import { linkButtonDesign } from "./linkButton/linkButton.design.ts";
import { menuContract } from "./menu/menu.contract.ts";
import { menuDesign } from "./menu/menu.design.ts";
import { menuItemContract } from "./menuItem/menuItem.contract.ts";
import { menuItemDesign } from "./menuItem/menuItem.design.ts";
import { optionContract } from "./option/option.contract.ts";
import { optionDesign } from "./option/option.design.ts";
import { segmentContract } from "./segment/segment.contract.ts";
import { segmentDesign } from "./segment/segment.design.ts";
import { segmentedControlContract } from "./segmentedControl/segmentedControl.contract.ts";
import { segmentedControlDesign } from "./segmentedControl/segmentedControl.design.ts";
import { selectContract } from "./select/select.contract.ts";
import { selectDesign } from "./select/select.design.ts";
import { splitterContract } from "./splitter/splitter.contract.ts";
import { splitterDesign } from "./splitter/splitter.design.ts";
import { tabContract } from "./tab/tab.contract.ts";
import { tabDesign } from "./tab/tab.design.ts";
import { tabListContract } from "./tabList/tabList.contract.ts";
import { tabListDesign } from "./tabList/tabList.design.ts";
import { tabPanelContract } from "./tabPanel/tabPanel.contract.ts";
import { tabPanelDesign } from "./tabPanel/tabPanel.design.ts";
import { toolbarContract } from "./toolbar/toolbar.contract.ts";
import { toolbarDesign } from "./toolbar/toolbar.design.ts";

export { buttonContract } from "./button/button.contract.ts";
export { buttonDesign } from "./button/button.design.ts";
export { checkboxContract } from "./checkbox/checkbox.contract.ts";
export { checkboxDesign } from "./checkbox/checkbox.design.ts";
export { dialogContract } from "./dialog/dialog.contract.ts";
export { dialogDesign } from "./dialog/dialog.design.ts";
export { fieldContract } from "./field/field.contract.ts";
export { fieldDesign } from "./field/field.design.ts";
export { ENGINE_VERSION } from "./generated/version.ts";
export { inputContract } from "./input/input.contract.ts";
export { inputDesign } from "./input/input.design.ts";
export { linkContract } from "./link/link.contract.ts";
export { linkDesign } from "./link/link.design.ts";
export { linkButtonContract } from "./linkButton/linkButton.contract.ts";
export { linkButtonDesign } from "./linkButton/linkButton.design.ts";
export { menuContract } from "./menu/menu.contract.ts";
export { menuDesign } from "./menu/menu.design.ts";
export { menuItemContract } from "./menuItem/menuItem.contract.ts";
export { menuItemDesign } from "./menuItem/menuItem.design.ts";
export { optionContract } from "./option/option.contract.ts";
export { optionDesign } from "./option/option.design.ts";
export { segmentContract } from "./segment/segment.contract.ts";
export { segmentDesign } from "./segment/segment.design.ts";
export { segmentedControlContract } from "./segmentedControl/segmentedControl.contract.ts";
export { segmentedControlDesign } from "./segmentedControl/segmentedControl.design.ts";
export { selectContract } from "./select/select.contract.ts";
export { selectDesign } from "./select/select.design.ts";
export { splitterContract } from "./splitter/splitter.contract.ts";
export { splitterDesign } from "./splitter/splitter.design.ts";
export { tabContract } from "./tab/tab.contract.ts";
export { tabDesign } from "./tab/tab.design.ts";
export { tabListContract } from "./tabList/tabList.contract.ts";
export { tabListDesign } from "./tabList/tabList.design.ts";
export { tabPanelContract } from "./tabPanel/tabPanel.contract.ts";
export { tabPanelDesign } from "./tabPanel/tabPanel.design.ts";
export { toolbarContract } from "./toolbar/toolbar.contract.ts";
export { toolbarDesign } from "./toolbar/toolbar.design.ts";

/** Every Engine component, as contract and design pairs. */
export const components = [
  { contract: buttonContract, design: buttonDesign },
  { contract: inputContract, design: inputDesign },
  { contract: menuItemContract, design: menuItemDesign },
  { contract: menuContract, design: menuDesign },
  { contract: optionContract, design: optionDesign },
  { contract: selectContract, design: selectDesign },
  { contract: checkboxContract, design: checkboxDesign },
  { contract: segmentContract, design: segmentDesign },
  { contract: segmentedControlContract, design: segmentedControlDesign },
  { contract: tabContract, design: tabDesign },
  { contract: tabListContract, design: tabListDesign },
  { contract: fieldContract, design: fieldDesign },
  { contract: toolbarContract, design: toolbarDesign },
  { contract: tabPanelContract, design: tabPanelDesign },
  { contract: dialogContract, design: dialogDesign },
  { contract: splitterContract, design: splitterDesign },
  { contract: linkContract, design: linkDesign },
  { contract: linkButtonContract, design: linkButtonDesign },
] as const;

/**
 * Renamed and removed components, parts, props, values and slots, oldest first (ADR 0012).
 * Nothing has been published yet, so there are none.
 */
export const componentRecords: readonly IdentityRecord[] = [];

/** Every rename and removal record: tokens, then components. */
export const records: readonly IdentityRecord[] = [...tokenRecords, ...componentRecords];

/** The Engine's definitions: its components, its token collections and their records. */
export const engineSet: DefinitionSet = {
  namespace: ENGINE_NAMESPACE,
  components,
  collections,
  records,
};

export interface BuildManifestOptions {
  /** Definition sets to add to the Engine's: blocks, other packages, a project's components. */
  sets?: readonly DefinitionSet[];
  /** Replaces the Engine set, for tests of the Engine's own changes. */
  engine?: DefinitionSet;
  /** Defaults to the version in `package.json`. */
  engineVersion?: string;
  /** A project's token overrides, checked by `checkTokenOverrides` (ADR 0039). */
  tokens?: TokenOverrides;
}

/** The manifest of the Engine set and any added sets (ADR 0015), with a project's overrides. */
export function buildManifest(options: BuildManifestOptions = {}): EngineManifest {
  const merged = mergeDefinitionSets([options.engine ?? engineSet, ...(options.sets ?? [])]);
  const overridden = options.tokens && {
    collections: applyTokenOverrides(merged.collections, options.tokens),
    defaults: merged.collections,
  };
  return createManifest({
    engineVersion: options.engineVersion ?? ENGINE_VERSION,
    iconDefaults: iconDefaults(),
    ...merged,
    ...overridden,
  });
}

/**
 * Generated files of this package, keyed by path relative to `generated/`. Every component has
 * `src/<name>/<name>.platform.css` next to its definition, for browser-only rules.
 */
export function componentArtifacts(engineVersion = ENGINE_VERSION): Record<string, string> {
  const files: Record<string, string> = {};
  const imports: string[] = [];
  for (const { contract, design } of components) {
    files[`${contract.name}.css`] = emitCSS(contract, design, collections, components);
    imports.push(
      `@import "./${contract.name}.css";`,
      `@import "../src/${contract.name}/${contract.name}.platform.css";`,
    );
  }
  files["components.css"] =
    `/* Generated from the component registry. Do not edit. */\n\n${imports.join("\n")}\n`;
  files["uiuxengine.manifest.json"] =
    `${JSON.stringify(buildManifest({ engineVersion }), null, 2)}\n`;
  return files;
}
