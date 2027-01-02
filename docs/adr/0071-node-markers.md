# 0071: Node markers

## Status

Accepted for 0.14.0.

## Context

A host that renders a spec sometimes needs the element a node became: to scroll to what an agent just changed, to point at it, or to draw a cursor or a comment beside it. The case that asked for it is a canvas where agents design together, each with a cursor that moves to the node it is about to change.

`SpecRenderer` gave no way to find it. It passes no ref, and a host can't register a component of its own under an Engine id ([ADR 0015](0015-canonical-identity.md)). Comparing the page before and after an edit finds the wrong element as soon as the edit moves its neighbours, and finds none for a change that is about to happen.

## Decision

- **`markNodes` on `SpecRenderer` puts a node's `key` on its root element,** as `data-uiux-node`. Every Engine component passes data attributes to its root, so the renderer adds the attribute and no component changes.
- **It is off by default.** A page that doesn't ask for it has the same HTML as before.
- **Only a node with a `key` is marked.** A position isn't an identity: it names another node after an insertion.
- **The value is the key as the spec gives it.** Keys are unique among siblings only, as in React, so a host that looks nodes up across a whole spec gives each its own key.
- **A host's own component passes the attribute on,** as it does for the ones that force a state in previews.
- **`node` is a reserved name,** so no prop, slot, state or dimension emits the same attribute ([ADR 0053](0053-one-brand-prefix.md)).

The attribute is for finding an element. It isn't a styling hook, and it says nothing about what the node may do.

## Alternatives considered

- **The runtime's own identity of a node,** which is unique in a spec. It is an opaque string that holds the path to the node, so it changes when the node moves to another parent, and a host would have to build it to look it up.
- **A callback with each node's element.** It needs a ref on every component, a host's included, and a host has to keep a map that the DOM already is.
- **A wrapper element around each node.** It breaks the layout of the slot the node is in.
- **Always on.** It adds an attribute to every page for the few hosts that read it.

## Consequences

- A host finds a node with one selector, `[data-uiux-node="…"]`, with the key escaped by `CSS.escape`.
- A test of a rendered spec can find a node without relying on its text.
- What an agent chose as a key is in the page's HTML when a host turns this on.
