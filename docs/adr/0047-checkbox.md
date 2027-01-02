# 0047: Checkbox

## Status

Accepted for 0.6.0, Milestone 9's first group. It closes the gap log's "A boolean control". Its [screen reader pass](#screen-reader-pass) is still owed.

## Context

The workbench's inspector shows each boolean prop as a native checkbox styled by the site, `Check` in `apps/site/src/islands/workbench.tsx`, because the Engine has no boolean control ([GAPS.md](../GAPS.md)). Milestone 9 builds Checkbox only. Switch, a toggle Button and the mixed state wait for a consumer ([ROADMAP.md](../ROADMAP.md#milestone-9-application-shell-primitives-060-released)).

A native `<input type="checkbox">` already does what a checkbox needs: Space toggles it, a label around it or pointing at it toggles it, it submits its value, takes part in `required`, disabled fieldsets and form reset, and exposes the checkbox role and its checked state. Two things in the model don't fit it yet:

- **Semantics.** Core knows an `<input>` as a textbox. It would add `role="checkbox"` to a native checkbox, and `aria-checked` beside its own checked state, which ARIA in HTML forbids.
- **Parts.** Every semantic part is also a design part, so Figma and the CSS draw it. A native input can't contain the check icon, and the design model has no way to put one part over another. The box is what the design draws; the input is only how the web makes it operable.

## Decision

### Contract

`uiux.checkbox`, version 0.1.0:

- **Props:** `label` (what the box chooses, next to it), `accessibleLabel`, `name`, `value` (what a checked box submits, `"on"` by default, as natively), `required`, `disabled` and `invalid`.
- **State:** `checked: state.boolean({ event: "checkedChange" })`, with a `checked` payload. A change is a request, which a controlled host accepts by passing it back ([ADR 0030](0030-runtime-state-lifecycle.md)).
- **Specs:** eligible. A Checkbox holds one boolean and reports changes, like Input's text, and a spec can bind it to state and actions. Agents find it through `describeRuntime`.

### Native semantics

Element semantics get an optional `nativeType`, the `type` of a native `<input>`. Core uses it as it uses `nativeElement`:

- the role the element already has: `input` with `nativeType: "checkbox"` is a checkbox, so core adds no `role`;
- the states it already reports: a native checkbox reports checked, so `states: { checked: "aria-checked" }` declares what assistive technology is told, and core emits nothing for it. The renderer sets the native `checked` property.

Validation allows `nativeType` only on an `input`, and only `checkbox` for now. Group 2 adds `radio` when the segmented control needs it. The manifest and the JSON Schema carry it as data.

### A semantic part that covers a design part

Part semantics get an optional `covers`, the design part this element sits over instead of being one:

```ts
parts: {
  input: {
    role: "checkbox",
    nativeElement: "input",
    nativeType: "checkbox",
    covers: "box",
    label: "accessibleLabel",
    visibleLabel: "label",
    states: { checked: "aria-checked", invalid: "aria-invalid" },
  },
},
```

- A covering part isn't a design part, and validation requires `covers` to name a frame. Figma has no layer for it.
- The renderer puts it last inside the covered frame, the frame's size and transparent, so it takes the pointer and focus there. Platform CSS places it.
- A `focus` or `pointer` dimension may follow a covering part. The CSS reaches it through the covered frame: `:has(> [data-uiux-part="box"] > [data-uiux-part="input"]:focus-visible)`.
- Conformance checks a covering part's element, attributes and place inside its frame, and its frame's design as for any part.

The alternatives were a zero-size input layer, which Figma can't create, and drawing the check on the input with CSS, which can't use the icon catalog.

### Labels and Field

The root is a `<label>`, so a press on the box or the label text toggles the box natively. `labelable` is `input`, and Field's `control` slot accepts `uiux.checkbox`.

When both a Field and the Checkbox's own `label` exist, **the Field's label names the Checkbox.** A native input inside its own `<label>` that a Field's `<label for>` also pointed at would have two labels, and engines join them differently. So:

- `slotAriaAttributes` names an item whose root is already a native `<label>` with `aria-labelledby`, never `for`. `aria-labelledby` takes precedence over every `<label>` in the accessible name computation, in every engine.
- The Checkbox's own label, when shown, describes it, first in `aria-describedby`.
- The Field adds its description and error, and `aria-invalid`, as for Input ([ADR 0033](0033-input-and-field.md)).
- A press on the Field's label doesn't toggle the box. The box's own label does.

`visibleLabel` in the contract says that the text of the `<label>` around the input names it. So a spec needs `label` or `accessibleLabel`, and never both.

Without a Field, the `label` prop names it, or `accessibleLabel`, or a `<label>` the host points at its id. A Checkbox with no name logs an error in development, as Input does.

### Forms

- A checked box submits `name=value`. An unchecked box submits nothing.
- `required` is native: an unchecked required box blocks submission, and the browser focuses it.
- `disabled`, or a disabled fieldset around it, disables it natively and shows the disabled design.
- On a form reset an uncontrolled Checkbox goes back to `defaultChecked`. A controlled one requests its initial value with `checkedChange`, and its host may refuse, as Input does.

### Keyboard and focus

Native only: Tab reaches it, Space toggles it. It has no keyboard table. Inside a composite, such as a future Toolbar, it would own Space and nothing else; group 2's Toolbar doesn't accept it.

### Design

- **Parts:** the root, a `box` frame with a fixed `check` icon, and the `label` text, shown while `label` is present.
- **States:** `pointer` (rest and hover) on the whole root, because a press on the label toggles the box; `focus` on the input; `checked`; `invalid`; and `disabled`, which suppresses pointer and focus.
- **Tokens:** semantic only. The box is `color.field.bg` with a `color.border.strong` stroke ([ADR 0073](0073-field-colors.md)), and checked it is `color.action.primary.bg` with a `color.action.primary.fg` check. Its size is `icon.size.md` and its radius `radius.control`. Hover uses `color.action.ghost.bg-hover`, and checked `color.action.primary.bg-hover`, focus `color.focus.ring`, invalid `color.invalid.border` and disabled the `color.action.disabled.*` tokens.
- **The check while unchecked** takes the box's fill, because rules change styles, not visibility. Platform CSS also hides it, so forced colors don't show it.
- **Target size.** The box is 16 px at standard density, as the site's stand-in is. The whole root is the press target, and rows of checkboxes keep the 24 px spacing WCAG 2.5.8 allows.

### Figma

One component set, `checkbox`, with no variant axes. Its variant properties are `pointer`, `checked`, `invalid` and `disabled`, and focus is a boolean property that shows the ring, as for Select. Disabled suppresses the pointer, so there are 2 × 2 × 2 = 8 enabled variants and 2 × 2 = 4 disabled ones, 12 in all. The label is a text property, shown by a `showLabel` boolean. The box has no layer for the native input. The check is the `check` icon from UI/UX Icons. Identity follows the part ids, which never change.

### Compatibility with ADR 0045

- Every binding is to a semantic token.
- Every case can be addressed by part (`box`, `check`, `label`), props, the five states and the label's presence.
- No case depends on a number state.

So a component entry such as "the checked box's fill" is `{ part: "box", states: { checked: true }, property: "fill" }`, without Milestone 10.

### Deferred: the mixed state

`indeterminate` is a DOM property with no attribute, and `aria-checked="mixed"` would make `checked` a three-valued state. It waits for a consumer: selecting all of a list, a data grid's header row and a tree's partly selected branch, all in Milestone 12. It comes back through the gap log.

### Compositions to test

- In a Field, named by the Field's label and described by its own label, the description and the error.
- In a form: submission checked and unchecked, `required`, reset uncontrolled and controlled.
- In a disabled fieldset.
- Several in a fieldset with a legend, as the workbench's boolean props are.
- In a spec, bound to state, with its `checkedChange` event.

## Screen reader pass

The browser tests check the role, the name, the checked state, the relationships and axe, in Chromium, Firefox and WebKit. The pass uses the playground's Checkbox section (`pnpm dev`), and checks that:

- Tabbing to "Email me the changelog" announces a checkbox, its label and "not checked". Space announces "checked".
- In the "Notifications" Field, the box is named "Notifications" and described by its own label and the description. With the error shown, it announces "invalid" and the error.
- The required box announces "required". Submitting with it unchecked moves focus to it, and the browser's message is read.
- In the disabled fieldset, every box is announced as dimmed or unavailable.

| Screen reader | Version | Browser | Version | Result     |
| ------------- | ------- | ------- | ------- | ---------- |
| VoiceOver     |         | Safari  |         | Not tested |
| NVDA          |         | Firefox |         | Not tested |
| NVDA          |         | Chrome  |         | Not tested |

## Alternatives considered

- **Switch first.** A switch is an immediate setting, and the inspector's props are values a person composes, so the gap is a checkbox. Switch waits for a consumer.
- **A Checkbox drawn on a `<button role="checkbox">`.** It would need script for Space, labels, forms and reset, and fail without JavaScript.
- **The Field's label with `for`.** Two `<label>` elements for one input, joined differently by each engine.
- **The Checkbox's own label as the name inside a Field.** Then the Field's label names nothing, and its error would describe a control whose name doesn't mention the question.

## Compatibility

Additive. `nativeType` and `covers` are optional, so existing contracts and manifests don't change, and a contract that uses them needs this Engine version. The manifest version stays 3, because older readers ignore fields they don't know. Field's `control` slot accepts one more component, which a spec written for 0.5 never uses.

## Consequences

- A native control that the design doesn't draw has a place in the model. The segmented control's radios use it in group 2.
- The site's `Check` and `.check` go, and the gap closes.
- A Figma designer gets a checkbox whose variants match the web's states one to one.
