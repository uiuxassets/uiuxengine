import {
  componentAlias,
  createManifest,
  type DefinitionSet,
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
  UIUX_NAMESPACE,
} from "@uiuxengine/tokens";
import { badgeContract } from "./badge/badge.contract.ts";
import { badgeDesign } from "./badge/badge.design.ts";
import { barContract } from "./bar/bar.contract.ts";
import { barDesign } from "./bar/bar.design.ts";
import { buttonContract } from "./button/button.contract.ts";
import { buttonDesign } from "./button/button.design.ts";
import { checkboxContract } from "./checkbox/checkbox.contract.ts";
import { checkboxDesign } from "./checkbox/checkbox.design.ts";
import { codeBlockContract } from "./code-block/code-block.contract.ts";
import { codeBlockDesign } from "./code-block/code-block.design.ts";
import { dialogContract } from "./dialog/dialog.contract.ts";
import { dialogDesign } from "./dialog/dialog.design.ts";
import { disclosureContract } from "./disclosure/disclosure.contract.ts";
import { disclosureDesign } from "./disclosure/disclosure.design.ts";
import { documentTabContract } from "./document-tab/document-tab.contract.ts";
import { documentTabDesign } from "./document-tab/document-tab.design.ts";
import { documentTabListContract } from "./document-tab-list/document-tab-list.contract.ts";
import { documentTabListDesign } from "./document-tab-list/document-tab-list.design.ts";
import { fieldContract } from "./field/field.contract.ts";
import { fieldDesign } from "./field/field.design.ts";
import { ENGINE_VERSION } from "./generated/version.ts";
import { headingContract } from "./heading/heading.contract.ts";
import { headingDesign } from "./heading/heading.design.ts";
import { inputContract } from "./input/input.contract.ts";
import { inputDesign } from "./input/input.design.ts";
import { linkContract } from "./link/link.contract.ts";
import { linkDesign } from "./link/link.design.ts";
import { linkButtonContract } from "./link-button/link-button.contract.ts";
import { linkButtonDesign } from "./link-button/link-button.design.ts";
import { menuContract } from "./menu/menu.contract.ts";
import { menuDesign } from "./menu/menu.design.ts";
import { menuItemContract } from "./menu-item/menu-item.contract.ts";
import { menuItemDesign } from "./menu-item/menu-item.design.ts";
import { navContract } from "./nav/nav.contract.ts";
import { navDesign } from "./nav/nav.design.ts";
import { navGroupContract } from "./nav-group/nav-group.contract.ts";
import { navGroupDesign } from "./nav-group/nav-group.design.ts";
import { navItemContract } from "./nav-item/nav-item.contract.ts";
import { navItemDesign } from "./nav-item/nav-item.design.ts";
import { optionContract } from "./option/option.contract.ts";
import { optionDesign } from "./option/option.design.ts";
import { panelContract } from "./panel/panel.contract.ts";
import { panelDesign } from "./panel/panel.design.ts";
import { popoverContract } from "./popover/popover.contract.ts";
import { popoverDesign } from "./popover/popover.design.ts";
import { searchFieldContract } from "./search-field/search-field.contract.ts";
import { searchFieldDesign } from "./search-field/search-field.design.ts";
import { searchItemContract } from "./search-item/search-item.contract.ts";
import { searchItemDesign } from "./search-item/search-item.design.ts";
import { searchListContract } from "./search-list/search-list.contract.ts";
import { searchListDesign } from "./search-list/search-list.design.ts";
import { segmentContract } from "./segment/segment.contract.ts";
import { segmentDesign } from "./segment/segment.design.ts";
import { segmentedControlContract } from "./segmented-control/segmented-control.contract.ts";
import { segmentedControlDesign } from "./segmented-control/segmented-control.design.ts";
import { selectContract } from "./select/select.contract.ts";
import { selectDesign } from "./select/select.design.ts";
import { splitterContract } from "./splitter/splitter.contract.ts";
import { splitterDesign } from "./splitter/splitter.design.ts";
import { stackContract } from "./stack/stack.contract.ts";
import { stackDesign } from "./stack/stack.design.ts";
import { tabContract } from "./tab/tab.contract.ts";
import { tabDesign } from "./tab/tab.design.ts";
import { tabListContract } from "./tab-list/tab-list.contract.ts";
import { tabListDesign } from "./tab-list/tab-list.design.ts";
import { tabPanelContract } from "./tab-panel/tab-panel.contract.ts";
import { tabPanelDesign } from "./tab-panel/tab-panel.design.ts";
import { textContract } from "./text/text.contract.ts";
import { textDesign } from "./text/text.design.ts";
import { textareaContract } from "./textarea/textarea.contract.ts";
import { textareaDesign } from "./textarea/textarea.design.ts";
import { toolbarContract } from "./toolbar/toolbar.contract.ts";
import { toolbarDesign } from "./toolbar/toolbar.design.ts";
import { tooltipContract } from "./tooltip/tooltip.contract.ts";
import { tooltipDesign } from "./tooltip/tooltip.design.ts";

