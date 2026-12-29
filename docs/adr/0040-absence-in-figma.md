# 0040: Absent props in Figma

## Status

Accepted. It is a projection decision like [ADR 0029](0029-figma-variant-budget.md): a design's rules don't change, and neither do CSS, React, tokens or previews.

## Context

A design rule can apply when a prop is absent. Button's `icon-only-<size>` rules match `{ props: { size }, absent: ["label"] }` and set the width to `control.height.<size>` and the horizontal padding to 0, so a Button with only an icon is square. In CSS the rule is `:not([data-uiux-has-label])`, and it applies by itself.

A BOOLEAN property in Figma can only show and hide layers. It can't change a frame's width or padding, so a `showLabel` property would leave the padding on both sides of the icon, and the Button wouldn't be square.

Two other options were considered:

- **A derived token**, such as a padding that equals the control height minus the icon. It would add tokens that exist only for Figma, which the token pages, the token export and the override file ([ADR 0039](0039-project-token-overrides.md)) would all have to explain. Code doesn't need them.
- **A structural redesign**, where the Button's root has no padding and the label carries it. It would change the CSS and React of every Button to work around a Figma limit.

## Decision

- **Presence dimensions.** A prop named in any rule's `when.absent` or `when.present` ([ADR 0041](0041-icon-side-padding.md)) becomes a VARIANT property `has<Prop>`, with the values `true` and `false`, instead of a `show<Prop>` BOOLEAN. A text prop defaults to `true` and a slot to `false`, as in code. Button has `hasLabel`, `hasIcon` and `hasIconEnd`, matching `data-uiux-has-label` and the others in CSS. Props that only show a part, with no rule on their presence, keep their BOOLEAN property.
- **Rules apply as in code.** Variants are enumerated over the axes, the presence dimensions and the states, and each is resolved with `resolveDesign`, with the prop present or absent from its `has<Prop>` value. In a `hasLabel=false` variant the icon-only rule applies: width and height are bound to `control.height.<size>` and the horizontal padding is 0. The label is hidden there but keeps its TEXT property.
- **Identity.** Node ids leave out a presence dimension at its default, and one the others imply ([ADR 0012](0012-rename-identity.md)). An icon-only variant's id is such as `variant=primary,size=md,hasLabel=false,pointer=rest,disabled=false,loading=false`.
- **What the contract requires.** A `requireOneOf` constraint whose first prop is absent in a variant is met by its first alternative that shows a part, and the others are absent. Button needs a label or an icon, so its `hasLabel=false` variants have `hasIcon=true`, and the icon can be swapped. A `requires` constraint works the same way: `iconEnd` requires the label, so it is absent in every `hasLabel=false` variant.
- **Nested components.** An owned instance picks its `has<Prop>` value from its props, so Dialog's `close`, a Button with an icon and no label, is the square variant.
- **Layout.** Presence dimensions are row properties in the set's grid, not state columns.

### Variant counts

Button is the only set with a rule on a prop's presence. Its five label and icon combinations give it 360 variants ([ADR 0041](0041-icon-side-padding.md)). The planner's tests confirm the count, and the self-test checks in a real file that every icon-only variant is square, as wide as `control.height` and shows its `icon`.

## Compatibility

Presence dimensions don't change the manifest: the planner reads the same design data. The `requires` constraint does, because a reader that ignores it would plan an icon-only Button with an end icon, so `MANIFEST_VERSION` is 5.

## Consequences

- An icon-only Button is square in Figma, as in code, and a change to `control.height` reaches both through the same variable.
- A designer picks `hasLabel` like any other variant property, instead of hiding a layer.
- Every prop whose absence a rule depends on doubles its set. That's the price of showing a layout rule in Figma, and it is paid only by components that have one.
