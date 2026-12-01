# 0026: Semantics, labelling, forms, focus and keyboard

## Status

Accepted, with [ADR 0023](0023-interaction-architecture.md). Select's semantics, forms and keyboard contract are tested in Chromium, Firefox and WebKit, and it passes with VoiceOver and Safari. NVDA isn't tested yet.

## Context

A contract's `semantics` describes the root element: one role, one native element, ARIA states from boolean props and an optional `aria-label`. Button and the Empty State need nothing more. A Select is several elements with their own roles that refer to one another: a combobox trigger that controls a listbox and points at its active option. Something must name the trigger. It is a form control, so it has a name, a value, `required` and `disabled`, and it takes part in submit, reset and validation. It moves a visual focus through options while DOM focus stays put, and it has a keyboard contract people already know from the platform.

## Decision

### Semantic parts, owned by the contract

- `semantics.parts` declares the elements other than the root that assistive technology sees, by role, and how they relate:

```ts
semantics: {
  role: "generic",
  parts: {
    trigger: {
      role: "combobox",
      nativeElement: "button",
      label: "accessibleLabel",
      controls: "list",
      activeDescendant: "list",
      states: { open: "aria-expanded", invalid: "aria-invalid", required: "aria-required" },
    },
    list: { role: "listbox", label: "accessibleLabel" },
  },
},
```

- A design must have a part of each name. It chooses layout and tokens for them, but not roles or relationships, so a design change can't break what assistive technology is told. `validateDesign` reports a missing part.
- Relationships are by part name. Renderers generate the ids (`useId` in React) and write `aria-labelledby`, `aria-controls` and `aria-activedescendant`. An id never appears in a definition or a spec.
- `activeDescendant: "list"` means the active item of the collection the list part holds ([ADR 0025](0025-collections-and-selection.md)). The attribute is absent while the list is closed or no item is active.
- `aria-haspopup="listbox"` is implied by role `combobox` with `controls` naming a part of role `listbox`, so it isn't declared twice.
- Item contracts declare their own semantics as before: an Option is `{ role: "option", states: { selected: "aria-selected", disabled: "aria-disabled" } }`, and `selected` is owner-set state ([ADR 0024](0024-component-state-and-events.md)).
- The ARIA table gains `aria-invalid` and `aria-required`, with the roles WAI-ARIA 1.2 allows them on. `ariaAttributes` gives the attributes for the root and for each semantic part, so every renderer applies the same ones.
- **Per-part bindings.** `renderParts` takes, for each part name, the element to render and the attributes, handlers and ref to put on it. A Select's renderer gives the trigger a `<button>` and the list its popover attributes, and the design still decides the parts' layout. Parts without a binding render as they do today.

### Labelling

Select has no visible label part. A label, a description and an error message belong together, and a future Field component will own all three. If Select drew its own label now, Field would have to take it away again, which would break every Select that uses it.

A Select is named in one of two ways:

- **Inside**, with `accessibleLabel`, which becomes the trigger's `aria-label`. This is the only way in a spec, because a spec has no ids to refer to.
- **Outside**, with the host's own label: `<label htmlFor>` pointing at the Select's `id`, which the trigger receives, or `aria-labelledby`. A `<label>` pointing at a button activates it on click, so clicking the label opens the list, as it would for any popover trigger.

- The list carries the select's name from the same source: `accessibleLabel` as its `aria-label`, the same `aria-labelledby`, or the text of the host's `<label>`. It isn't labelled by the trigger. A combobox named by reference gives its chosen value, so a list labelled by the trigger would be announced as "Cherry". `validateContract` rejects a part labelled by a combobox or listbox part for that reason.
- The trigger is a native `<button>`, so `disabled` is the native attribute and needs no `aria-disabled`.
- The trigger's text, the selected option's label or the placeholder, is its value, not its name: the spike shows Chromium exposes the trigger's text as the combobox's value.
- `semantics.parts.trigger.label` marks `accessibleLabel` as the naming prop. In development, React reports a Select whose trigger has no name after it mounts, from none of the three sources. `validateSpec` requires `accessibleLabel` on a Select in a spec, because nothing else could name it there.

### Forms

