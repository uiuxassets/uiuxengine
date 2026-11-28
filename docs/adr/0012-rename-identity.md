# 0012: Identity across renames

## Status

Proposed. Not implemented.

## Context

Names are identities today:

- A token path is the CSS variable name, the Figma variable name and the Engine id stored on the variable.
- A Figma node id is the component id, the variant key and the part id: `engine.button/variant=primary,size=md,state=default/label`. The variant key contains prop names and values.
- Figma component property names are prop and slot names (`label`, `showLabel`).

Renaming any of them looks like a deletion plus a creation. The plugin creates a new object and lists the old one as obsolete. If the old one is removed, Figma files that use the library lose instance overrides, which Figma keys by node, and lose bindings to the deleted variable. Consumer CSS that sets the old variable stops working. A spec that uses an old prop name becomes invalid. Nothing reports the rename as such.

## Decision

- **Names stay the ids.** They're readable, diff well and need no lookup table.
- **Renames are recorded as data.** A `renames` list ships next to the definitions: `{ kind: "token" | "component" | "part" | "prop" | "value" | "slot", component?, from, to, since }`. The manifest includes it.
- **The Figma plugin applies renames before diffing.** It re-keys existing objects: it updates the stored Engine id and renames the variable, property or node in place. Figma's own ids don't change, so overrides and bindings in consuming files survive. A renamed axis value renames the variant.
- **CSS keeps the old name for one minor release.** A renamed token also emits `--old-name: var(--new-name)`, and the docs mark it deprecated.
- **Validation explains renames.** `validateProps` and spec validation report a renamed prop or value as "renamed to …", instead of as unknown.
- **Removals must be deliberate.** `pnpm generate` compares the new manifest with the committed one, and fails when a token, component, part, prop, value or slot disappears without a rename record or an entry marking it removed.

## Consequences

- Renaming becomes cheap for Figma users and visible for code users. It stays a breaking change for code under [ADR 0009](0009-version-policy.md), because TypeScript props change.
- The rename list only grows. Entries older than the oldest supported version can be pruned at a major release.
- The plugin needs a Figma-side test: rename a part and a token in the fixture manifest, sync, and check that a placed instance keeps its override.
- This is a precondition for [ADR 0011](0011-state-model.md), which renames the `state` variant property.
