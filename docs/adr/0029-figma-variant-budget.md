# 0029: Figma variant budget

## Status

Accepted, with [ADR 0023](0023-interaction-architecture.md). Button's set has 72 variants with a focus toggle, and the migration and the self-test passed in Figma.

- **Amended for 0.5.0: Button has 360 variants.** Its icons' presence is a `hasLeadingIcon` and a `hasTrailingIcon` VARIANT property, so a side with an icon is inset as in code ([ADR 0041](0041-icon-side-padding.md)). The five planned label and icon combinations replace the two below.
- **Amended for 0.5.0: Button has 144 variants.** Its label's presence is a `hasLabel` VARIANT property, so icon-only Buttons are square as in code ([ADR 0040](0040-absence-in-figma.md)). The 72 variants this ADR planned are the `hasLabel=true` half, with the same ids.
- **Amended for 0.5.0: the variant warning is removed.** It warned on every sync about Button, the one set over 64, which this ADR accepts, and nobody syncing a file can act on it. The threshold was a judgement, not a Figma limit, and the self-test still records each Engine set's count in a real file.
- **Amended for 0.4.0: the migration is removed.** It ran once, on the only file that held a 0.2.0 Button set, and nothing published depends on it. Keeping it meant a second sync path, a legacy fixture and a self-test scenario for a state no file is in. A file still synced by 0.2.0 is synced once with a 0.3.0 plugin first, or rebuilt from the manifest. [The audit before 0.4.0](../reviews/pre-0.4.0.md) records the decision.

## Context

The Figma planner makes every axis and state dimension a VARIANT property and plans a variant for every combination that suppression allows ([ADR 0011](0011-state-model.md)). Each boolean dimension doubles a set. Button has 120 variants, 48 of them focused, against the planner's warning at 64. Select adds `open` from its state and `invalid` from a prop, and Option adds `active` and `selected`, so the same rule would make every new interactive component slow to work with in Figma.

ADR 0011 already named the fix for focus: its only effect is the ring layer, so it can be a layer toggled by a BOOLEAN property instead of a VARIANT that copies every other combination.

This is a projection decision. A design's `states` don't change, and neither do CSS, React, previews or conformance: only how Figma shows them.

## Decision

### Focus becomes a toggled ring layer

- A focus dimension is planned as a BOOLEAN component property, named after the dimension, `focus`, and bound to the visibility of every ring layer in the set. It defaults to off.
- This applies only when focus affects nothing but rings: every rule that names the focus dimension sets only `ring`. If a rule changes anything else, such as a fill, the dimension stays a VARIANT, and the planner says why.
- Variants where suppression rules focus out, such as a disabled Button, have no ring layer, so the property does nothing there.
- Variant names and node ids leave out toggled dimensions: `variant=primary,size=md,pointer=rest,disabled=false,loading=false`.

### Component state in Figma

- A state dimension that follows component state ([ADR 0024](0024-component-state-and-events.md)), such as `open`, `active` or `selected`, is a VARIANT property, as a prop dimension is.
- An overlay part ([ADR 0027](0027-overlays.md)) is an absolutely positioned layer below its anchor in variants where its `open` state is on, and absent where it's off, as the ring layer is planned today. Its width follows the anchor when `matchAnchorWidth` is set, and its height is its content up to its `scroll` size.
- A text part that shows derived text ([ADR 0025](0025-collections-and-selection.md)) is a TEXT property with its placeholder, so a designer can show a chosen option.
- Props Figma can't show, such as `name` and `accessibleLabel`, are reported as not modelled, as `semantics.label` is today.

### Variant counts