- A form control has `name`, `required` and `disabled` props. The value comes from its state.
- **The form value is a real input.** A Select renders a visually hidden `<input>` with the control's `name`, value and `required`, inside the component and stacked over the trigger at zero opacity with `pointer-events: none`. It is `aria-hidden` and has `tabindex="-1"`. The spike compared four ways in Chromium and WebKit:

| Approach                       | Submits its value | Required validation | Clears on reset  | Disabled by a fieldset |
| ------------------------------ | ----------------- | ------------------- | ---------------- | ---------------------- |
| `<input type="hidden">`        | Yes               | No: always valid    | No               | Yes                    |
| Visually hidden `<input>`      | Yes               | Yes                 | Yes              | Yes                    |
| Visually hidden `<select>`     | Yes               | Yes                 | Yes              | Yes                    |
| Form-associated custom element | Yes               | Yes                 | Yes, by callback | Yes, by callback       |

A hidden input can't be required and keeps its value on reset, so it's out. A custom element would mean registering a global element from a React package at import time, with no server rendering of its internals. A hidden `<select>` would duplicate every option as a second listbox. A text input does the job with nothing extra.

- **Validation.** On an invalid submit, the browser focuses the first invalid control and scrolls it into view, which is the trigger because the input covers it. The input hands focus to the trigger in the next task, and the browser hides its message as the input loses focus. Firefox attaches its message to the input after focusing it, so a handover at once would leave the message showing until the page unloads, covering the top of the list. The Select doesn't cancel the `invalid` event: the browser would then skip it when choosing what to focus, and the Select would have to take focus itself, also on `checkValidity()`, which focuses nothing. The Engine doesn't set `aria-invalid` by itself: the host owns validation display, the message included, through an `invalid` prop, which maps to `aria-invalid` and a design dimension, and `aria-describedby`.
- **Reset.** The Select listens for its form's `reset` event and resets its value as [ADR 0024](0024-component-state-and-events.md) defines. The input's own reset is ignored, because its default value isn't the Select's initial value.
- **Disabled.** `disabled`, or a disabled fieldset, disables the input and the trigger. The trigger is a `<button>`, so a disabled fieldset disables it natively, and neither the value nor the trigger can be reached. The spike confirmed a disabled fieldset leaves the form data empty.

### Focus

- **Composite focus uses `aria-activedescendant`.** DOM focus stays on the trigger while the active option moves, as the Select pattern expects. Lists that hold focusable content, such as a menu of links or a grid, can choose roving `tabindex` later; the collection logic is the same for both.
- **Opening by pointer focuses the trigger.** WebKit doesn't focus a button on click, so without this the trigger loses focus and Escape and arrow keys stop working. The spike shows the explicit focus doesn't make `:focus-visible` match, so no ring appears on a click.
- **Closing keeps focus on the trigger**, because it never left. Light dismissal by clicking elsewhere leaves focus where the person clicked.
- **Focus rings** use `:focus-visible` on the trigger. The active option is drawn with its `active` state dimension, not with focus, because it never has DOM focus.
- **Active-item scrolling** uses `scrollIntoView({ block: "nearest" })` on the active option. The spike shows it scrolls the list and leaves the page where it was in both engines.

### Keyboard

The keyboard contract follows the WAI-ARIA Authoring Practices select-only combobox, with one deliberate difference noted below.

| Key                  | Closed                                               | Open                                                   |
| -------------------- | ---------------------------------------------------- | ------------------------------------------------------ |
| Enter, Space         | Opens. The selected option is active, else the first | Chooses the active option and closes                   |
| Down Arrow           | Opens, as Enter does                                 | Next enabled option, without wrapping                  |
| Up Arrow             | Opens, as Enter does                                 | Previous enabled option, without wrapping              |
| Home, End            | Opens with the first or last enabled option active   | First or last enabled option                           |
| Page Up, Page Down   | Nothing                                              | Ten options up or down, stopping at the ends           |
| Alt + Down Arrow     | Opens without moving the active option               | Nothing                                                |
| Alt + Up Arrow       | Nothing                                              | Chooses the active option and closes                   |
| Printable characters | Opens with the first match active                    | Typeahead from the option after the active one         |
| Space while typing   | –                                                    | Part of the typeahead text when the buffer isn't empty |
| Escape               | Nothing, and the event propagates                    | Closes without a change, and doesn't propagate         |
| Tab, Shift + Tab     | Moves focus as usual                                 | Closes without a change, and focus moves as usual      |

