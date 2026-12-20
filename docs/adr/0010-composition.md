# 0010: Composition

## Status

Accepted. Implemented in core, React, specs and the Figma plugin, and the Figma self-test passes with the card and list fixtures.

## Context

A component couldn't contain another component:

- `SlotDef` in `packages/core/src/contract.ts` had one kind, `icon`.
- A design node was a frame, text or icon. Frames nest, but a part couldn't be another Engine component.
- A `SpecNode` had props, icon slots and events, and no children, so an agent couldn't describe a card with a list in it.
- In Figma, the plugin treated every `INSTANCE` as an icon, and skipped nodes inside instances when it read the document.

Most components after the first few need composition: a dialog with buttons, a list of list items, a field with an input and a hint.

## Decision

The model lives in core. React, Figma and specs are projections of it, and none of their limits shape it.

### Two kinds of composition, both plain data

- **Owned parts.** A design node `{ kind: "instance", id, component: "engine.button", props }` renders another component as a fixed part, such as the card's action button. Each prop is a literal or a binding to a parent prop, `{ prop: "actionLabel", placeholder: "Open" }`. The placeholder is what design tools and previews show when the parent prop has no value. An instance may set only its own `layout.width` and `layout.height`. Rules may override those two and nothing else.
- **Content slots.** `slot.content({ accepts: ["fixture.list-item"], multiple: true, required: true })` in the contract, rendered by a design node `{ kind: "slot", id, source: { slot }, layout, items?, placeholder? }`. The consumer fills it. `layout` lays out the items, `items` sets their sizing, and `placeholder` holds sample items (`{ component, props }`) for previews and design tools.

### Validation

- Instance literals are checked with the child's `validateProps`.
- A binding must name a parent prop of the same kind. An enum binding's parent values must all be values of the child prop.
- Required child props must be provided: by a literal, or by a binding to a required parent prop or one with a default.
- A component can't contain itself. `createManifest` orders components so the components a design places come first, and reports cycles as "Components contain each other: a > b > a."
- A slot node must name a content slot, and an icon node an icon slot. Placeholder items must be accepted components with valid props, checked recursively.
- Cardinality is the only count. A single slot takes at most one item, and a required slot at least one. There are no minimum or maximum counts.
- An optional slot that is empty is hidden only through an explicit `visibleWhen: [{ prop, present: true }]`. An empty array isn't present. Nothing is hidden implicitly.

### Framework independence

Core resolves an instance's props (`instanceProps`) and a slot's items (`slotItems`). `renderParts` in `@uiuxengine/react` is the React projection: it renders owned instances and data items through a `component` callback, and React nodes as they are. The boundaries test keeps React out of core.

### CSS isolation

Every child keeps its own class and generated CSS. Parent selectors use child combinators from the parent's root, `.uiux-card > [data-uiux-part="content"] > *`. They stop at the child's root or the slot frame, so a parent's part id never matches a child's part. A parent sets only the sizing of an owned child, and a slot sizes its items through `items`. The React conformance suite renders a list item inside a parent whose part ids `label` and `text` clash with the item's. It checks that the item's computed styles inside the parent equal its standalone styles, apart from sizing.

### Specs

A content slot takes a `SpecNode` or a list of them. Validation recurses, checks `accepts`, and rejects a list in a single slot. `validateSpec` takes `maxDepth` (default 8) next to `maxNodes` (default 100). Exceeding either is an issue, never a stack overflow: a spec nested 20,000 levels deep returns one issue. JSON Schema can't express depth or count nodes across levels, so `toSpecSchema` describes shape and `validateSpec` enforces the limits. `SpecRenderer` renders only validated specs, with nested nodes as React elements.

### Figma

Superseded in part by [ADR 0037](0037-native-figma-slots.md): single and multiple content slots are native Figma slots. Owned parts are as below.

- **Owned parts** are an `INSTANCE` of the child's variant that matches the instance's props: its axis values and prop states, with the pointer at rest and no focus. The instance sets every TEXT and BOOLEAN property of the child, so it reads back the same as it was written. Nested instances are exposed (`isExposedInstance`), so designers edit them in place.
- **A single slot** is an instance with an `INSTANCE_SWAP` property whose default is the placeholder's variant and whose preferred values are the accepted component sets.
- **A multiple slot** is a frame laid out like the slot, holding one sample instance per placeholder item. The self-test records which plugin API members mention slots. Until Figma's native slots prove usable from the plugin API, the frame stays.
- **Planning and reading.** The planner plans component sets in manifest order, so a child's set exists before its parent's. The reader tells Engine instances from icons by the Engine id on the main component and its set. Overrides of a nested instance are keyed by the child's property keys, so renames keep them.

### Differences between projections

- **Content.** React renders whatever accepted content it's given at runtime. Figma shows a fixed sample: the placeholder items. A placeholder's own nested content, such as the items of a list placed in a card, isn't applied to the nested instance. Figma shows the child's own samples instead.
- **Bindings.** In React a bound prop flows from the parent at runtime. A Figma component property can't drive a nested instance's text, so the bound value is the placeholder, and designers change it on the exposed nested instance.
- **Accessible names.** `semantics.label` names a component for assistive technology through `aria-label`. Figma has no accessible names, so the sync report lists the prop.

### Verified in Figma

The self-test syncs the fixtures next to the Engine's Button and confirms:

- The 22 owned parts and slot items are exposed instances of their child's variant, and they read back with the overrides that were written.
- Single slots read back with their component default and preferred component sets.
- Overrides on a placed card's nested button and a placed list's first item survive an update to every variant root, of parents and children alike. They also survive the next revision's changes to the card's gap and the list item's padding, and the nested item picks up the new padding.
- The plugin API has no members that mention slots, so a multiple slot stays a frame of samples.

## Consequences

- The manifest format gains two node kinds and a slot kind. Nothing is published yet, so `MANIFEST_VERSION` stays 1, per [ADR 0009](0009-version-policy.md). Specs that were valid stay valid, so `SPEC_VERSION` stays 1.
- The three conformance suites check composition. Core covers validation, ordering, CSS and spec limits. React checks that owned instances and slot items render as their components, fill as designed and keep their own styles. The Figma planner points instances at the right variants with the right overrides.
- The Figma self-test syncs the fixtures, which contain the Engine's Button, without writing the Button. It requires the Engine's component sets to be in sync. It checks that overrides on nested instances survive updates to both the parent and the child: a card's button, and a list's first item.
- Not covered yet: bindings into a child's content slots, and slot content that a parent passes on to a child.
