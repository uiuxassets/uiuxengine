# 0025: Collections and selection

## Status

Accepted, with [ADR 0023](0023-interaction-architecture.md). Select and the test-only multi-select listbox share the collection, selection, navigation and typeahead logic in core.

## Context

A content slot holds a list of items, and renderers key them by position. That is enough for a card's actions, which never change, but not for a list a person navigates: when an item is inserted, the active item must stay the same item, the selection must still name the same options, and assistive technology must be told about the same element. Select, Listbox, Menu, Tabs, Tree and Data Grid all need the same answers, and none of them should depend on how items are rendered.

## Decision

### Identity is a key

- An item's **key** identifies it within its collection. It is a non-empty string, unique among the collection's items, and it is distinct from the item's position, its label and, in general, its value.
- An item contract names its key prop in an **item descriptor**:

```ts
item: { key: "value", text: "label", disabled: "disabled" },
```

- `key` names a required text prop. An Option uses its `value`, because a select's value already has to be unique. A future tree or grid item can name an `id` prop and keep a value that repeats.
- `text` names the text prop used for typeahead and as the item's text where its owner shows it, such as a Select's trigger.
- `disabled`, optional, names a boolean prop. Disabled items stay in the collection, can't be chosen and are skipped by navigation.
- `validateContract` checks that the descriptor names props of the right kinds.

### Collections are data, built without a DOM

- `createCollection(items, contracts)` in core takes slot items, `{ component, props }` in order, and returns the ordered keys and, for each key, its index, text, whether it is disabled and its props. It returns issues instead of throwing: an empty key, a duplicate key, or an item whose contract has no descriptor.
- React reads the same data from direct children: `<Select><Option value="a" label="Apple" /></Select>` is read as `[{ component: "engine.option", props: { value: "a", label: "Apple" } }]` from the element tree during render. Nothing registers itself after mounting, so server rendering and the first client render agree.
- Slot items whose contract has a descriptor are rendered with their key as the React key, instead of their position.
- Specs validate keys the same way: a duplicate option value in a spec is an issue at its path, and `__proto__` and other reserved names are ordinary strings, because collections use `Map`, never object keys.

### Selection is pure logic

- A **single** selection is a key or `null`. A **multiple** selection is a list of keys in collection order.
- `selectItem`, `toggleItem` and `clearSelection` are pure functions of the collection and the current selection. They refuse disabled keys and keys the collection doesn't have, and return the selection unchanged.
- **Navigation** (`moveActive`) gives the next, previous, first and last enabled key, moving by one or by a page of ten enabled items, without wrapping.
- **Typeahead** keeps a buffer of typed characters that expires after 500 ms. The buffer matches the start of an item's text, ignoring case. A first character searches from the item after the active one, and typing the same character repeatedly cycles through the items that start with it. A longer buffer searches from the active item itself, so typing "ap" keeps Apple active rather than moving past it. Time comes in as an argument, so the logic has no timers.
- `keyOf("value", "options")` is a constraint for an owner: its state `value` must be the key of an item in slot `options`, or empty. `validateSpec` checks it against a spec's items. `validateProps` can't, because React items are elements, so a React owner reports a key that names no item in development.

### When the collection changes

The Engine never rewrites application state, so a change to the items never changes the value by itself.

| Change                 | Active item                                                                                     | Selection                                                                                                |
| ---------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Items inserted         | Stays the same item                                                                             | Unchanged                                                                                                |
| Items reordered        | Stays the same item, at its new position                                                        | Unchanged, still in collection order                                                                     |
| Active item removed    | The next enabled item after its old position, else the previous one, else none (`repairActive`) | Unchanged                                                                                                |
| Active item disabled   | Moves as if removed                                                                             | Unchanged                                                                                                |
| Selected item removed  | Unchanged                                                                                       | Unchanged. It names no item, so the owner shows its empty state and reports the stale key in development |
| Selected item disabled | Unchanged                                                                                       | Unchanged: a disabled item may stay selected, as in HTML                                                 |

### Owner-set item state

- The owner gives each item its owner-set state ([ADR 0024](0024-component-state-and-events.md)): a Select gives each Option `selected`, derived from its value, and `active`, from its own active key. In React this goes through context keyed by the item's key, so an Option has no prop a consumer could set.
- The owner's display text is derived: a Select's trigger shows the text of the item its value names, or its placeholder.

### A text part that shows derived text

A text node may take its content from a derived source instead of a prop: `content: { selectedText: { state: "value", slot: "options", empty: "placeholder" } }`. It shows the text of the item in `slot` whose key `state` holds, or the `empty` prop when there is none. `validateDesign` checks that the state is a text state, that the slot is a content slot, that a `keyOf` constraint ties them together and that `empty` is a text prop. Renderers resolve it with core. Design tools show its placeholder, the Figma planner makes it a TEXT property named after the part, and no longer reports the Select's `value` as a prop without a visual part.

## Compatibility

- Contracts gain an optional `item` descriptor, and constraints gain `keyOf`. Existing contracts are unchanged.
- `renderParts` keys slot items by their key when the item contract has a descriptor, and by position otherwise, so the Empty State renders as before.
- A text node with `content: { selectedText }` is a new shape that a 0.2.0 reader would misread. It is covered by the manifest version change in ADR 0024.
- Core adds `createCollection`, the selection, navigation and typeahead functions, the keyboard contracts and `keyOf`. The React hooks that bind them stay internal until an independently distributed component or block needs them ([ADR 0032](0032-menu.md)).

## Consequences

- Menu, Tabs, Tree and Data Grid reuse the collection, navigation and typeahead, and add only their own semantics.
- Keys give agents and tests a stable way to name an item, independent of order and label.
- A value that names no item is visible, as an empty Select and a development error, instead of being silently replaced.
- Collections are built by reading the element tree, so items must be direct children or data. An Option wrapped in another component isn't seen; the development check reports children it can't read.
