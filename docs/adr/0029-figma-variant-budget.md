# 0029: Figma variant budget

## Status

Accepted, with [ADR 0023](0023-interaction-architecture.md). The self-test passes in Figma.

## Context

The Figma planner makes every axis and state dimension a VARIANT property and plans a variant for every combination that suppression allows ([ADR 0011](0011-state-model.md)). Each boolean dimension doubles a set. With focus as a variant, 48 of every 120 Button variants would show nothing but a ring, and Select and Option, which add `open`, `invalid`, `active` and `selected`, would grow the same way. Every new interactive component would be slow to work with in Figma.

ADR 0011 named the fix for focus: its only effect is the ring layer, so it can be a layer toggled by a BOOLEAN property instead of a VARIANT that copies every other combination.

This is a projection decision. A design's `states` don't change, and neither do CSS, React, previews or conformance: only how Figma shows them.

## Decision

### Focus is a toggled ring layer

- A focus dimension is planned as a BOOLEAN component property, named after the dimension, `focus`, and bound to the visibility of every ring layer in the set. It defaults to off.
- This applies only when focus affects nothing but rings: every rule that names the focus dimension sets only `ring`. If a rule changes anything else, such as a fill, the dimension stays a VARIANT, and the planner says why.
- Variants where suppression rules focus out, such as a disabled Button, have no ring layer, so the property does nothing there.
- Variant names and node ids leave out toggled dimensions: `variant=primary,size=md,pointer=rest,disabled=false,loading=false`.

### Component state in Figma

- A state dimension that follows component state ([ADR 0024](0024-component-state-and-events.md)), such as `open`, `active` or `selected`, is a VARIANT property, as a prop dimension is.
- An overlay part ([ADR 0027](0027-overlays.md)) is an absolutely positioned layer below its anchor in variants where its `open` state is on, and absent where it's off. Its width follows the anchor when `matchAnchorWidth` is set, and its height is its content up to its `scroll` size.
- A text part that shows derived text ([ADR 0025](0025-collections-and-selection.md)) is a TEXT property with its placeholder, so a designer can show a chosen option.
- Props Figma can't show, such as `name` and `accessibleLabel`, are reported as not modelled, as `semantics.label` is.

### Variant counts

| Set    | Dimensions                                                                     | Variants |
| ------ | ------------------------------------------------------------------------------ | -------- |
| Button | 4 variants, 3 sizes, 5 label and icon combinations; pointer, disabled, loading | 360      |
| Select | pointer (2), open, invalid, disabled                                           | 10       |
| Option | active, selected, disabled                                                     | 6        |

- Button's label and icon combinations come from its presence dimensions ([ADR 0040](0040-absence-in-figma.md), [ADR 0041](0041-icon-side-padding.md)). The rest of its size is real visual difference.
- There is no limit on a set's size and no warning about it. Figma has no such limit, and nobody syncing a file could act on the warning. The planner's tests confirm the counts, and the self-test records each Engine set's count in a real file.

## Consequences

- A boolean dimension that only shows a ring doesn't double a set, so focus is free for every focusable component.
- Designers turn focus on per instance, as they would any other property, instead of picking a variant.
- Overlays appear in Figma where they appear in a browser, so an open Select can be designed and reviewed.
