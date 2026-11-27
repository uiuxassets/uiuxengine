# 0004: Design definitions generate CSS

## Status

Accepted

## Context

Code and Figma drift apart when each is maintained by hand. Parity is only achievable within a vocabulary both platforms can express.

## Decision

- Each component has a design definition: parts with stable ids, a layout vocabulary that maps to flexbox and Figma auto layout, token bindings, ordered rules for variants and states, and visibility conditions.
- `emitCSS` generates the component CSS from it. The Figma plugin reads the same data.
- Browser-only behavior (focus-visible rings, transitions, reduced motion, cursors) lives in a hand-written `{name}.platform.css` that is explicitly not synchronized.
- All rule conditions are wrapped in `:where()`, so specificity is uniform and rule order is the cascade, matching how the Figma plugin applies rules.
- Strokes are emitted as inset box shadows to match Figma's inside strokes without changing the box size.
- Generated CSS is committed, and a test fails if it is out of date.

## Consequences

- A change in a design definition is visible as a CSS diff in review and reaches Figma on the next sync.
- Arbitrary CSS is not part of the shared model. Customers can still add platform CSS, which doesn't reach Figma.
- The vocabulary will grow with real components and must stay expressible in Figma.
