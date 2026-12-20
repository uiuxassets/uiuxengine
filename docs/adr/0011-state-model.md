# 0011: State model

## Status

Accepted. The Figma self-test passes with the badge, card and list item fixtures. Button is on state dimensions, and the legacy state list is deleted.

## Context

`StateDef` in `packages/core/src/design.ts` was one ordered list: a default state, interaction states (`hover`, `pressed`) and prop states (a boolean prop such as `disabled`). In Figma it became one `state` VARIANT property. That left three gaps:

- **Focus wasn't design data.** The focus ring lives in `button.platform.css` as an outline. Figma has no focus variant, and the conformance suites can't check its tokens.
- **States excluded each other.** A design couldn't say what selected and hovered looks like, or checked and disabled. The CSS hard-coded one precedence: interaction states were suppressed while any prop state was active. Preview cases set one prop state at a time.
- **Prop states had no semantics.** Nothing said that `disabled` means `aria-disabled` or `selected` means `aria-selected`, so only hand-written renderers got them right. The list item fixture showed the effect: its disabled text failed axe's contrast check, because a generic element isn't exempt the way a disabled control is.

## Decision

Three layers stay separate:

- **Visual states** are design data: the design's `states` and the rules that name them.
- **Semantic attributes** are contract data: `semantics.states`.
- **Behavior** stays in renderers: which element takes focus, what a press does, what disabled prevents.

Forcing a state for a preview changes how a component looks and nothing else.

### Independent dimensions

`states` names dimensions that combine freely:

```ts
states: {
  pointer: { kind: "pointer", values: ["rest", "hover", "pressed"] },
  focus: { kind: "focus" },
  selected: { kind: "prop", prop: "selected" },
  disabled: { kind: "prop", prop: "disabled", suppresses: ["pointer", "focus"] },
}
```

- A **pointer** dimension lists the pointer states it shows, starting with `rest`. It follows `:hover` and `:active`, and `data-<name>="hover"` or `"pressed"` forces it.
- A **focus** dimension is on or off. It follows `:focus-visible`, and `data-<name>` forces it.
- A **prop** dimension follows a boolean prop. It may **suppress** pointer and focus dimensions: while it's on, they look as they do at rest. Prop dimensions can't be suppressed, because the look would then contradict the semantic state.
- Rule conditions name any subset of dimensions: `when: { states: { pointer: "hover", selected: true } }`.
- `validateDesign` checks that values are known, pointer values start with `rest` and don't repeat, there is at most one pointer and one focus dimension, their names don't collide with props or slots, prop dimensions are boolean props and not axes, and suppressions name pointer or focus dimensions.

### Precedence

Rules apply in list order, and later rules win. `resolveDesign` is the reference:

- The generated CSS keeps every rule at the same specificity, with conditions inside `:where()`, so the cascade follows the same order. Suppression is part of each selector: a suppressed hover rule carries `:not([data-uiux-disabled])`, and the rest value matches while the suppressor is on.
- The Figma planner calls `resolveDesign` for every variant.
- The React conformance suite renders every allowed combination with forced attributes and checks that the computed fills, colors and ring match `resolveDesign`.

`effectiveStates(design, props, forced)` gives the value of every dimension after suppression, and `stateCombinations(design)` lists the allowed combinations, all at rest first. Preview cases cover every combination for every axis combination.

### Focus ring

A frame style gains `ring: { color, width, offset }` or `"none"`.

- In CSS it's an `outline` with `outline-offset`, bound to tokens.
- In Figma a frame with a ring gets a `focus-ring` layer as its last child, with the id `<frame id>/:ring`, which no part id can take. It has no fill and an outside stroke bound to the ring's color and width. It's positioned absolutely, the offset outside the frame on every side, with constraints that stretch it with the frame. The frame stops clipping content, so the ring shows, and keeps its shadow as an effect style.
- A layer's position and corner radius can't be bound to variables, so the offset and the ring's radius, the frame's radius plus the offset as in a browser outline, are numbers resolved at sync. `stroke.focus-offset` and `radius.control` have the same value in every mode, so nothing is lost.
- A drop shadow with the width as spread was tried first. It starts at the frame's edge, so it can't show the offset.
- `stroke.focus` and `stroke.focus-offset` are 2px tokens, matching the outline Button had in `button.platform.css`.

### Semantics

- `semantics.states` maps boolean props to ARIA states: `{ disabled: "aria-disabled", selected: "aria-selected" }`. The supported attributes are `aria-disabled`, `aria-selected`, `aria-checked`, `aria-pressed`, `aria-expanded` and `aria-busy`.
- `validateContract` checks each attribute against the role with a small owned table taken from WAI-ARIA 1.2, including inheriting roles. There's no ARIA library.
- `ariaAttributes(contract, props)` in core gives the root's `role`, unless the native element already exposes it, and the state attributes. `aria-selected`, `aria-checked`, `aria-pressed` and `aria-expanded` state `false`; `aria-disabled` and `aria-busy` are left out when off.
- `useComponent` applies them, and the React conformance suite checks them on every case, together with axe.

### Figma

- Each dimension is a VARIANT property: the pointer values, or `false` and `true` for focus and props. Combinations that suppression rules out have no variant.
- Variant names and node ids use the dimension names as they are: `pointer=hover, focus=false, selected=true`.
- Core sets no variant limit. The planner warned above 64 variants in a set until 0.5.0 ([ADR 0029](0029-figma-variant-budget.md)), and the self-test records each set's count.
- Toggling the ring layer with a BOOLEAN property would stop a focus dimension from doubling the variants. The fixtures have 6 to 8 variants each. Button has 120, so the planner warns for it; the toggle can be added later without changing the model.

### Verified in Figma

The self-test checks against the real API, and all of these hold:

- every axis and state dimension is a VARIANT property with the planned values, and the sets have exactly the planned variants (badge 6, card 8, list item 8);
- the 5 ring layers are absolutely positioned, stretched, unfilled outside strokes bound to the ring's color and width, exactly the offset outside frames that don't clip them, and they read back as applied;
- a focused instance keeps its ring around it when its text changes and when it's resized.

### Fixtures

- **Card**: pointer (rest and hover), focus and selected, 8 variants. Hovering a selected card drops its shadow, so stroke, shadow and ring meet in one part. Its focus ring has a 2px offset.
- **List item**: pointer (rest, hover and pressed) and disabled, which suppresses pointer, so each size has 4 variants instead of 6. It's an `option` with `aria-disabled`, and the conformance suite renders it inside a `listbox`.
- **Badge**: selected as a prop dimension.
- **Button**: pointer (rest, hover and pressed), focus, disabled and loading. Disabled suppresses pointer and focus, because a disabled native button can't take focus. Loading suppresses only pointer, so a loading button stays focusable. That gives 10 state combinations, and 120 variants across its 4 variants and 3 sizes, 48 of them focused. Its focus ring has a 2px offset, as in the browser. `aria-busy` comes from `semantics.states`.

## Consequences

- Nothing has been published, so the manifest version stays 1 ([ADR 0009](0009-version-policy.md)). Button's Figma set is recreated once on this model, in a duplicate file first. After the first publish, changes update in place through the keys ([ADR 0012](0012-rename-identity.md)).
- `PreviewCase` has `states` and `forced` attributes instead of `forcedState`.
- Shipped components get their role and ARIA states from the contract rather than by hand.
- Hover and pressed stay design-tool previews. Focus is the one dimension that also needs keyboard tests, and those belong to each renderer.
