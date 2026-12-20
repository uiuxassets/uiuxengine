# 0034: Dialog

## Status

Accepted for 0.4.0.

- **Reviewed.** The review kept the recommended options: the browser's rule for initial focus, dismissal as a request with no backdrop dismissal, the host's `returnFocus` with no guessing, and Dialog out of specs.
- **Implemented, unreleased.** What the build found is in [Implementation](#implementation).
- **Scope.** A modal dialog with a title, an optional description, open content, footer actions and a close button.
- **Specs.** Dialog is a React and Figma component only. It enters specs after [ADR 0031](0031-action-provenance-and-binding.md) is implemented and [ADR 0035](0035-reactive-runtime.md) gives one node a way to open another.
- **Amendments.** It applies [ADR 0027](0027-overlays.md) to a modal surface, which ADR 0027 left out, and builds on [ADR 0032](0032-menu.md) for its close button.

## Context

Every overlay so far is anchored to a trigger and lightly dismissed: Select's list and Menu's list are popovers ([ADR 0027](0027-overlays.md)). A dialog is neither. It is centered in the viewport, it makes the rest of the page unusable until it closes, and it often holds a form. That brings questions the overlays didn't:

1. **Modality.** The rest of the page must be inert: unreachable by pointer, keyboard and assistive technology. It also shouldn't scroll.
2. **Focus.** Something inside must take focus when the dialog opens, and focus must return somewhere sensible when it closes, even if the element that opened it is gone. A dialog is often opened by a button that the dialog's own action removes or disables, such as a row's Delete button.
3. **Dismissal.** Escape and a close button are requests a host may refuse, for example while a form has unsaved changes. Browsers limit how far a page can refuse them.
4. **Content.** A dialog holds anything: text, fields, a list. The contracts so far declare which components each slot accepts.
5. **An owned close button** whose press is the dialog's event, not the button's.

It is not a window manager. The Engine doesn't stack, queue or route dialogs, and doesn't decide when a host should show one.

### The spike

The spike ran on plain DOM with Playwright 1.65, in Chromium, Firefox and WebKit. All three engines agreed except where noted. Focus was moved by script where a click was needed to focus a button, because WebKit doesn't focus a button on click and its Tab key skips buttons on macOS.

| Question                                                         | Result                                                                                                                                                                                             |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Focus on `showModal()`                                           | The element with `autofocus`, else the first focusable element, else the dialog itself. A `tabindex="-1"` on the dialog doesn't change this.                                                       |
| `autofocus` on the `<dialog>` itself                             | **Chromium ignores it** and focuses a control, honoring a descendant's `autofocus`. **Firefox and WebKit focus the dialog**, even when a descendant has `autofocus`.                               |
| Focus moved by script after `showModal()`                        | It stays where the script put it.                                                                                                                                                                  |
| Tab inside a modal dialog                                        | Focus cycles through the dialog's controls and the browser's own interface. Nothing outside the dialog is reached. The order differs: Firefox and WebKit include the dialog itself in some passes. |
| Content outside the dialog                                       | Inert. Script focus doesn't move there.                                                                                                                                                            |
| The page behind                                                  | **Still scrolls.** `:root:has(dialog:modal) { overflow: hidden }` stops it in all three, and the scroll position is kept after close.                                                              |
| A dialog taller than the viewport                                | The dialog scrolls (`overflow-y: auto` from the browser's styles).                                                                                                                                 |
| Close, with the invoker still focusable                          | Focus returns to the invoker.                                                                                                                                                                      |
| Close, with the invoker removed, disabled, replaced or hidden    | Focus briefly stays on the focused element inside the closed dialog, then falls to `body` a task later.                                                                                            |
| Close, with the invoker disabled and re-enabled while open       | Focus returns to the invoker.                                                                                                                                                                      |
| Close, with no invoker                                           | `body` in Chromium and Firefox. WebKit keeps focus on the element inside the closed dialog.                                                                                                        |
| `showModal()` with a popover open outside the dialog             | The popover closes. An invoker inside it loses focus when the dialog closes.                                                                                                                       |
| The dialog element removed while open                            | Modality ends and focus falls to `body`.                                                                                                                                                           |
| Escape                                                           | `cancel`, then `close` a task later, with `returnValue` `""`. Escape in a text field closes the dialog too.                                                                                        |
| `cancel` prevented                                               | The dialog stays open. **A second Escape without user activation fires a `cancel` that can't be prevented, and the dialog closes.** A click inside makes the next `cancel` preventable again.      |
| `closedby`                                                       | Supported. A modal's default is `closerequest`: Escape closes, a backdrop click doesn't. `none` ignores Escape and fires no `cancel`. `any` adds backdrop clicks.                                  |
| `requestClose()`                                                 | Fires `cancel`, then `close`. It closes a `closedby="none"` dialog too. `requestClose("done")` sets `returnValue`.                                                                                 |
| A click on the backdrop                                          | Its target is the dialog. Without `closedby="any"` nothing happens.                                                                                                                                |
| `<form method="dialog">`                                         | Submitting closes the dialog, sets `returnValue` to the button's value, fires no `cancel`, and restores focus.                                                                                     |
| `close()` on a closed dialog                                     | Nothing fires.                                                                                                                                                                                     |
| `showModal()` on an open non-modal dialog, or a disconnected one | `InvalidStateError`. A second `showModal()` on a modal dialog does nothing.                                                                                                                        |
| The `open` attribute set directly                                | The dialog is shown but isn't modal. React's `open` prop sets this attribute.                                                                                                                      |
| `beforetoggle` and `toggle`                                      | Fired by dialogs in all three. `toggle` is coalesced, so an open and close in one task report one `toggle` from closed to closed.                                                                  |
| A popover inside a modal dialog                                  | It stacks above the dialog. Escape closes the popover first, then the dialog.                                                                                                                      |
| A modal dialog opened from another                               | Escape closes the top one, and focus returns to its invoker in the first.                                                                                                                          |
| Invoker commands (`command="show-modal"`, `commandfor`)          | Supported in all three. The `command` event carries its `source`, and focus returns to the invoker.                                                                                                |
| The accessibility tree                                           | `dialog "Delete file?"` named by `aria-labelledby` and described by `aria-describedby`. `role="alertdialog"` on a `<dialog>` gives an alert dialog.                                                |

The conclusions:

- **The platform does modality.** Inertness, the top layer, Escape, nesting and popovers inside a dialog are all native and consistent. The Engine should use them and add nothing, except the scroll lock, which is one CSS rule.
- **The platform restores focus when it can.** The Engine has to step in only when the invoker can't take focus, and only the host knows what should take it instead.
- **A host can refuse Escape only once per user activation.** After that, the browser closes the dialog regardless. That is deliberate, to stop pages trapping people, and the Engine mustn't undo it. A dialog that mustn't close on Escape says so before it opens, with `closedby="none"`.
- **Initial focus must not rely on `autofocus` on the dialog.** The engines disagree. The native rule for descendants is consistent.

## Decision

### Component

- **`engine.dialog`** is a modal dialog.
  - **Props:** `title`, which is required; `description`; `size`, one of `sm`, `md` and `lg`, default `md`; `dismissible`, default `true`; and `closeLabel`, the close button's accessible name, default `"Close"`.
  - **State:** `open`, a controllable boolean with `openChange` and `initial: false`.
  - **Event:** `openChange`, with `{ open: prop.boolean() }`.
  - **Slots:** `content`, a list, and `actions`, a list that takes `engine.button`.
  - **Parts:** a header with the title and the close button, the description, the content, and a footer with the actions. The content scrolls when the dialog is taller than the viewport; the header and footer don't.
- **No trigger.** A dialog opens from a Button, a Menu item, a table row or a host's own logic. The host sets `open`, and gives its own button `aria-haspopup="dialog"` when it opens one.
- **Not in this ADR.** Alert dialogs, non-modal dialogs, drawers and sheets, backdrop dismissal, open and close animations, invoker commands, and a trigger part. Each can be added without changing what this ADR decides. Alert dialogs wait for [ADR 0031](0031-action-provenance-and-binding.md), because an agent-authored alert dialog can imitate a system prompt.

### Modality is native

- **`showModal()` and `close()`.** The Dialog drives the element imperatively from `open`. It never renders the `open` attribute, which would show a dialog that isn't modal. A server render is closed, and a `defaultOpen` Dialog opens in a layout effect, before the first paint.
- **No focus trap.** The platform makes everything outside inert, so Tab can't reach it. Tab also reaches the browser's own interface, which is the platform's behavior and lets people reach the address bar. The Engine adds no script to cycle focus.
- **Scroll lock.** Platform CSS adds `:root:has(.uiux-dialog:modal) { overflow: hidden }`. The scroll position is kept. Removing the scrollbar can shift the page by its width where scrollbars take space. A host that minds sets `scrollbar-gutter: stable` on its root, which the Engine doesn't, because it would change the host's layout when no dialog is open.
- **Backdrop.** `::backdrop` uses a new token, `color.backdrop`.
- **Nesting and popovers.** A Dialog opened from another stacks above it, and a Select's or Menu's list inside a Dialog stacks above the Dialog. Escape closes the topmost. Both are native.
- **Unmounting while open.** The Dialog calls `close()` before its element is removed, so the platform restores focus as for any other close.

### Focus when it opens

- **The native rule.** The first focusable element takes focus, or the one the host marks with `autofocus`. The close button comes first in the header, so a dismissible Dialog focuses it by default. That is safe, because pressing it closes the dialog without acting, and a screen reader announces the dialog's name and description as focus enters.
- **A host's choice.** A form dialog can focus its first field instead. React's `autoFocus` doesn't do it: React focuses the element when it mounts, while the dialog is still closed, and never renders the `autofocus` attribute that `showModal()` reads. So the Dialog takes `initialFocus`, a function called as it opens, whose element it focuses after `showModal()`.
- **Never `autofocus` on the dialog itself.** The engines disagree about it. A non-dismissible Dialog with nothing focusable is focused itself, which is consistent, and its design draws no focus ring on the dialog.

### Focus when it closes

The platform returns focus to the element that was focused when the dialog opened, if it can still take focus. The Dialog handles the rest:

- **It records the invoker** when it opens: the element focused just before `showModal()`.
- **It checks focus when the dialog closes**, in the `close` event, which fires after the platform restores focus. Focus is lost if it is on `body` or still inside the closed dialog.
- **When focus is lost**, the Dialog focuses the element `returnFocus` gives, if the host gives one and it takes focus: it is connected, and focusing it moves focus there, which a disabled or hidden element doesn't. `returnFocus` is a function called at close, so it can find a replacement that didn't exist at open, such as the next row after a deleted one.
- **Otherwise focus goes to the page.** The Dialog doesn't guess. Where focus is still inside the closed dialog, as WebKit leaves it, the Dialog blurs it, so every engine ends on the page. A development warning says that focus was lost and that `returnFocus` sets where it goes.
- **Menu.** Menu focuses its trigger before `itemPress` ([ADR 0032](0032-menu.md)), so a Dialog opened from a menu item returns focus to the menu's trigger, not to an item in a closed popover.

### Dismissal is a request

- **Escape and the close button** request `open: false` with `openChange`. On Escape, the Dialog prevents `cancel` and emits the request. An uncontrolled Dialog closes. A controlled one closes when the host sets `open` to false.
- **A host can refuse** by keeping `open` true. The browser allows this once per user activation.
- **Closes the Dialog didn't make.** When the browser closes the dialog anyway, with a `cancel` that can't be prevented, or a `<form method="dialog">` submits, or a host calls `requestClose()` on the element, the Dialog follows the platform. It treats itself as closed, reports `openChange` once, and doesn't open again until the host changes `open`. This is the rule for a displaced overlay ([ADR 0030](0030-runtime-state-lifecycle.md)). It differs from a Select's list, which [ADR 0027](0027-overlays.md) shows again when a host refuses light dismissal: reopening a dialog after the browser forced it closed would undo the browser's protection.
- **Not dismissible.** `dismissible: false` sets `closedby="none"` and hides the close button. Escape does nothing and fires no `cancel`, so there is nothing to refuse. Only the host's actions close it. The guideline is to use it for a decision a person must make, and never for content.
- **Backdrop clicks don't close.** A modal's default `closedby` ignores them, and a stray click would lose a half-filled form. Backdrop dismissal can come later as a prop that sets `closedby="any"`.

### Semantics

```ts
// engine.dialog
semantics: {
  role: "dialog",
  nativeElement: "dialog",
  labelledBy: "title",
  describedBy: ["description"],
  parts: {
    title: { role: "heading", nativeElement: "h2" },
    close: { role: "button", nativeElement: "button" },
  },
}
```

- **Root relations.** `labelledBy` and `describedBy` move to every element's semantics, the root included. Today `labelledBy` is only on parts, and `describedBy` only on slots ([ADR 0033](0033-input-and-field.md)). A description that isn't shown isn't referenced, as with a Field.
- **No `aria-modal`.** A modal `<dialog>` is exposed as modal by the browser.
- **The close button** is an owned `engine.button` instance with a ghost appearance and an `x` icon, given as a literal icon reference in the instance's props. Its `accessibleLabel` is bound to `closeLabel` through the instance's prop bindings. Its semantics entry restates its own role and element, as Menu's trigger does ([ADR 0032](0032-menu.md)).

### Open content

- **No model change.** React renders any children in a content slot. `accepts` constrains specs, and gives Figma the preferred values of a slot ([ADR 0037](0037-native-figma-slots.md)). Dialog isn't in specs, so its `content` slot lists the Engine components a dialog commonly holds, which Figma offers, flagging anything else: Field, Input, Select, Menu and Button.
- **"Any component" waits for specs.** Every reader of `accepts` treats it as a list, a 0.3 Figma plugin included, so a value meaning "any" would need a new manifest version. It is decided when Dialog enters specs, with ADR 0035.

### Owned-instance events

- **The renderer binds them.** The close button's press reaches the Dialog through ADR 0032's part bindings: the Dialog binds `onPress` on its `close` instance and emits its own `openChange`. The contract doesn't declare that the instance's event means the owner's. The owner's event is declared, which is what bindings, specs and documentation need.
- **Footer actions are the host's.** The `actions` slot holds the host's Buttons, with their own handlers. A host that closes after an action sets `open` to false, or waits for the action's outcome first ([ADR 0030](0030-runtime-state-lifecycle.md)).

### Specs and agents

- **Excluded.** Dialog's contract sets `specs: false` ([ADR 0036](0036-spec-eligibility.md)), so `validateSpec`, `SpecRenderer`, `describeRuntime`, the agent index and the MCP server leave it out. Until 0.4.0, `excludedFromSpecs` listed it.
- **Why.** A spec can't open a dialog: a Button's press can't reach another node's state until ADR 0035 defines references. A spec that renders a Dialog open from the start would take over the page as soon as it rendered. And an agent-authored modal can imitate a system or credential prompt, which ADR 0031 has to rule on.

### Figma

- **Dialog** is a component set: the panel, with the header, the close Button instance, the description, a content frame with an Input placeholder, and a footer with two Buttons, Cancel and Confirm. `size` is its only variant axis, so the set has 3 variants ([ADR 0029](0029-figma-variant-budget.md)). `dismissible` shows the close button, so it is a BOOLEAN property, as every boolean prop that shows a part is.
- **No backdrop.** A component can't cover the frame it's placed in. The backdrop and centering are documented as projection differences.

## Implementation

The build follows the decision, with these findings:

- **`initialFocus`.** A test in all three engines showed that React's `autoFocus` in content doesn't take focus when the Dialog opens, so the Dialog has `initialFocus` ([Focus when it opens](#focus-when-it-opens)). A content element with `autoFocus` is ignored, and the native rule applies.
- **A forced close can't be reproduced in the test runner.** The runner gives every request user activation, so every `cancel` can be prevented. The test closes the element directly, which the Dialog handles as any close it didn't make. The plain-browser spike above is the evidence for the browser's rule.
- **Previews.** Dialog's design declares `previewState: { open: true }`, because a closed dialog shows nothing, and `previewCases` forces `data-uiux-open` from it, so a forced preview renders the dialog shown, in place and not modal. Platform CSS hides a closed one, because the generated root is a flex box.
- **Content keeps its own size.** The content slot doesn't make its items fill, because an Input has a maximum width. A host that wants a full-width control sets its width.
- **The body scrolls only when modal.** The body's scroll and the padding that keeps focus rings from being clipped apply under `:modal`, so a preview's layout is the design's.
- **Icon literals on an instance.** An owned instance's props can be literal icon references, such as the close button's `x`. In Figma the nested Button shows its own sample icon, which is listed as a projection difference.
- **Core.** `labelledBy` and `describedBy` are on `ElementSemantics`. `rootRelationAttributes` gives a root's `aria-labelledby` and `aria-describedby`, leaving out parts that aren't shown, and validation rejects a root `labelledBy` that isn't a semantic part and a `describedBy` part the design doesn't have.
- **Tests.** Nineteen browser tests cover semantics and axe, focus on open and on close, refusal, forced closes, `closedby="none"`, the scroll lock, `<form method="dialog">`, a Select inside, a Menu opener, `returnFocus` and its warning, unmounting while open, and the forced preview.
- **Not tested with a screen reader yet.** Axe passes, and the accessibility tree was checked in the spike. A pass with VoiceOver and NVDA is owed before Dialog is called accessible in a release.

## Compatibility with ADR 0035

- **State models.** `open` is local state, or authoritative when the host controls it. A spec Button that opens a Dialog is one node affecting another, which needs ADR 0035's references, or scoped local state on a common ancestor. This ADR adds neither.
- **Identity.** An open Dialog belongs to its node's identity. A patch that replaces or removes the node closes it, and focus is restored as for any close. A patch that changes its content while it's open must keep focus where it is, which ADR 0035's patches must preserve.
- **Outcomes.** "Save, then close" is an action whose outcome decides whether the Dialog closes. ADR 0035 needs a way to bind a close to a successful outcome ([ADR 0030](0030-runtime-state-lifecycle.md)). Until then it is the host's.
- **Payloads.** `openChange` declares `{ open }`, so bindings validate statically.
- **Authorization.** ADR 0031 must decide whether an agent may author a modal surface at all. This ADR proposes that `dismissible: false` is never available to agent-authored specs.

## Screen reader pass

The browser tests check modality, focus on open and close, dismissal and axe, in Chromium, Firefox and WebKit. What a screen reader announces needs a person. The pass uses the playground's "Dialog in use" section (`pnpm dev`), and checks that:

- "Delete Report.pdf" opens a dialog that announces its name, "Delete Report.pdf?", its description, and the focused "Close" button.
- Reading on with the virtual cursor or the VoiceOver cursor stays inside the dialog: the title is a heading, then the description and the actions. Nothing behind the dialog can be reached.
- Escape closes it, and "Delete Report.pdf" is announced again.
- "Delete" removes the file, and focus goes to the next file's button, which is announced, because the button that opened the dialog is gone.
- "Edit note" announces the dialog and then the "Note" field, which has focus. After changing the text, Escape keeps the dialog open. Whether the warning that appears in the description is announced is recorded as found: it is reachable by reading the dialog either way.
- "Review terms" has no close button. It announces its name and description, Escape does nothing, and focus is on "Decline".

| Screen reader | Version | Browser | Version | Result     |
| ------------- | ------- | ------- | ------- | ---------- |
| VoiceOver     |         | Safari  |         | Not tested |
| NVDA          |         | Firefox |         | Not tested |
| NVDA          |         | Chrome  |         | Not tested |

A row is filled in with the versions used and either "Passes" or the defects found, each fixed before Dialog is called accessible in a release.

## Alternatives considered

- **A scripted focus trap.** It would duplicate what inertness does, and would keep people from reaching the browser's own interface with Tab.
- **A `<div>` with `aria-modal`, or a popover.** Neither makes the page inert or blocks pointer input, so the Engine would have to do both.
- **`autofocus` on the dialog element**, to read the title before any control. Chromium ignores it.
- **Focusing the dialog itself by script.** It is portable, and some libraries do it. But it needs a focus style for the dialog in two engines, and moves a person further from the first action, when the native rule already lands on a safe one.
- **Reopening a controlled Dialog after the browser forced it closed.** It would undo the protection the browser added against pages that trap people.
- **Guessing a focus target when the invoker is gone,** such as an element with the invoker's id or its nearest focusable ancestor. A guess can land somewhere surprising, and the host knows what replaced the invoker.
- **Backdrop dismissal by default.** A stray click would lose a half-filled form, and the platform's own default for modals ignores it.
- **`accepts: "any"` now.** It would need a new manifest version, for a component that isn't in specs.
- **A trigger part, as Menu has.** Dialogs open from many places, menu items included, and a trigger would tie each one to a Button.
- **Invoker commands.** They work in all three engines, but a native open bypasses the Dialog's state. They can come later by listening to `beforetoggle`, which dialogs fire in all three.

## Compatibility

- **Packages.** A new component and contract, at version 0.1.0.
- **Core addition.** `labelledBy` and `describedBy` on every element's semantics, and their ARIA attributes. Existing contracts don't change.
- **Tokens.** `color.backdrop`, translucent black in both themes.
- **Manifest.** It gains the two semantics fields on a root, and an icon reference among an instance's literal props. A 0.3 Figma plugin checks only the manifest version, reads only `semantics.label`, and validates an instance's literals with the child's prop types, which accept an icon reference for an icon slot. So it syncs Dialog, and `MANIFEST_VERSION` stays 2.
- **Specs.** Unaffected. Dialog isn't in specs.
- **Release.** A new component makes this part of the next minor release, with Menu, Input and Field.

## Consequences

- Modality, inertness and nesting are the platform's, so the Engine has no focus trap or stacking manager to maintain.
- Focus restoration has one rule: the platform's, then the host's `returnFocus`. Later surfaces that close themselves, such as a drawer, reuse it.
- A host can refuse a dismissal only as far as the browser allows, and a dialog that mustn't be dismissed says so before it opens.
- Dialog stays out of specs until agents can open it safely, which gives ADR 0031 and ADR 0035 a concrete case.
