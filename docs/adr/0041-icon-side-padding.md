# 0041: Icon-side padding

## Status

Accepted for 0.5.0. It amends [ADR 0040](0040-absence-in-figma.md): props a rule needs present become presence dimensions too, and a slot's default is absent.

## Context

An icon-only Button is square, so its icon sits `(control.height - icon.size) / 2` from each edge: 8 px at standard `md`. A labelled Button used `control.padding-x` on both sides, whether or not a side had an icon, so a leading or trailing icon sat 12 px in. Next to each other, a toolbar's icon-only and labelled Buttons put their icons at different distances from the edge.

The design model couldn't say otherwise:

- **Padding was symmetric.** `padding` had `x` and `y`, and nothing for one side.
- **Rules matched only absent props.** Written with `absent`, Button's base padding would be the icon inset, with rules that restore the label padding where there's no icon and a `loading: false` condition for the spinner. That reads backwards in the definition, the manifest and the CSS, and every labelled Button's CSS would change.
- **Figma showed icons with BOOLEAN properties.** A BOOLEAN can only show and hide layers. It can't change a frame's padding, so Figma would keep the label padding beside an icon.

## Decision

- **A density token for the inset.** `control.padding-icon.{sm,md,lg}` is `(control.height - icon.size) / 2` in every density: 6, 8 and 10 px in standard, 5, 6 and 8 px in compact, and 8, 10 and 14 px in comfortable. Compact `sm` needs a new primitive, `size.5`. Tokens are data and can't compute, so the value is written out, and a test checks that twice the inset plus the icon size is the height in every density and size. ADR 0040 rejected a derived padding token because only Figma needed it. This one is the padding code uses too.
- **Padding per side.** `padding` gains `start` and `end`, which override `x` on their side. In CSS they are `padding-inline-start` and `padding-inline-end`, and in Figma `paddingLeft` and `paddingRight`. A rule that sets `x` resets both sides, as the CSS `padding-inline` shorthand does, so `resolveDesign` and the cascade agree: the icon-only rule's `padding: { x: 0 }` still wins over earlier per-side rules.
- **Rules on present props.** A rule's `when` gains `present`, the props or slots that must be present, next to `absent`. In CSS it's `[data-uiux-has-<prop>]`, and `dataAttributes` sets the attribute for every prop either list names. Validation rejects a prop listed in both.
- **Button's rules.** For each size, `leading-icon-<size>` sets `start` to the inset when `leadingIcon` is present, `loading-<size>` does the same while loading, because the spinner takes the leading icon's place, and `trailing-icon-<size>` sets `end` when `trailingIcon` is present. They come before the icon-only rules. The base, the size rules and the icon-only rules are unchanged, so a labelled Button without icons has the same CSS as before.
- **Presence dimensions in Figma.** A prop named in any rule's `present` or `absent` list is a `has<Prop>` VARIANT property, in contract order. A text prop defaults to `true`, as `hasLabel` did. A slot defaults to `false`, as in code, so Button gains `hasLeadingIcon` and `hasTrailingIcon`, and `showLeadingIcon` and `showTrailingIcon` go away.
- **Planned combinations.** When the first prop of a `requireOneOf` constraint is a presence dimension and absent, its first alternative that shows a part stands for the constraint and the others are absent. Every other combination is planned. Button gets five: the label alone, with a leading icon, with a trailing icon, with both, and icon-only with its leading icon. An icon-only Button with a trailing icon looks the same with the icon swapped into the leading slot.
- **Nested Buttons.** An owned Button picks the variant for its props through the same rule, so one with only a trailing icon and no label is the icon-only variant rather than whatever variant comes first.
- **Ids.** A node id leaves out a presence value at its default, and one the others imply. Labelled Buttons without icons keep their ids, and so do icon-only Buttons: their leading icon follows from `hasLabel=false`, so their ids are the ones ADR 0040 gave them. Every existing variant is renamed in place, so no variant is left with a name that lacks the new properties.
- **Applied state.** The plugin compares what it applied last with what it reads to find edits made in Figma. Applied state from an earlier sync is read in the current format, one `paddingX` as both sides. A variant's name and the VARIANT properties Figma derives from the names are never edits, because the plugin writes the names on every sync, even of a variant it keeps as a conflict.

### Variant counts

| Set    | Dimensions                                                                     | Before | After |
| ------ | ------------------------------------------------------------------------------ | ------ | ----- |
| Button | 4 variants, 3 sizes, 5 label and icon combinations; pointer, disabled, loading | 144    | 360   |

No other Engine or fixture set has a rule on a prop's presence, so no other count changes.

## Compatibility

- **Manifest.** `MANIFEST_VERSION` goes from 2 to 3. A reader of version 2 would apply a rule on a present prop unconditionally and draw both sides with `x`, which [ADR 0009](0009-version-policy.md) counts as misreading. A 0.4 plugin rejects a version 3 manifest and says so.
- **CSS.** Button's CSS gains the nine inset rules. Nothing else in it changes.
- **Tokens.** `control.padding-icon.*` and `size.5` are new. A project's token overrides that change `control.height` or `icon.size` without the inset get a warning from `uiuxengine generate`, because icons next to a label stop lining up with icon-only controls. It's a warning, not an error: the Button still works.
- **Figma files.** The first sync adds `hasLeadingIcon` and `hasTrailingIcon`, removes `showLeadingIcon` and `showTrailingIcon`, renames the 144 existing variants in place and creates the 216 variants with icons. Instances of icon-only variants stay linked.
- **Interrupted syncs.** A variant or layer gets its Engine id as soon as it's created, so a sync that fails partway leaves nothing the next one can't find. An earlier plugin gave them the id only once written: a variant without an id that's named like a missing variant becomes it, and an empty one named like an existing variant is removed, because Figma refuses two variants with one name.
- **Placed instances.** An instance that showed an icon with `showLeadingIcon` or `showTrailingIcon` hides it after the sync, until it's switched to `hasLeadingIcon=true` or `hasTrailingIcon=true`. Instances in files that use a published library change when the library update is accepted.
- **Self-test.** It checks that every labelled Button variant pads a side with an icon by `control.padding-icon` and a side with the label by `control.padding-x`, that a placed Button switched to `hasLeadingIcon=true` stays linked and shows its icon, and that one switched to `hasLabel=false` with `hasLeadingIcon=true` lands on the icon-only variant. No label and no icon isn't planned, and the Figma API refuses to switch an instance to it rather than picking the nearest variant, so making a Button icon-only takes both properties. The self-test checks that refusal too.

## Consequences

- An icon sits as far from a Button's edge with a label as without one, in code and in Figma, and a change to `control.height` or `icon.size` reaches both through the same variables once the inset follows.
- A designer picks a Button's content with three variant properties instead of hiding layers, and every combination they can pick is drawn as code draws it.
- Button's set is 2.5 times larger. Each presence dimension costs a doubling, less what the contract rules out, and only components with a rule on a prop's presence pay it.
- Input's leading icon and Select's chevron still sit at `control.padding-x`. Whether they should use the inset is a separate decision.
