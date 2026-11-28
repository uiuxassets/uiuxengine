# 0013: Composite tokens

## Status

Proposed. Not implemented.

## Context

`TokenType` in `packages/tokens/src/types.ts` holds only values that a Figma variable can hold. Composite types, such as typography and shadows, are left out on purpose. As a result:

- Every text part binds font family, size, line height and weight one by one. The card and list item fixtures repeat the same four bindings on each text part. Nothing keeps them consistent, and there's no letter spacing.
- There is no elevation. A shadow can't be expressed, and the focus ring in [ADR 0011](0011-state-model.md) needs one in Figma.
- Figma designers see variables, but no text or effect styles, which is what they normally use.

Figma variables can't hold composites. Text styles and effect styles can, and their fields can be bound to variables, so styles still follow modes.

## Decision

- **Two composite types, `typography` and `shadow`, in DTCG format.** Each sub-value must be an alias to a single-value token. Modes then come from the variables, and composites never differ between modes.
- **CSS.** A typography token emits nothing of its own. Text parts that use it get the sub-values' variables. A shadow token emits one variable holding the full `box-shadow` value, built from the sub-value variables.
- **Design definitions.** A text style gains `typography: token("text.body")`, which can't be combined with the individual font fields. A frame style gains `shadow`.
- **Figma.** Each typography token becomes a local text style named after its path, with its fields bound to the alias variables. Each shadow token becomes an effect style. The plugin manages styles like variables: an Engine id in shared plugin data, and the same three-way diff. Text nodes use the text style instead of four bindings.

## Consequences

- The manifest gains style entries and two token types. A plugin that reads the current format would misread them, so `manifestVersion` goes to 2.
- The first real text components can use named type styles (body, label, caption) instead of repeating bindings.
- Text styles in Figma apply per node, so a text part that changes size by axis switches styles between variants. The planner must compare style ids, not just values.
- The "Composite tokens aren't synced yet" note in the sync report goes away.