export { badgeContract } from "./badge/badge.contract.ts";
export { badgeDesign } from "./badge/badge.design.ts";
export { barContract } from "./bar/bar.contract.ts";
export { barDesign } from "./bar/bar.design.ts";
export { buttonContract } from "./button/button.contract.ts";
export { buttonDesign } from "./button/button.design.ts";
export { checkboxContract } from "./checkbox/checkbox.contract.ts";
export { checkboxDesign } from "./checkbox/checkbox.design.ts";
export { codeBlockContract } from "./code-block/code-block.contract.ts";
export { codeBlockDesign } from "./code-block/code-block.design.ts";
export { dialogContract } from "./dialog/dialog.contract.ts";
export { dialogDesign } from "./dialog/dialog.design.ts";
export { disclosureContract } from "./disclosure/disclosure.contract.ts";
export { disclosureDesign } from "./disclosure/disclosure.design.ts";
export { documentTabContract } from "./document-tab/document-tab.contract.ts";
export { documentTabDesign } from "./document-tab/document-tab.design.ts";
export { documentTabListContract } from "./document-tab-list/document-tab-list.contract.ts";
export { documentTabListDesign } from "./document-tab-list/document-tab-list.design.ts";
export { fieldContract } from "./field/field.contract.ts";
export { fieldDesign } from "./field/field.design.ts";
export { ENGINE_VERSION } from "./generated/version.ts";
export { headingContract } from "./heading/heading.contract.ts";
export { headingDesign } from "./heading/heading.design.ts";
export { inputContract } from "./input/input.contract.ts";
export { inputDesign } from "./input/input.design.ts";
export { linkContract } from "./link/link.contract.ts";
export { linkDesign } from "./link/link.design.ts";
export { linkButtonContract } from "./link-button/link-button.contract.ts";
export { linkButtonDesign } from "./link-button/link-button.design.ts";
export { menuContract } from "./menu/menu.contract.ts";
export { menuDesign } from "./menu/menu.design.ts";
export { menuItemContract } from "./menu-item/menu-item.contract.ts";
export { menuItemDesign } from "./menu-item/menu-item.design.ts";
export { navContract } from "./nav/nav.contract.ts";
export { navDesign } from "./nav/nav.design.ts";
export { navGroupContract } from "./nav-group/nav-group.contract.ts";
export { navGroupDesign } from "./nav-group/nav-group.design.ts";
export { navItemContract } from "./nav-item/nav-item.contract.ts";
export { navItemDesign } from "./nav-item/nav-item.design.ts";
export { optionContract } from "./option/option.contract.ts";
export { optionDesign } from "./option/option.design.ts";
export { panelContract } from "./panel/panel.contract.ts";
export { panelDesign } from "./panel/panel.design.ts";
export { popoverContract } from "./popover/popover.contract.ts";
export { popoverDesign } from "./popover/popover.design.ts";
export { searchFieldContract } from "./search-field/search-field.contract.ts";
export { searchFieldDesign } from "./search-field/search-field.design.ts";
export { searchItemContract } from "./search-item/search-item.contract.ts";
export { searchItemDesign } from "./search-item/search-item.design.ts";
export { searchListContract } from "./search-list/search-list.contract.ts";
export { searchListDesign } from "./search-list/search-list.design.ts";
export { segmentContract } from "./segment/segment.contract.ts";
export { segmentDesign } from "./segment/segment.design.ts";
export { segmentedControlContract } from "./segmented-control/segmented-control.contract.ts";
export { segmentedControlDesign } from "./segmented-control/segmented-control.design.ts";
export { selectContract } from "./select/select.contract.ts";
export { selectDesign } from "./select/select.design.ts";
export { splitterContract } from "./splitter/splitter.contract.ts";
export { splitterDesign } from "./splitter/splitter.design.ts";
export { stackContract } from "./stack/stack.contract.ts";
export { stackDesign } from "./stack/stack.design.ts";
export { tabContract } from "./tab/tab.contract.ts";
export { tabDesign } from "./tab/tab.design.ts";
export { tabListContract } from "./tab-list/tab-list.contract.ts";
export { tabListDesign } from "./tab-list/tab-list.design.ts";
export { tabPanelContract } from "./tab-panel/tab-panel.contract.ts";
export { tabPanelDesign } from "./tab-panel/tab-panel.design.ts";
export { textContract } from "./text/text.contract.ts";
export { textDesign } from "./text/text.design.ts";
export { textareaContract } from "./textarea/textarea.contract.ts";
export { textareaDesign } from "./textarea/textarea.design.ts";
export { toolbarContract } from "./toolbar/toolbar.contract.ts";
export { toolbarDesign } from "./toolbar/toolbar.design.ts";
export { tooltipContract } from "./tooltip/tooltip.contract.ts";
export { tooltipDesign } from "./tooltip/tooltip.design.ts";

