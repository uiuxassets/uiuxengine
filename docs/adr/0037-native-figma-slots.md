# 0037: Content slots are native Figma slots

## Status

Accepted for 0.4.0, after the self-test passed in Figma with the Engine's sets synced. It replaces the Figma half of content slots in [ADR 0010](0010-composition.md).

## Context

[ADR 0010](0010-composition.md) gave content slots two Figma projections:

- **A single slot** was a nested instance with an INSTANCE_SWAP property that preferred the accepted component sets. A designer could swap the instance but not empty the slot or fill it with something else.
- **A multiple slot** was a frame of sample instances, one per placeholder item. Adding an item meant detaching or editing the main component, so a Select or a List in a design always showed its samples.

ADR 0010 kept the frame "until Figma's native slots prove usable from the plugin API". The plugin typings now have them: a `SLOT` component property, `slotContentId` references, `SlotNode` and `SlotSettings`.

## Decision

Every content slot, single or multiple, is a SLOT property on its component set:

| Contract or design           | Figma                                                                    |
| ---------------------------- | ------------------------------------------------------------------------ |
| The slot                     | A SLOT property named after it, keyed by its key                         |
| `accepts`                    | Preferred values: the accepted component sets, with only those allowed   |
| `required`                   | A minimum of one item                                                    |
| A slot that isn't `multiple` | A maximum of one item                                                    |
| `description`                | The property's description                                               |
| The slot node                | A SLOT node in each variant, laid out like the slot, all of one property |
| `placeholder`                | The slot's children: instances of the items, its default content         |
| `items` that fill across     | Items added in Figma stretch across the slot                             |
| `visibleWhen`                | The `show…` BOOLEAN property, on the same slot                           |

- **One model.** Single slots move off INSTANCE_SWAP too, so every slot works the same way and a designer can empty one or put any accepted component in it.
- **One property, a slot in each variant.** The sync adds the property to the set, makes each variant's slot with `createSlot()`, points it at the set's property and deletes the property `createSlot()` added. A plain frame that references the property isn't enough: Figma accepts it, then turns it into a slot with a property of its own.
- **The slot is named after the slot**, because a slot and its property have one name: renaming either renames the other. Every slot node's id is its slot's name today.
- **A frame that should be a slot is replaced**, with its items, because a frame can't become a SLOT node. The sync reads only SLOT nodes as slots, so it finds such a frame and lists it as an update.
- **The sync owns the settings.** It writes all five slot settings, and an edit to one in Figma is a conflict like any other.
- **No default.** A SLOT property's default content is its frame's children; Figma refuses to edit a default, so the sync never sends one.
- **Icon slots don't change.** They stay INSTANCE_SWAP properties of UI/UX Icons ([ADR 0005](0005-icon-references-and-uiux-icons.md)).

### What Figma enforces

The limits and the accepted components are as strict as Figma makes them, which is a flag and not a refusal. A slot with too many items, too few, or a component it doesn't accept keeps the content and reports it in `limitViolations` (`ABOVE_MAX`, `BELOW_MIN`, `HAS_NON_PREFERRED`), which Figma shows on the slot. As before, specs reject what the contract doesn't allow, and React renders any children.

### Verified in Figma

Two probes built a two-variant set on a scratch page, and the Engine's sets were synced, on 1 December 2026:

- A SLOT property can be added to a component set, not to one of its variants, and with or without options. Without a description, it reads back as `null`, and without settings it has none.
- A frame in each variant that references the set's property reads back as a `FRAME` with that reference at first. Some time later, after the plugin had closed, each had become a SLOT node with a property of its own, `items2`, `items3` and so on, and the set's property had no slot. Figma's community answers say the same: one property is shared by the slots of a set's variants when a slot is copied from one variant to the others, and `createSlot()` in a set's variant adds a property each time. The sync now makes real slots and points them at one property.
- In an instance, a slot is a `SLOT` node. A slot inside an absolutely positioned, clipping, scrolling frame, as in Select's list, keeps that frame as it was.
- A layer inside a slot can't have property references: Figma throws `Cannot set component property references on slot sublayer` on any write of them, even an empty one. It can't be exposed either: `Cannot expose instances within slots.` Slot items therefore have no `show…` or swap reference; on a placed instance they're its own layers.
- A placed slot nobody edited follows the main component: its spacing and padding, its items' size, an item inserted or removed. Once a designer edits the slot, by adding an item or overriding a property of one, it keeps its own items and their sizes, and still follows the slot's spacing and padding.
- Limits are flagged, not refused: a fourth item in a slot of at most three reports `ABOVE_MAX`, a component that isn't preferred adds `HAS_NON_PREFERRED`, and an empty required slot reports `BELOW_MIN`. `resetSlot()` restores the default content.
- Editing the description and settings works, editing a default throws, a rename keeps the property's id suffix, and deleting the property turns the slot back into a plain frame.
- A slot and its property have one name: renaming either renames the other, keeping the property's id suffix.

## Compatibility

The manifest doesn't change, so neither does `manifestVersion`. Figma files do:

- **Multiple slots are replaced in place.** Select's `options`, and Menu's and Dialog's slots in a file synced before this change, are frames. The next sync adds the SLOT property and replaces each frame with a slot holding the same items. The set and its variants stay, so placed instances stay linked, and their slot shows the default content.
- **Single slots don't migrate.** The Empty State's `action` and Field's `control` change from an INSTANCE_SWAP property to a SLOT property under the same key, and their nested instance moves into a slot. Figma can't change a property's type, so the sync stops on that set, before changing it, and says `"action" is an instance swap property in Figma and is now a slot.`, then to delete the set in Figma and sync again. Instances of the deleted set lose their link. As with the Button set in [ADR 0029](0029-figma-variant-budget.md), a migration would be a second sync path, kept for a state few files are in.
- **Plugins.** A file synced with slots needs a plugin that knows them. An older plugin doesn't read SLOT properties.

## Consequences

- A designer adds, removes and reorders the items of a Select, a Menu, a Dialog or a List on a placed instance, as in code.
- Once a designer edits a slot on a placed instance, later changes to the placeholder items don't reach that instance; changes to the slot's spacing and padding still do.
- The self-test checks that every slot is a SLOT node of its set's property, that the properties read back with their settings, that a placed List takes an item and flags a Button, and that a placed Card flags a second list. That the slots stay so is checked by the next self-test, which first requires the Engine's sets to be in sync.
- A design whose slot node has another id than its slot has a Figma slot named after the slot.
