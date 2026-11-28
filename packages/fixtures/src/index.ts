import { badgeContract } from "./badge/badge.contract.ts";
import { badgeDesign } from "./badge/badge.design.ts";
import { cardContract } from "./card/card.contract.ts";
import { cardDesign } from "./card/card.design.ts";
import { listItemContract } from "./list-item/list-item.contract.ts";
import { listItemDesign } from "./list-item/list-item.design.ts";

export { badgeContract } from "./badge/badge.contract.ts";
export { badgeDesign } from "./badge/badge.design.ts";
export { cardContract } from "./card/card.contract.ts";
export { cardDesign } from "./card/card.design.ts";
export { listItemContract } from "./list-item/list-item.contract.ts";
export { listItemDesign } from "./list-item/list-item.design.ts";

/**
 * Test-only definitions, shaped like the `components` registry of `@uiuxengine/components`. Each
 * uses parts of the model the shipped components don't: nested and vertical frames, fill sizing,
 * several text parts, boolean-toggled parts, prop states and a component with no axes.
 */
export const fixtures = [
  { contract: badgeContract, design: badgeDesign },
  { contract: cardContract, design: cardDesign },
  { contract: listItemContract, design: listItemDesign },
] as const;
