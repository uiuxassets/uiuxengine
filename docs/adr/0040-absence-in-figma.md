# 0040: Absent props in Figma

## Status

Accepted for 0.5.0. It is a projection decision like [ADR 0029](0029-figma-variant-budget.md): a design's rules don't change, and neither do CSS, React, tokens or previews.

- **Amended for 0.5.0 by [ADR 0041](0041-icon-side-padding.md).** Props a rule needs present are presence dimensions too, and a slot's dimension defaults to `false`, so Button also has `hasLeadingIcon` and `hasTrailingIcon` and 360 variants. Icon-only variants show their leading icon through `hasLeadingIcon=true`, not by implication. Their ids don't change: a node id leaves out a presence value at its default and one the others imply.

## Context

A design rule can apply when a prop is absent. Button's `icon-only-<size>` rules match `{ props: { size }, absent: ["label"] }` and set the width to `control.height.<size>` and the horizontal padding to 0, so a Button with only an icon is square. In CSS the rule is `:not([data-uiux-has-label])`, and it applies by itself.

The Figma planner showed a part that depends on a prop's presence through a `show<Prop>` BOOLEAN property, `showLabel` for Button. A BOOLEAN property can only show and hide layers. It can't change a frame's width or padding, so the planner skipped these rules and listed them as limitations. Hiding the label in Figma left the padding on both sides of the icon, and the Button wasn't square.

Two other options were considered:

- **A derived token**, such as a padding that equals the control height minus the icon. It would add tokens that exist only for Figma, which the token pages, the token export and the override file ([ADR 0039](0039-project-token-overrides.md)) would all have to explain. Code doesn't need them.
- **A structural redesign**, where the Button's root has no padding and the label carries it. It would change the CSS and React of every Button to work around a Figma limit.

## Decision

- **Presence dimensions.** A prop named in any rule's `when.absent` becomes a VARIANT property `has<Prop>`, with the values `true` and `false` and the default `true`, instead of a `show<Prop>` BOOLEAN. For Button that's `hasLabel`, matching `data-uiux-has-label` in CSS. Props that only show a part, with no rule on their absence, keep their BOOLEAN property.
- **Rules apply as in code.** Variants are enumerated over the axes, the presence dimensions and the states, and each is resolved with `resolveDesign`, with the prop present or absent from its `has<Prop>` value. In a `hasLabel=false` variant the icon-only rule applies: width and height are bound to `control.height.<size>` and the horizontal padding is 0. The label is hidden there but keeps its TEXT property.
- **Identity.** Node ids leave out a presence dimension at its default, so `hasLabel=true` variants keep the ids they had before it existed ([ADR 0012](0012-rename-identity.md)). Only the `hasLabel=false` variants are new, with ids such as `variant=primary,size=md,hasLabel=false,pointer=rest,disabled=false,loading=false`.
- **What the contract requires.** A `requireOneOf` constraint whose absence props are all absent in a variant needs one of its other props, so the first one that shows a part is present there. Button needs a label or an icon, so its `hasLabel=false` variants show the leading icon, with no BOOLEAN property, and the icon can still be swapped. `showLeadingIcon` keeps its default, off, for labelled Buttons, as in code. A trailing icon alone is shown by swapping the leading one.
- **Nested components.** An owned instance picks its `has<Prop>` value from its props, so Dialog's `close`, a Button with an icon and no label, is the square variant.
- **Layout.** `hasLabel` is a row property in the set's grid, not a state column. Button's grid is 6 columns by 24 rows.

### Variant counts

| Set    | Dimensions                                                      | Before | After |
| ------ | --------------------------------------------------------------- | ------ | ----- |
| Button | 4 variants, 3 sizes, label presence; pointer, disabled, loading | 72     | 144   |

No other Engine or fixture set has a rule on an absent prop, so no other count changes. The planner's tests confirm the count, and the self-test checks the square variants in a real file.

## Compatibility

- **Manifest.** Unchanged: the planner reads the same design data.
- **Figma files.** The first sync renames Button's 72 variants in place, adding `hasLabel=true` to their names, creates 72 `hasLabel=false` variants and removes the `showLabel` property. Renamed variants keep their nodes, published keys, overrides and bindings.
- **Placed instances.** They stay linked. An instance that hid its label with `showLabel` shows it again after the sync, until it's switched to `hasLabel=false`. Instances in files that use a published library change when the library update is accepted.
- **Self-test.** A new step checks that every `hasLabel=false` Button variant is square, as wide as `control.height` and shows its leading icon, and that a placed Button switched to `hasLabel=false` stays linked and keeps its leading icon.

## Consequences

- An icon-only Button is square in Figma, as in code, and a change to `control.height` reaches both through the same variable.
- A designer picks `hasLabel` like any other variant property, instead of hiding a layer.
- Every prop whose absence a rule depends on doubles its set. That's the price of showing a layout rule in Figma, and it is paid only by components that have one.
