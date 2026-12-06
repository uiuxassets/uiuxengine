# 0033: Input and Field

## Status

Accepted for 0.4.0.

- **Reviewed.** The review kept the recommended options: Field enters specs at once, the types are `text`, `email`, `url` and `tel`, and what looks invalid is the host's to say.
- **Implemented, unreleased.** Input and Field are built as decided, with the additions under [Implementation](#implementation). The composition order in Firefox and WebKit is still to be checked by hand with real input methods before they ship.
- **Scope.** A single-line text Input, and a Field that gives an Input or a Select a visible label, a description and an error message.
- **Specs.** Input enters specs only after [ADR 0031](0031-action-provenance-and-binding.md) is implemented, which it is for 0.4.0. Field has no events, so it entered specs at once, with Select as its control, and takes an Input too now.
- **Amendments.** It extends [ADR 0026](0026-semantics-forms-focus-keyboard.md), which left labelling to a future Field, and applies [ADR 0030](0030-runtime-state-lifecycle.md) to a second form control.

## Context

Select is the only form control. It has no visible label, description or error, by design: [ADR 0026](0026-semantics-forms-focus-keyboard.md) gave those to a future Field, so that Select wouldn't have to give them up later. Input is the first control whose value a person types, which brings four questions the architecture hasn't met yet:

1. **Editing isn't choosing.** A Select's value changes once per choice. An Input's value changes on every keystroke, and with an input method editor (IME) a person composes text through intermediate values that aren't what they mean. The host may also write a value while the person is typing.
2. **A committed value.** Many hosts act when a person finishes, not on every keystroke: on leaving the field or pressing Enter. An action bound to every keystroke would be chatty, and in a spec it would send each partial value to the host.
3. **Relationships across components.** A Field's label names its control, and its description and error describe it. Today relationships exist only between parts of one contract ([ADR 0026](0026-semantics-forms-focus-keyboard.md)) and from an owner to an owned instance ([ADR 0032](0032-menu.md)). The control here is a slot item, which the owner doesn't render.
4. **Native and host validation together.** An Input is a real `<input>`, so the browser validates `required`, `maxlength` and the type itself, and shows its own message. The host has rules the browser doesn't know, and messages from a server.

It is not a form library. The Engine doesn't hold a form's values, run validation rules or decide when to show errors.

### The spike

The spike ran on plain DOM with Playwright 1.65, in Chromium, Firefox and WebKit. All three engines agreed except where noted.

| Question                                                   | Result                                                                                                                                                                                               |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Events while typing                                        | `keydown`, `beforeinput`, `input`, `keyup`. `change` fires only on leaving the field after an edit, or on Enter.                                                                                     |
| Enter in a text field                                      | `change`, then implicit submission when the form has a submit button. **WebKit fires no `beforeinput` for Enter.** A form with two text fields and no button doesn't submit.                         |
| The host writes the same value                             | The caret stays where it was.                                                                                                                                                                        |
| The host writes a different value                          | The caret moves to the end. Script writes fire no `input` event.                                                                                                                                     |
| Form reset                                                 | The value returns to the `value` attribute, and no `input` or `change` event fires.                                                                                                                  |
| An invalid submit                                          | `invalid` fires, the browser focuses the field and shows its message, and nothing is submitted.                                                                                                      |
| An invalid submit with `invalid` canceled                  | Nothing is submitted, **focus doesn't move**, and no message shows. `checkValidity()` focuses nothing either.                                                                                        |
| `:user-invalid`                                            | Supported. It matches only after a person changes the value and leaves the field, or after a failed submit, never while the field is first focused. A reset clears it.                               |
| `setCustomValidity("Taken")`                               | The field is invalid with `customError`, blocks submission, and the browser shows "Taken".                                                                                                           |
| `readonly` and `required` together                         | The field is barred from validation, so it never blocks a submit.                                                                                                                                    |
| `maxlength="3"`                                            | Typing stops at three characters. A script can write a longer value, and it is not `tooLong`.                                                                                                        |
| `beforeinput` canceled                                     | The character isn't inserted.                                                                                                                                                                        |
| A `<label for>` in another element                         | It names the input, and a click on it focuses the input. A label for a button clicks the button.                                                                                                     |
| A disabled fieldset                                        | The input matches `:disabled`, can't be focused, isn't submitted and isn't validated.                                                                                                                |
| Escape in `type="search"` inside a modal dialog            | **Chromium and Firefox clear the field and keep the dialog open. WebKit closes the dialog** and keeps the text. Escape in a text field closes the dialog in all three. This is relevant to ADR 0034. |
| IME composition (Chromium only)                            | `compositionstart`, then for each step `compositionupdate`, `beforeinput` and `input` with `isComposing: true`, then `compositionend` after the last `input`.                                        |
| The host writes a value during composition (Chromium only) | The composition is interrupted. The host's text stays, and the person's next keystroke starts a new composition after it, so the result is the host's text followed by what they composed.           |

Firefox and WebKit can't drive an IME from automation, so their composition order is checked by hand before Input ships, with the Japanese and Chinese input methods on macOS. Autofill fires `input` like typing, and can't be automated either.

The conclusions:

- **Composition needs its own handling.** Intermediate values aren't the person's value, and a host write during composition breaks it.
- **The host's own writes are safe when they echo the person's value.** A controlled input that passes back what it was given keeps the caret. A host that reformats the value moves the caret to the end.
- **The browser's message works for an Input.** Unlike Select, the field that's invalid is the field that's focused, so the browser's focus and message are right. Canceling `invalid` would leave the Engine to move focus itself, which is form-library work.

## Decision

### Components

- **`engine.input`** is a single-line text field.
  - **Props:** `type`, one of `text`, `email`, `url` and `tel`; `placeholder`, `name`, `autocomplete`, `required`, `disabled`, `readOnly`, `invalid`, `minLength`, `maxLength` and `accessibleLabel`.
  - **Slots:** an optional `leadingIcon`.
  - **State:** `value`, a controllable text state with `valueChange` and `initial: ""`.
  - **Events:** `valueChange`, with `{ value: prop.text({ nullable: true }) }` as every text state's event has, and `valueCommit`, with `{ value: prop.text() }`. The Input reports text in both.
- **`engine.field`** gives one control a visible label, a description and an error message.
  - **Props:** `label`, which is required, `description`, `error` and `invalid`.
  - **Slot:** `control`, which takes one `engine.input` or `engine.select`.
  - **No state or events.** A Field holds nothing. The error shows while `invalid` is set and `error` has text.
- **Not in this ADR.** Multiline text, numbers, dates, passwords and search fields; masks, counters, prefixes and clear buttons; groups of checkboxes or radios; form-level validation. Each is its own pattern. Passwords wait for [ADR 0031](0031-action-provenance-and-binding.md), because an agent-authored password field is a credential prompt. Search waits for Dialog, because of the Escape difference above.

### Editing

A person's edit is a request to change `value`, as for Select ([ADR 0024](0024-component-state-and-events.md)).

- **Outside composition**, every `input` event emits `valueChange` with the field's text.
- **During composition**, the Input keeps the person's text as a draft and emits nothing. At `compositionend`, it emits `valueChange` once with the composed text. If an engine fires a last `input` after `compositionend`, the Input emits nothing for it when the text hasn't changed.
- **The host's value.** A controlled Input shows the host's value. A host that passes back each `valueChange` keeps the caret where it is. A host that refuses a change, or reformats the value, gets its value shown, with the caret at the end.
- **A host write during composition** is held until `compositionend`, and then shown if it differs from what the person composed. The composition is never interrupted.
- **Empty.** A text state's empty value is `null` ([ADR 0030](0030-runtime-state-lifecycle.md)). An Input shows `null` and `""` both as an empty field. Its events always report text, so a person clearing the field reports `""`. Its initial value is `""`, so an uncontrolled Input submits `""` like a native one.

### Committing

- **`valueCommit`** fires when the browser fires `change`: when a person leaves the field after an edit, or presses Enter. It carries the field's text. It doesn't fire for a host write or a form reset.
- **Enter** isn't handled by the Input. Implicit submission is the browser's: a form with a submit button submits, after `valueCommit`.
- **Bindings.** In a spec, `valueCommit` is the event to bind an action to. `valueChange` can be bound too, but it sends every edit.

### Validation

- **Native constraints apply.** `required`, `minLength`, `maxLength` and `type` are the native attributes. On an invalid submit, the browser focuses the field and shows its own message. The Input doesn't cancel `invalid`, so the browser's choice of what to focus stays right.
- **The host owns what it shows.** `invalid` on the Input, or on its Field, sets `aria-invalid` and the invalid design state. The Field's `error` is the message. The Engine doesn't set `invalid` from native validity, so what a person sees always comes with the host's message. A host that wants only its own messages adds `noValidate` to its form.
- **No `setCustomValidity`.** A host error doesn't block submission. Blocking is the host's submit handler, which knows when a server error is stale.
- **Reset.** A form reset returns the Input to its value at appearance ([ADR 0030](0030-runtime-state-lifecycle.md)) and emits `valueChange`, as Select does. It listens for its form's `reset` event, because the native reset fires no event on the input.
- **Read-only.** A read-only Input is focusable and submitted, and never blocks a submit, which is native.

### Field and relationships across components

A Field relates its own parts to its control. The control is a slot item, so this is a new kind of relationship: the owner names the slot, and the item says which of its parts receives it.

```ts
// engine.field
semantics: {
  role: "generic",
  parts: {
    label: { role: "generic", nativeElement: "label" },
    description: { role: "generic" },
    error: { role: "generic" },
  },
  slots: {
    control: {
      labelledBy: "label",
      describedBy: ["description", "error"],
      states: { invalid: "aria-invalid" },
    },
  },
}

// engine.input and engine.select
semantics: { labelable: "input" }   // Select: "trigger"
```

- **`semantics.labelable`** names the part of a control that a label names and descriptions describe. It defaults to the root. Input's is its `<input>`, and Select's is its trigger.
- **`semantics.slots`** relates an owner's parts to a slot's item. It is allowed only on a content slot with one item, whose accepted contracts all declare a labelable part. Validation rejects anything else.
- **Rendering.** A label part rendered as `<label>` uses `for` when the labelable part is a native labelable element, such as `<input>` or `<button>`, so a click on the label focuses the input or opens the Select. Otherwise it uses `aria-labelledby`. `aria-describedby` lists only the parts that are shown, so a Field without a description or error adds nothing.
- **Merging.** The control keeps what the host gave it: its own `id`, `aria-describedby` and `invalid`. A Field adds to them, and `invalid` is set when either asks for it.
- **React.** The Field passes ids and its invalid state to its control through an internal context, which Input and Select read. It isn't a public hook ([ADR 0032](0032-menu.md)).
- **Naming in specs.** A Select in a spec needs `accessibleLabel` today, because a spec can't point at a label. Inside a Field's `control` slot, the Field's label names it, so `validateSpec` no longer asks for one.
- **No live region.** An error that appears isn't announced as it appears. On submit, the browser or the host focuses the invalid field, and its description, which includes the error, is read then. A host that shows errors without moving focus announces them itself.
- **The root's role.** A Field's root is `generic`. A `group` would need a name of its own, and naming it with the label would announce the label twice, once for the group and once for the control.

### Overlay and keyboard

An Input has no overlay and no keyboard contract of its own. It handles no keys, so Escape reaches a Dialog and Enter reaches the form.

### Figma

- **Input** is a component set with its leading icon and a text layer that shows the placeholder. Its dimensions are invalid, read-only and disabled, with focus as a toggle ([ADR 0029](0029-figma-variant-budget.md)). A prop can't suppress another prop, so read-only and disabled combine, and the set has 8 variants.
- **Field** is a frame with the label, its control as a slot that accepts only Input and Select ([ADR 0037](0037-native-figma-slots.md)), and the description and error texts. The error shows in its invalid variant, so the set has 2. The invalid variant doesn't reach the control: a designer picks the control's own invalid variant.

## Compatibility with ADR 0035

- **State models.** `value` is local interface state. An authoritative value that arrives while a person is typing would replace their draft. ADR 0035 has to say whether an authoritative update waits for the field to lose focus. This ADR holds updates only during composition.
- **Identity.** An Input's draft belongs to its node's identity. A spec that replaces the node loses the draft, like any held state ([ADR 0028](0028-runtime-state-and-actions.md)).
- **Payloads.** Both events declare their `value`. The text is what a person typed, so an action bound to it receives person-authored content in an interface an agent may have authored. [ADR 0031](0031-action-provenance-and-binding.md) decides whether that binding is allowed.
- **Data references.** A later "submit with the value of that Input" needs ADR 0035's references to another node's state. Until then, a spec's Input is useful only through its own `valueCommit`.
- **Outcomes.** An action bound to `valueCommit` reports outcomes like any other ([ADR 0030](0030-runtime-state-lifecycle.md)).

## Screen reader pass

The browser tests check roles, names, the label, description and error relationships, and axe, in Chromium, Firefox and WebKit. What a screen reader announces needs a person. The pass uses the playground's "Input and Field in use" section (`pnpm dev`), and checks that:

- Tabbing to "Email" announces the label, a text field for email, "required", the placeholder and the description "We send the receipt here." The envelope icon isn't announced.
- Typing an address that isn't one and tabbing away, then back, announces "invalid" and the error "Enter an email address, like name@example.com." as part of the description. Fixing it removes both.
- Submitting the empty form, then moving back to each field, announces "Email" and "Size" as invalid with their errors. The form doesn't move focus, as its host decided, so nothing is announced on submit: a host that shows errors without moving focus announces them itself, as decided above.
- The Select inside the "Size" Field is named "Size" by the Field's label, with no `accessibleLabel`.
- Activating the label "Email" moves focus to its field.
- In "Coupon code", typed letters are echoed, and reading the field gives the uppercased value the host wrote. Reset clears both fields, and reading them gives their empty values.

| Screen reader | Version | Browser | Version | Result     |
| ------------- | ------- | ------- | ------- | ---------- |
| VoiceOver     |         | Safari  |         | Not tested |
| NVDA          |         | Firefox |         | Not tested |
| NVDA          |         | Chrome  |         | Not tested |

A row is filled in with the versions used and either "Passes" or the defects found, each fixed before Input and Field are called accessible in a release.

## Alternatives considered

- **An Input that draws its own label, description and error.** Select would need them too, and ADR 0026 rejected it for that reason. A Field relates once, for every control.
- **A Field that owns its Input as an instance.** Then a Select would need its own Field, and a Field couldn't hold the host's control.
- **`aria-errormessage` for the error.** It is the precise attribute, but screen readers support it unevenly. `aria-describedby` is read everywhere, and the error is shown only while `invalid` is set.
- **`valueChange` only on commit.** It would leave a controlled Input unable to show what the person types, and Select's model already makes a change a request.
- **Emitting during composition.** The host would see romanized fragments, such as "nih", as the value, and a host that reformats them breaks the composition.
- **The invalid state from `:user-invalid`.** The spike shows it is consistent across engines, but the field would look invalid with no message from the host. It can return as a host option later.
- **Host errors through `setCustomValidity`.** A stale server error would block resubmission until the host clears it, and the browser would show the host's message in its own bubble.

## Compatibility

- **Packages.** Two new components and their contracts, at version 0.1.0. Select's contract gains `semantics.labelable`, a minor version.
- **Core additions.** `semantics.labelable` and `semantics.slots`, their validation, their ARIA attributes, and the spec naming rule for a labelled slot. None changes an existing contract's behavior.
- **Manifest.** It gains the two semantics fields. A 0.3 Figma plugin checks only the manifest version and reads only `semantics.label`, so it syncs Input and Field, and `MANIFEST_VERSION` stays 2.
- **Specs.** `SPEC_VERSION` is unaffected. Field, if it enters specs now, is a new component in the existing format.
- **Release.** New components and API make this part of the next minor release, with Menu.

## Implementation

What the build added to the decision, or found:

- **Implicit roles.** Core treats an `<input>` as a textbox and a `<label>` as generic, so neither gets a `role` attribute. ARIA in HTML allows a label no role.
- **Where attributes go.** An Input's `className`, `style` and data attributes go on its root, which draws the field, as on every component. Other attributes, its ref and its handlers go on the `<input>`. A press on the root outside the text, such as on the icon, focuses the text.
- **Finding the control.** The React Field finds its control by element type, an `Input` or a `Select`, which is how a spec passes it too. Any other child gets no relationships, and a development warning says so.
- **A Select's list name.** Inside a Field, a Select's list is named from the label's text when it opens, as with any `<label for>`. A click on the label opens the list, in all three engines.
- **Agent examples.** Field's design previews an Input. While Input was out of specs, the agent index example put the first accepted component that specs can use in its place. Since 0.4.0 the example uses the Input itself, and the substitution remains for any control a contract keeps out of specs ([ADR 0036](0036-spec-eligibility.md)). Field's placeholders say what each part is for, so they read right around either control.
- **Composition tests.** The browser tests dispatch the composition and input events in all three engines, with and without the last `input` after `compositionend`. Only Chromium's order comes from a real input method.
- **Tokens.** `color.invalid.fg` is new, for the error, at 4.5:1 on the canvas and on surfaces in both themes.
- **Conformance.** A text part on a native input shows its text as the placeholder, and Chromium clips an input's overflow with `clip` rather than `hidden`.

## Consequences

- Every form control gets a visible label, a description and an error the same way, and Select gains them without a change to its own design.
- The model can relate an owner's parts to a slot item, which Dialog's title and description can use for its content.
- Composition handling is proven once. Later text controls, such as a multiline field and Combobox, reuse it.
- Validation stays the platform's and the host's. The Engine adds no rules and no form state.