- **The difference: Tab doesn't choose.** The Authoring Practices choose the active option on Tab. A value change should take an explicit choice, and moving through a form with Tab shouldn't change answers on the way, so Tab closes without one.
- Keyboard handling is a pure function in core, `selectKeyAction(state, key)`, returning what should happen: open, close, move, choose, type or nothing. React maps keyboard events to it and acts on the result. Each pattern's table is a fixture its keyboard contract test runs row by row.
- **Pointer.** A click on the trigger toggles the list. Moving the pointer over an option makes it active, and clicking an enabled option chooses it. A click outside closes without a change.

The test-only multi-select listbox ([ADR 0023](0023-interaction-architecture.md)) has its own contract, `listboxKeyAction`, from the Authoring Practices listbox with multiple selection. The listbox itself takes focus and is marked `aria-multiselectable`.

| Key                  | Does                                              |
| -------------------- | ------------------------------------------------- |
| Down Arrow, Up Arrow | Next or previous enabled option, without wrapping |
| Home, End            | First or last enabled option                      |
| Space                | Toggles the active option's selection             |
| Printable characters | Typeahead from the option after the active one    |
| Tab, Shift + Tab     | Moves focus out of the listbox                    |

Both tables run against the same collection, navigation and typeahead logic, which is what makes the listbox a real second consumer.

## Screen reader pass

Automated tests check roles, names, relationships that resolve to real ids, axe open and closed, forced colors and reduced motion, in Chromium, Firefox and WebKit. What a screen reader announces needs a person. The pass uses a required Select with a visible label inside a `<form>`, and checks that:

- Tabbing to the trigger announces its name, the role and the chosen option or the placeholder, and "required" and "invalid" when they apply.
- Opening announces the list and the active option, with its position in the set.
- Arrow keys, Home, End and typeahead announce each option they move to, with "selected" on the chosen one and "dimmed" or "unavailable" on a disabled one.
- Enter and Space announce the new value on the closed trigger, and Escape and Tab close without changing it.
- Submitting an empty required Select moves focus to the trigger, which announces "required", and the host's message when it sets `invalid` and `aria-describedby`.

| Screen reader | Version      | Browser | Version | Result     |
| ------------- | ------------ | ------- | ------- | ---------- |
| VoiceOver     | macOS 27.0.1 | Safari  | 27.0.1  | Passes     |
| NVDA          |              | Firefox |         | Not tested |
| NVDA          |              | Chrome  |         | Not tested |

Mobile screen readers, VoiceOver on iOS and TalkBack on Android, aren't tested either, and get rows when they are.

A row is filled in with the versions used and either "Passes" or the defects found, each fixed before Select is called accessible in a release. The VoiceOver pass was run on 29 November 2026 with the playground's required Select. On the same day it was decided that 0.3.0 ships without the NVDA rows, because no Windows machine was available. The release notes say Select hasn't been tested with NVDA, and a later release fills in the rows.

## Compatibility

- `semantics.parts` is optional, so contracts with one element are unchanged. Validating a design against a contract with semantic parts is new and only applies to such contracts.
- `ariaAttributes` keeps its signature for the root and gains a function for parts. Button's attributes are unchanged.
- `renderParts` gains an optional argument for part bindings. An Empty State installed from 0.1.0 or 0.2.0 calls it without one and renders as before.
- A text input stacked over the trigger is plain HTML with no recent features. Scrolling a blocked submission to the trigger relies on the input's box, which every engine supports.
- The keyboard contract is new behavior with no earlier version to keep.

## Consequences

- Accessibility belongs to the contract, so every renderer and design produces the same roles and relationships, and tests can check them from data.
- A Select works in an ordinary `<form>` with server actions, `FormData`, reset and native validation, with no wrapper. The browser's message doesn't show for a Select, so a form that relies on it alone needs the host's message for the Select.
- A spec can't produce an unnamed Select, and a host that forgets a label hears about it in development.
- Until a Field exists, a visible label is the host's markup, and a spec's Select is named for assistive technology only.
- Screen reader output isn't confirmed by automated tests. The pass above needs a person with VoiceOver and NVDA before Select is called accessible in a release.
