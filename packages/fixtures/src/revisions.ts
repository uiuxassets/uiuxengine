import type {
  ComponentContract,
  DefinitionSet,
  DesignDefinition,
  DesignNode,
  IdentityRecord,
} from "@uiuxengine/core";
import { alias, type TokenCollection, withKey } from "@uiuxengine/tokens";
import { badgeContract } from "./badge/badge.contract.ts";
import { badgeDesign } from "./badge/badge.design.ts";
import { cardContract } from "./card/card.contract.ts";
import { cardDesign } from "./card/card.design.ts";
import { listContract } from "./list/list.contract.ts";
import { listDesign } from "./list/list.design.ts";
import { listItemContract } from "./list-item/list-item.contract.ts";
import { listItemDesign } from "./list-item/list-item.design.ts";

/** One version of the fixture set, for `buildManifest({ sets: [revision] })`. */
export interface FixtureRevision extends DefinitionSet {
  namespace: typeof FIXTURE_NAMESPACE;
  collections: readonly TokenCollection[];
  records: readonly IdentityRecord[];
}

/** The namespace of the fixture components, which are a definition set like any other package's. */
export const FIXTURE_NAMESPACE = "fixture";

/**
 * A collection only revisions use, so that a token rename can be tested in Figma without
 * touching the Engine's own variables. The self-test creates it and removes it.
 */
export const SCRATCH_COLLECTION = "fixture";

function scratchCollection(tokens: TokenCollection["tokens"]["value"]): TokenCollection {
  return {
    id: SCRATCH_COLLECTION,
    name: "Fixture",
    modes: ["value"],
    defaultMode: "value",
    tokens: { value: tokens },
  };
}

type Mutable<T> = { -readonly [K in keyof T]: Mutable<T[K]> };

/** Definitions are JSON, so a JSON copy is a deep copy. */
function clone<T>(value: T): Mutable<T> {
  return JSON.parse(JSON.stringify(value)) as Mutable<T>;
}

/** Sets the colors of the Badge's stroke and of its selected stroke. */
function strokes(design: Mutable<DesignDefinition>, rest: string, selected: string): void {
  const root = design.root as Mutable<DesignNode> & { kind: "frame" };
  const stroke = root.style?.stroke;
  if (stroke && stroke !== "none") stroke.color = { token: rest };
  const override = design.rules.find((rule) => rule.id === "selected")?.set.root?.style?.stroke;
  if (override && override !== "none") override.color = { token: selected };
}

function part(design: Mutable<DesignDefinition>, id: string): Mutable<DesignNode> {
  const children = design.root.children as Mutable<DesignNode>[];
  const found = children.find((child) => child.id === id);
  if (!found) throw new Error(`Badge has no part "${id}".`);
  return found;
}

/** The Badge on scratch tokens: its stroke and its selected stroke. */
function badgeOnScratchTokens(): {
  contract: Mutable<ComponentContract>;
  design: Mutable<DesignDefinition>;
} {
  const design = clone<DesignDefinition>(badgeDesign);
  strokes(design, "fixture.outline", "fixture.highlight");
  return { contract: clone<ComponentContract>(badgeContract), design };
}

const others = [
  { contract: cardContract, design: cardDesign },
  { contract: listItemContract, design: listItemDesign },
  { contract: listContract, design: listDesign },
];

/**
 * Changes the card and the list item, which contain or are contained by other components, so
 * that overrides on nested instances can be tested across updates to the parent and the child.
 */
function changedOthers(): FixtureRevision["components"] {
  const card = clone<DesignDefinition>(cardDesign);
  card.root.layout.gap = { token: "control.gap.md" };
  const listItem = clone<DesignDefinition>(listItemDesign);
  listItem.root.layout.padding = {
    ...listItem.root.layout.padding,
    y: { token: "control.gap.sm" },
  };
  return [
    { contract: cardContract, design: card },
    { contract: listItemContract, design: listItem },
    { contract: listContract, design: listDesign },
  ];
}

function revision1(): FixtureRevision {
  return {
    namespace: FIXTURE_NAMESPACE,
    collections: [
      scratchCollection({
        fixture: {
          outline: alias("color", "palette.neutral.300"),
          highlight: alias("color", "palette.violet.500"),
        },
      }),
    ],
    components: [badgeOnScratchTokens(), ...others],
    records: [],
  };
}

