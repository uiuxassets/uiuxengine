# 0010: Composition

## Status

Proposed. Not implemented.

## Context

A component can't contain another component today:

- `SlotDef` in `packages/core/src/contract.ts` has one kind, `icon`.
- A design node is a frame, text or icon. Frames nest, which the card and list item fixtures prove on every platform, but a part can't be another Engine component.
- A `SpecNode` has props, icon slots and events, and no children, so an agent can't describe a card with a button in it.
- In Figma, the plugin treats every `INSTANCE` as an icon (`readIcon`), and skips nodes inside instances when it reads the document.

Most components after the first few need composition: a dialog with buttons, a list of list items, a field with an input and a hint.

## Decision

Two kinds of composition, both plain data:

- **Owned parts.** A design node `{ kind: "instance", id, component: "engine.button", props }` renders another component as a fixed part, for example a dialog's close button. `props` holds literal values or bindings to the parent's props (`{ prop: "closeLabel" }`). The parent sets only the part's layout sizing, never the inside of the child.
- **Content slots.** `slot.content({ accepts: ["engine.list-item"], multiple: true })` in the contract, rendered by a design node `{ kind: "slot", id, source: { slot } }`. The consumer fills it.

On each platform:

- **CSS.** The child keeps its own class and generated CSS. The parent's CSS targets the part's wrapper only, so a child's styles never depend on where it's used.
- **React.** `renderParts` gets an `instance` callback that renders the registered React component, and content slots take React nodes.
- **Figma.** An owned part is an `INSTANCE` of the child's variant that matches its props, with property overrides for the bound props. A content slot is an `INSTANCE_SWAP` property whose preferred values are the accepted components, or a frame with sample content for `multiple`. The planner orders component sets by dependency and rejects cycles. The reader tells icons from components by the main component's Engine id.
- **Specs.** A content slot takes a `SpecNode` or a list of them. Validation recurses and checks `accepts`. `maxNodes` already counts every node.
- **Manifest.** Each component lists the components it uses, and the manifest orders them so dependencies come first.

## Consequences

- A new design node kind means a plugin that reads the current format would misread new manifests. `manifestVersion` goes to 2, per [ADR 0009](0009-version-policy.md). Specs that are valid today stay valid, so `SPEC_VERSION` stays 1.
- The conformance suites must check nested components: the child renders with its own parts, and the Figma instance points at the right variant.
- Overrides on nested instances in Figma must survive updates to both the parent and the child. The self-test needs a fixture with an owned part.
- Open questions: how a parent picks the child's variant when a bound prop is an axis, and whether nested instance properties are exposed in Figma ("expose nested instances") or only the parent's own props.
