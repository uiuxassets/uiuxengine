import type { DefinitionSet } from "@uiuxengine/core";
import { badgeContract } from "./badge/badge.contract.ts";
import { badgeDesign } from "./badge/badge.design.ts";
import { cardContract } from "./card/card.contract.ts";
import { cardDesign } from "./card/card.design.ts";
import { disclosureContract } from "./disclosure/disclosure.contract.ts";
import { disclosureDesign } from "./disclosure/disclosure.design.ts";
import { listContract } from "./list/list.contract.ts";
import { listDesign } from "./list/list.design.ts";
import { listItemContract } from "./list-item/list-item.contract.ts";
import { listItemDesign } from "./list-item/list-item.design.ts";
import { FIXTURE_NAMESPACE } from "./revisions.ts";

export { badgeContract } from "./badge/badge.contract.ts";
export { badgeDesign } from "./badge/badge.design.ts";
export { cardContract } from "./card/card.contract.ts";
export { cardDesign } from "./card/card.design.ts";
export { disclosureContract } from "./disclosure/disclosure.contract.ts";
export { disclosureDesign } from "./disclosure/disclosure.design.ts";
export { listContract } from "./list/list.contract.ts";
export { listDesign } from "./list/list.design.ts";
export { listItemContract } from "./list-item/list-item.contract.ts";
export { listItemDesign } from "./list-item/list-item.design.ts";
export {
  FIXTURE_NAMESPACE,
  type FixtureRevision,
  fixtureRevisions,
  SCRATCH_COLLECTION,
} from "./revisions.ts";
export { settingsActions, settingsScreen } from "./settings-screen.ts";
export { fixtureOverriddenPaths, fixtureTokenFile } from "./tokens.ts";

/**
 * Test-only definitions, written against public entry points only, the way another package would
 * write its components. Each
 * uses parts of the model the shipped components don't: nested and vertical frames, fill sizing,
 * several text parts, boolean-toggled parts, state dimensions, components with no axes,
 * composition, keyed items with owner-set state, multiple selection and an overlay. The card owns
 * an `uiux.button`, so the set depends on the Engine set.
 */
export const fixtures = [
  { contract: badgeContract, design: badgeDesign },
  { contract: cardContract, design: cardDesign },
  { contract: listItemContract, design: listItemDesign },
  { contract: listContract, design: listDesign },
  { contract: disclosureContract, design: disclosureDesign },
] as const;

/** The fixtures as a definition set: `buildManifest({ sets: [fixtureSet] })`. */
export const fixtureSet: DefinitionSet = { namespace: FIXTURE_NAMESPACE, components: fixtures };
