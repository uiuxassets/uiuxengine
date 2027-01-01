# 0027: Overlays

## Status

Accepted, with [ADR 0023](0023-interaction-architecture.md). Select's list is a popover anchored to its trigger in browsers and an absolute layer against its anchor in Figma.

## Context

A Select's list sits above the page, next to its trigger, and must escape any container that clips or scrolls it. It must flip when there's no room below, match the trigger's width, follow scrolling, and close on Escape, on a click outside and on a choice. Tooltip, Popover, Menu, Dialog and Toast need the same, and a design tool needs to show it open without a browser.

Libraries usually do this in script: a portal, measured positions, scroll and resize listeners, and a dismissal layer. The platform now does all of it: the Popover API puts an element in the top layer and handles Escape and light dismissal, and CSS anchor positioning places it against another element, flips it and follows scrolling. The spike tested both in Chromium 159 and WebKit 27.2.

## Decision

### The model states intent

A design part can be an overlay:

```ts
list: {
  overlay: {
    anchor: "trigger",
    open: "open",
    side: "block-end",
    align: "start",
    offset: 4,
    matchAnchorWidth: true,
    flip: "block",
  },
  scroll: { block: 240 },
},
```

- `anchor` names the part it is placed against. `open` names the boolean state that shows it ([ADR 0024](0024-component-state-and-events.md)).
- `side` and `align` are logical. In horizontal writing modes `block-start` and `block-end` are above and below, and `inline-start` and `inline-end` beside it, before and after it in reading order. `flip` lets it move to the opposite side when there isn't room, and names the axis of its side, `block` or `inline`.
- A rule may change `side`, `align` and `flip`, as Tooltip's `side` prop does.
- `offset` is the gap between the anchor and the overlay: a size token or a number of pixels, like any length in a design.
- `matchAnchorWidth` makes it at least as wide as the anchor.
- `scroll` lets a part scroll on one axis up to a length, so a long list scrolls inside the overlay instead of growing past the viewport.
- The model says nothing about the top layer, popovers, portals or z-index. Each projection chooses how to deliver the intent.

### The web projection uses the platform

- **Top layer.** React renders the overlay part with `popover="auto"`, in place in the component's tree. There is no portal and no z-index: the top layer is above everything, and stays above a dialog's content when opened from inside it.
- **Trigger.** The trigger has `popovertarget` pointing at the list, so a click opens and closes it natively. The spike shows a script toggle with `source` reopens the list on a second click, because light dismissal closes it on pointer down before the click toggles it again; the declarative trigger doesn't.
- **Keyboard opening** calls `showPopover({ source: trigger })`, so the trigger is the implicit anchor however the list was opened. Keys the keyboard contract handles call `preventDefault`, so the native activation doesn't toggle it a second time.
- **Placement** is CSS from the design:

```css
@supports (position-area: block-end) {
  .uiux-select > [data-uiux-part="list"][popover] {
    margin: 0;
    inset: auto;
    position-area: block-end span-inline-end;
    margin-block-start: 4px;
    min-inline-size: anchor-size(inline);
    position-try-fallbacks: flip-block;
  }
}
```

No anchor name is needed: the popover's invoker is its implicit anchor. Both engines placed the list below its trigger, matched its width, flipped it above near the bottom of the viewport and kept it attached while a scroll container and the page scrolled.

- **Without anchor positioning**, the list is still a top-layer popover and the user agent centres it in the viewport. It works, it just isn't attached to the trigger. The reset of `margin` and `inset` is inside `@supports` because outside it the list would sit in the top-left corner; the spike confirmed it centres with the reset inside. There is no script fallback ([ADR 0023](0023-interaction-architecture.md)).

### Dismissal and controlled open

- Escape and a click outside are the browser's light dismissal. Choosing an option and Tab close the list from the component ([ADR 0026](0026-semantics-forms-focus-keyboard.md)).
- The component listens to `toggle`. A native close or open is a request: it emits `openChange`, and an uncontrolled component commits it.
- Light dismissal can't be vetoed: the spike shows its `beforetoggle` close isn't cancelable in either engine. A controlled component whose host keeps `open` true shows the list again with `showPopover` after the native close. The spike confirmed this works in both engines. The list closes for one frame, which is the honest result of a host refusing a close the person asked for. An overlay the platform closed to show another one is different: it is displaced, and isn't shown again until the host changes `open` or a person opens it ([ADR 0030](0030-runtime-state-lifecycle.md)).
- When the host changes `open`, the component calls `showPopover` or `hidePopover` to match, and emits nothing.
- Scrolling and resizing don't close the list: anchor positioning keeps it attached.
- An overlay isn't modal. It doesn't trap focus, lock scrolling or make the page inert. Dialog will decide those for itself.

### Removal

- The trigger and its list are parts of one component, so they are removed together. The browser closes a popover that leaves the document, and the spike confirmed nothing stays open or orphaned. There's nothing to clean up.
- If the focused trigger is removed, focus goes where the browser puts it. The Engine doesn't move focus for a component that no longer exists.

### Other projections

- **Previews and forced state.** A forced open state renders the overlay in place, in the page flow below its anchor or after it, without `popover`, so a preview or a screenshot shows it next to the closed state.
- **Figma** draws the overlay as a layer on its side of its anchor, as on a page that reads left to right, in variants where `open` is on ([ADR 0029](0029-figma-variant-budget.md)).
- **Specs and agents** see only the `open` state. An agent opens a Select through its actions, never by placing an overlay.

### Not in 0.3.0

- Entry and exit animations, which can come later with `@starting-style` and `transition-behavior` without changing the model.
- An arrow that points from the overlay to its anchor. The model has room for one.

## Compatibility

| Feature                                | Used for                      | Spike result                      |
| -------------------------------------- | ----------------------------- | --------------------------------- |
| Popover API, `popovertarget`, `toggle` | Top layer and dismissal       | Chromium 159 and WebKit 27.2 pass |
| `showPopover({ source })`              | Implicit anchor from keyboard | Chromium 159 and WebKit 27.2 pass |
| `position-area`, `anchor-size()`       | Placement and width           | Chromium 159 and WebKit 27.2 pass |
| `position-try-fallbacks: flip-block`   | Flipping                      | Chromium 159 and WebKit 27.2 pass |

- The Popover API has been Baseline since 2024 and anchor positioning since January 2026. `showPopover({ source })` is newer. The spike couldn't verify Firefox, because Playwright's Firefox build wouldn't start in its environment. The browser test suite has since run in Firefox in CI, including the overlay tests, and passed before 0.3.0 was released ([ADR 0023](0023-interaction-architecture.md)). In a browser without anchor positioning, the list opens centred.
- Designs without `overlay` or `scroll` are unchanged, and both shapes are covered by the manifest version change in ADR 0024.

## Consequences

- Overlays need almost no script: no portal, no position measurement, no scroll or resize listeners and no dismissal layer. Script handles focus and state only.
- Stacking can't go wrong, because the top layer replaces z-index for every overlay.
- Select, Menu, Tooltip and Popover share the model and the projection.
- Older browsers get a centred list rather than an attached one, which is the cost of not shipping a fallback.
