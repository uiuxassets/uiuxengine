# 0011: State model

## Status

Proposed. Not implemented.

## Context

`StateDef` in `packages/core/src/design.ts` is one ordered list: a default state, interaction states (`hover`, `pressed`) and prop states (a boolean prop such as `disabled`). In Figma it becomes one `state` VARIANT property. That leaves three gaps:

- **Focus isn't design data.** The focus ring lives in `button.platform.css` as an outline. Figma has no focus variant, and the conformance suites can't check its tokens.
- **States exclude each other.** A design can't say what selected and hovered looks like, or checked and disabled. The CSS hard-codes one precedence: interaction states are suppressed while any prop state is active. Preview cases set one prop state at a time.
- **Prop states have no semantics.** Nothing says that `disabled` means `aria-disabled` or `selected` means `aria-selected`, so only hand-written renderers get them right. The list item fixture showed the effect: its disabled text failed axe's contrast check, because a generic element isn't exempt the way a disabled control is.

## Decision

- **Focus is an interaction state** (`:focus-visible`, or `data-state="focus"` when forced). A frame style gains `ring: { color, width, offset }`. It becomes an outline in CSS and a drop shadow with spread in Figma, both bound to tokens. Platform CSS keeps only what Figma can't show, such as transitions.
- **States come in independent groups.** `states` becomes named groups, for example `interaction: [default, hover, pressed, focus]`, `selected: { prop: "selected" }` and `disabled: { prop: "disabled" }`. Each group is its own Figma VARIANT property. A group can exclude others (`disabled` excludes `interaction`), so the variant count stays bounded and the precedence is written down instead of hard-coded. Rule conditions name a value per group.
- **Contracts map prop states to accessibility states.** `semantics.states: { disabled: "aria-disabled", selected: "aria-selected" }`. Renderers apply them through a shared helper, like `dataAttributes`, and the React conformance suite checks them.

## Consequences

- The design format changes, so `manifestVersion` goes to 2 and the Figma `state` property splits into several. Existing Figma files need a migration that keeps variant nodes, which depends on [ADR 0012](0012-rename-identity.md).
- Variant counts multiply across groups. Each design must declare its exclusions, and a conformance check should cap the variant count per component.
- Preview cases cover every allowed combination of groups, not one state at a time.
- Hover and pressed stay design-tool previews only. Focus is the one interaction state that also needs keyboard tests.