| Set           | Dimensions                                        | Before | After |
| ------------- | ------------------------------------------------- | ------ | ----- |
| Button        | 12 axis values; pointer, focus, disabled, loading | 120    | 144   |
| Empty State   | 2 sizes                                           | 2      | 2     |
| Badge fixture | 3 tones; selected                                 | 6      | 6     |
| Card fixture  | pointer (2), focus, selected                      | 8      | 4     |
| List fixture  | focus                                             | 2      | 1     |
| List item     | 2 sizes; pointer (3), disabled                    | 8      | 8     |
| Select        | pointer (2), focus, open, invalid, disabled       | 18     | 10    |
| Option        | active, selected, disabled                        | 6      | 6     |

- The planner's tests confirm every count in the After column. The self-test records each Engine set's count in a real file when it runs.
- Button's After count is 72 under this ADR. 0.5.0 doubles it to 144 with the `hasLabel` property of [ADR 0040](0040-absence-in-figma.md).
- Button still has more than 64 variants, so the planner still warns for it. The rest of its size comes from 4 variants times 3 sizes, which are real visual differences. The warning stays at 64: it is advice about how a set feels in Figma, not a limit. 0.5.0 removes the warning (see Status).

### Migrating published sets

Button's Figma set exists in files people use, and its variant ids change when `focus` leaves them. The plugin migrates in place, so identities survive ([ADR 0012](0012-rename-identity.md)):

- A variant whose old id has `focus=false` is the same node as the new variant without `focus`. It is renamed, not recreated, so its node, its published key, instance overrides and variable bindings stay.
- Instances of a variant with `focus=true` in the same file are swapped to the matching unfocused variant with the `focus` property on. Then the focused variants are removed.
- The order matters in Figma: the focused variants go first, then the renamed variants lose `focus` from their names, which removes the VARIANT property, and only then is the BOOLEAN property of the same name added. The instances get `focus` on after that.
- The preview lists the migration before any change, per set, so nobody runs it unawares. The planning half is pure and unit-tested; the self-test runs the whole migration on a Card fixture synced with focus as a variant.
- Instances in other files that use a published library can't be swapped by the plugin. They keep their last appearance until the library update is accepted and someone swaps them. Focused instances are rare outside documentation, and the changelog says so.
- The migration is verified on a duplicate of a real file before it runs on the original: instance overrides, component properties, variable bindings and node identities must all survive. Whether to migrate published Button sets is decided at checkpoint C on that result.
- **Verified in Figma on 29 November 2026**: the sync migrated Button from 120 variants to 72 and created Select (10) and Option (6), and the self-test then passed in full, including the migration of a Card synced with focus as a variant, the ring toggle on a resized instance and overlay placement.
- **Decided at checkpoint C on 29 November 2026: migrate.** No published library holds the 0.2.0 Button set, and no other file uses it, so the risk this verification guards against didn't apply. The migration ran on the original file, the only one with the set, and passed there. Anyone with a published library migrates it with the next sync, publishes it, and swaps focused instances in the files that use it, as the changelog says.

## Compatibility

- **Manifest.** Unchanged by this ADR: the planner reads the same design data. The manifest version change in ADR 0024 covers the new dimension kind and overlays.
- **Figma files.** Button's set changes shape: 48 variants are removed and a `focus` BOOLEAN property is added. Variant ids change as described above, through an in-place migration.
- **Plugin.** A 0.2.0 plugin can't read a version 2 manifest and says so. A 0.3.0 plugin migrates sets made by 0.2.0. A 0.4.0 plugin doesn't: it treats a 0.2.0 set's focused variants as obsolete and plans its unfocused ones again.
- **Self-test.** Its expected counts for the card and list fixtures change. It checks the ring toggle and overlay placement. Until 0.4.0, it also migrated a Card synced the way a 0.2.0 plugin did.

## Consequences

- A boolean dimension that only shows a ring no longer doubles a set, so focus is free for every focusable component.
- Designers turn focus on per instance, as they would any other property, instead of picking a variant.
- Overlays appear in Figma where they appear in a browser, so an open Select can be designed and reviewed.
- The migration is a one-time cost with a real risk in files that use a published library, which is why it has its own verification and decision.