/** Every Engine component, as contract and design pairs. */
export const components = [
  { contract: buttonContract, design: buttonDesign },
  { contract: inputContract, design: inputDesign },
  { contract: textareaContract, design: textareaDesign },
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
  { contract: linkButtonContract, design: linkButtonDesign },
  { contract: tooltipContract, design: tooltipDesign },
  { contract: toolbarContract, design: toolbarDesign },
  { contract: codeBlockContract, design: codeBlockDesign },
  { contract: linkContract, design: linkDesign },
  { contract: badgeContract, design: badgeDesign },
  { contract: headingContract, design: headingDesign },
  { contract: textContract, design: textDesign },
  { contract: stackContract, design: stackDesign },
  { contract: disclosureContract, design: disclosureDesign },
  { contract: tabPanelContract, design: tabPanelDesign },
  { contract: dialogContract, design: dialogDesign },
  { contract: splitterContract, design: splitterDesign },
  { contract: navItemContract, design: navItemDesign },
  { contract: navGroupContract, design: navGroupDesign },
  { contract: navContract, design: navDesign },
  { contract: barContract, design: barDesign },
  { contract: panelContract, design: panelDesign },
  { contract: popoverContract, design: popoverDesign },
  { contract: searchFieldContract, design: searchFieldDesign },
  { contract: searchItemContract, design: searchItemDesign },
  { contract: searchListContract, design: searchListDesign },
  { contract: documentTabContract, design: documentTabDesign },
  { contract: documentTabListContract, design: documentTabListDesign },
] as const;

export { type ScreenGuide, screenGuide } from "./screens.ts";

/**
 * Renamed and removed components, parts, props, values and slots, oldest first (ADR 0012).
 */
export const componentRecords: readonly IdentityRecord[] = [];

/** Every rename and removal record: tokens, then components. */
export const records: readonly IdentityRecord[] = [...tokenRecords, ...componentRecords];

/** The Engine's definitions: its components, its token collections and their records. */
export const engineSet: DefinitionSet = {
  namespace: UIUX_NAMESPACE,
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
 * `src/<file>/<file>.platform.css` next to its definition, for browser-only rules. `<file>` is the
 * id without its namespace: `link-button`.
 */
export function componentArtifacts(engineVersion = ENGINE_VERSION): Record<string, string> {
  const files: Record<string, string> = {};
  const imports: string[] = [];
  for (const { contract, design } of components) {
    const file = componentAlias(contract.id) ?? contract.id;
    files[`${file}.css`] = emitCSS(contract, design, collections, components);
    imports.push(`@import "./${file}.css";`, `@import "../src/${file}/${file}.platform.css";`);
  }
  files["components.css"] =
    `/* Generated from the component registry. Do not edit. */\n\n${imports.join("\n")}\n`;
  files["uiuxengine.manifest.json"] =
    `${JSON.stringify(buildManifest({ engineVersion }), null, 2)}\n`;
  return files;
}