/**
 * Renames one of everything: a token, a part, a prop, an enum value and a slot. Also changes the
 * card and the list item.
 */
function revision2(): FixtureRevision {
  const { contract, design } = badgeOnScratchTokens();
  const { label, tone, ...props } = contract.props;
  if (tone?.kind !== "enum" || !label) throw new Error("Badge props changed.");
  tone.values = tone.values.map((value) => (value === "accent" ? "brand" : value));
  tone.valueKeys = { brand: "accent" };
  contract.props = { tone, caption: { ...label, key: "label" }, ...props };
  contract.slots = { glyph: { kind: "icon", key: "icon" } };

  const text = part(design, "label");
  text.id = "text";
  text.key = "label";
  if (text.kind === "text") text.content = { prop: "caption" };
  const glyph = part(design, "icon");
  glyph.visibleWhen = [{ prop: "glyph", present: true }];
  if (glyph.kind === "icon") glyph.source = { slot: "glyph" };
  const accent = design.rules.find((rule) => rule.id === "accent");
  if (accent) accent.when = { props: { tone: "brand" } };
  for (const rule of design.rules) {
    const set = rule.set as Record<string, unknown>;
    if ("label" in set) {
      set.text = set.label;
      delete set.label;
    }
  }

  strokes(design, "fixture.outline", "fixture.emphasis");
  return {
    namespace: FIXTURE_NAMESPACE,
    collections: [
      scratchCollection({
        fixture: {
          outline: alias("color", "palette.neutral.300"),
          emphasis: withKey(alias("color", "palette.violet.500"), "fixture.highlight"),
        },
      }),
    ],
    components: [{ contract, design }, ...changedOthers()],
    records: [
      { kind: "token", from: "fixture.highlight", to: "fixture.emphasis", since: "0.0.2" },
      { kind: "part", component: "fixture.badge", from: "label", to: "text", since: "0.0.2" },
      { kind: "prop", component: "fixture.badge", from: "label", to: "caption", since: "0.0.2" },
      {
        kind: "value",
        component: "fixture.badge",
        prop: "tone",
        from: "accent",
        to: "brand",
        since: "0.0.2",
      },
      { kind: "slot", component: "fixture.badge", from: "icon", to: "glyph", since: "0.0.2" },
    ],
  };
}

/**
 * Renames the part again, swaps the names of the two tokens, and gives the slot's former name to
 * a new slot with its own key. The token and slot records go: their old names are live again.
 */
function revision3(): FixtureRevision {
  const { contract, design, records } = unpack(revision2());
  part(design, "text").id = "caption";
  contract.slots = { ...contract.slots, icon: { kind: "icon", key: "trailing" } };
  (design.root.children as Mutable<DesignNode>[]).push({
    id: "trailing-icon",
    kind: "icon",
    source: { slot: "icon" },
    placeholder: { type: "icon", id: "chevron-right" },
    visibleWhen: [{ prop: "icon", present: true }],
    style: { size: { token: "icon.size.sm" } },
  });
  strokes(design, "fixture.emphasis", "fixture.outline");
  return {
    namespace: FIXTURE_NAMESPACE,
    collections: [
      scratchCollection({
        fixture: {
          emphasis: withKey(alias("color", "palette.neutral.300"), "fixture.outline"),
          outline: withKey(alias("color", "palette.violet.500"), "fixture.highlight"),
        },
      }),
    ],
    components: [{ contract, design }, ...changedOthers()],
    records: [
      ...records.filter((record) => record.kind !== "token" && record.kind !== "slot"),
      { kind: "part", component: "fixture.badge", from: "text", to: "caption", since: "0.0.3" },
    ],
  };
}

function unpack(revision: FixtureRevision) {
  const [badge] = revision.components;
  if (!badge) throw new Error("Revision has no Badge.");
  return {
    contract: clone(badge.contract),
    design: clone(badge.design),
    records: revision.records,
  };
}

/**
 * Successive versions of the fixtures, for rename tests: each later revision renames things the
 * earlier one defined, and every Engine id must survive.
 */
export const fixtureRevisions: readonly FixtureRevision[] = [revision1(), revision2(), revision3()];
