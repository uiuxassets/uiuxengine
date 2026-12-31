# 0061: Badge, Textarea, Disclosure, Code Block and number inputs

## Status

Accepted for 0.12.0. It closes five entries of the [gap log](../GAPS.md) that an audit of the site's hand-built interface added.

## Context

The site is a consumer of the Engine ([ADR 0038](0038-reference-application.md)). It drew five things by hand because no component did: the "Pro" badge, content that opens in place, the spec editor's textarea, a number field and every block of code. Each was styled with tokens, but a project that customizes the Engine couldn't reach them, they had no Figma component, and an agent couldn't use them in a spec.

## Decision

Four components and one prop value. All of them may be used in specs ([ADR 0036](0036-spec-eligibility.md)).

### Badge

`uiux.badge`, a `span` with one required prop, `label`.

- **No tone.** The one use is "Pro", which is neutral. A tone comes with the first consumer that has a status to show, and that use decides which tones there are.
- **It isn't a control,** and has no states.

### Textarea

`uiux.textarea`, a native `<textarea>` in the box an Input has, with Input's props except `type` and `icon`, and two of its own:

- **`rows`** is how many lines it shows, 3 by default and at least. A person can make it taller, except while it's disabled.
- **`font`** is `ui` or `code`, for text read character by character. The spec editor is the reason.
- **Its value works as Input's does** ([ADR 0033](0033-input-and-field.md)): an edit is a request, a composition is reported once, a form reset asks for the first value, and `valueCommit` comes when a person leaves the field. Enter adds a line, so it doesn't commit. Both components use one internal hook.
- **Field and Dialog accept it.** Tab Panel does too.

### Numbers in an Input

Input's `type` takes `number`, with `min`, `max` and `step`.

- **The value is still text,** as the native element's is. It is empty while what a person typed isn't a number. A `number` state would have to say what a half-typed number is, and no consumer needs it.
- **The role is the browser's `spinbutton`.** The contract keeps `textbox`, the role of the part for every other type, as the contract has one role for each part.
- **`min`, `max` and `step` do nothing for the other types,** like the attributes they set.

### Disclosure

`uiux.disclosure`, a native `<details>` with a `<summary>`.

- **Native, so it works before scripts run,** and the browser's find in page opens it. No `aria-expanded` is written: the browser reports it.
- **`open` is controllable state.** A press on the label is a request. What the browser opened by itself, or a person before the page hydrated, is reported, and undone when a controlled host doesn't accept it.
- **The content is any of a list of components,** and any React children. "Any component" in a spec waits for the layout container ([ADR 0035](0035-reactive-runtime.md)).
- **The design is the open one,** through `previewState: { open: true }`, as Dialog's is. The browser hides a closed one's content, and platform CSS turns the chevron. So Figma shows it open, with a property that hides the content. A closed variant needs parts whose visibility follows a state, which the model doesn't have, and one consumer isn't enough to add it.

### Code Block

`uiux.code-block`, a `<pre>` that scrolls and an owned Button that copies.

- **`code` is what is shown and copied.** In React, `children` may hold the same code with highlighting. The Engine has no highlighter, so none becomes a dependency.
- **The frame around the code takes focus,** since a keyboard needs it to scroll, and is a `group` named by `accessibleLabel`.
- **A status says what copying did,** for two seconds: `copiedText`, or `failedText` when the browser refuses. It is outside the design, so Figma doesn't show it.
- **The Button's icon is `copy`,** which an app's icon catalog has to include.

## Compatibility

Nothing published changes meaning. The `accepts` of Field, Dialog and Tab Panel grow, and Input has more props, so those four contracts have a new minor version. The spec and manifest formats stay as they are.

## Consequences

- The site uses all five, and its own versions are gone. A page carries its code once: the client reads the highlighted code from the page to hydrate it, so it still loads no highlighter.
- The site is where the Engine's components are first used together, so an audit of it is how the next ones are found.
- A screen reader pass is owed for Disclosure and Code Block, as for the components in the [roadmap](../ROADMAP.md).
