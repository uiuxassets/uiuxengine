# 0049: Splitter, and a number state

## Status

Accepted for 0.6.0, Milestone 9's third group. It closes the gap log's "Resizable panels". Its [screen reader pass](#screen-reader-pass) is still owed.

## Context

The shell's sidebar, inspector and bottom panel collapse and expand, but their sizes are fixed ([ADR 0044](0044-application-shell.md)). A person who wants a wider inspector or a taller output can't have one, and the gap log records it ([GAPS.md](../GAPS.md)).

The WAI-ARIA window splitter pattern is a focusable `separator` between two panes, whose value is the size of one of them, the primary pane. Arrow keys move it, Home and End take the primary pane to its smallest and largest sizes, and a pointer drags it.

The Engine has no state for a value like that. A state is a boolean, a text or a list of strings ([ADR 0024](0024-component-state-and-events.md)), and an event's payload can already carry a number, but a contract can't say it holds one.

Two rules follow from WCAG 2.2. A target is at least 24 by 24 CSS pixels (2.5.8), and a separator drawn as a 1 px line isn't. Anything that can be dragged can also be done with a single pointer without dragging (2.5.7), and keys don't count for that.

## Decision

### A generic number state

`state.number({ event, initial })` is a fourth kind of state, `NumberStateDef`:

- **Values:** finite numbers, decimals allowed. `NaN` and the infinities aren't values. A number state has no bounds, step or clamping of its own.
- **Empty and initial:** its empty value is `0`, and its initial value the contract's `initial`, else `0`. A size or a position always has a value, so there's no `null`.
- **Payloads:** an event that reports it has a `prop.number()` field, which validation checks is a finite number, as `validateState` checks a spec's initial value.
- **JSON Schema:** `{ "type": "number" }`.
- **React:** the controllable state's value type includes `number`.
- **Never a design state dimension.** A state dimension follows a boolean state, and a number has no variants. Figma lists a number state as not modelled, as it does a prop with no visual part.

It touches `contract.ts`, `validate.ts` and `json-schema.ts` in core, and `controllable.ts` in React.

### Range semantics

`semantics.range` relates an element's value to ARIA: `{ value, min, max, text }`, where `value` is a number state or prop, `min` and `max` are number props and `text` is an optional text prop. `ariaAttributes` gives `aria-valuenow`, clamped to the bounds, `aria-valuemin`, `aria-valuemax` and, when the text is given, `aria-valuetext`. Validation allows it on `separator`, `slider`, `scrollbar` and `spinbutton`.

### Bounded behavior belongs to the Splitter

The bounds are Splitter props, `min`, `max` and `step`, and the arithmetic is a pure helper in `@uiuxengine/core/behavior`, which a later numeric control can reuse:

- `clampValue(value, { min, max })` keeps a value inside its bounds. A `max` below `min` is `min`.
- `snapValue(value, { min, max, step })` rounds to the nearest step, counted from the minimum, then clamps. A step that isn't positive doesn't round. Rounding is to the step's decimals, so `0.1` steps give `0.3`, not `0.30000000000000004`.
- `stepValue(value, bounds, steps)` moves a clamped value by whole steps.

**Changing constraints.** When `min` or `max` change under a controlled value, the value is kept and shown clamped: `aria-valuenow` and the start of a drag use the clamped value, and the Splitter never requests the clamped value on its own, as [ADR 0030](0030-runtime-state-lifecycle.md) keeps a value no option has. A host that stores a preferred size keeps it, so widening the window gives it back.

Nothing makes bounds part of every number state.

### Contract

`uiux.splitter` is only the separator. The consumer owns the layout and the panes.

- **Props:** `orientation`, `vertical` or `horizontal`, `vertical` by default; `primary`, `start` or `end`, `start` by default; `min`, `max` and `step`, numbers, 0, 100 and 1 by default; `accessibleLabel`; and `valueText`.
- **State:** `value: state.number({ event: "valueChange" })`, the primary pane's size.
- **Semantics:** role `separator` on a focusable `<div>`, `tabindex="0"`. Named by `accessibleLabel` or the host's `aria-labelledby`, with a development error when it has neither. `aria-orientation` from `orientation`. `aria-controls` names the primary pane, through ADR 0048's host relationship. `range` gives its values.
- **Specs:** `specs: false`. A separator means something only between two panes, and a spec has one root until Milestone 11's layout container.
- **Forms:** none. A Splitter holds a layout, not a value a form submits.

### Direction

- **Orientation is the separator's own,** as `aria-orientation` is. A `vertical` separator stands between panes side by side and resizes them horizontally. A `horizontal` one lies between panes above and below.
- **The primary pane** is the one the value sizes. `start` is the pane before the separator in reading order, `end` the one after. The shell's sidebar is a start pane, and its inspector and bottom panel are end panes.
- **Right-to-left text.** ArrowLeft and ArrowRight follow the visual side: ArrowRight moves a vertical separator to the right whatever the direction, which grows the pane on its left. In left-to-right text that's the start pane, in right-to-left text the end pane.

### Keys

`splitterKeyAction({ orientation, direction, primary }, key)`, tested row by row like the others:

| Key                   | Vertical separator          | Horizontal separator        |
| --------------------- | --------------------------- | --------------------------- |
| ArrowLeft, ArrowRight | Moves one step to that side | Nothing                     |
| ArrowUp, ArrowDown    | Nothing                     | Moves one step to that side |
| Home                  | The minimum                 | The minimum                 |
| End                   | The maximum                 | The maximum                 |
| Enter                 | Nothing                     | Nothing                     |

A move away from the primary pane grows the value, and a move toward it shrinks the value. A key with Alt, Control or Meta does nothing.

**Enter doesn't collapse.** The pattern makes it optional. The shell already collapses and expands each panel with its toggle, and a separator that collapsed its own pane would leave two controls for one action, one of them hiding itself.

A Splitter isn't an item of any composite: Toolbar doesn't take it, and it's its own tab stop.

### Pointer and touch

- **A drag** starts on a primary-button `pointerdown` on the hit area. The Splitter captures the pointer, so the drag continues outside it, and each `pointermove` requests the start value plus the pointer's distance along the axis, toward or away from the primary pane, snapped to the step. Only a change is requested.
- **The value is in CSS pixels while dragging,** since the pointer moves in them. A host that sizes panes in other units converts.
- **It ends cleanly.** `pointerup`, `pointercancel` and `lostpointercapture` each end the drag, keeping the last value.
- **Text isn't selected during a drag:** the document's `user-select` is turned off until it ends, and restored if the Splitter unmounts in the middle of one.
- **Escape restores.** Escape during a drag requests the value it started from and ends it, as a drag is cancelled elsewhere on the platform. Outside a drag, Escape does nothing.
- **Touch** works through `touch-action: none` on the hit area, so a drag doesn't scroll the page.

### Parts

- **The hit area** is the root, the element with the role. It's 24 px thick in every density, the WCAG 2.2 target size, and as long as the panes. It lies over their edges, next to their own targets, so it can't count on spacing as a 20 px control can. It draws nothing.
- **The line** is a part inside it, centered, `stroke.control` thick, in `color.border.default`. On hover it's `color.border.strong`, while pressed `color.item.indicator`. Focus rings the hit area in `color.focus.ring`.

A consumer places the hit area over the panes' shared edge, so it overlaps both by half and adds nothing to the layout. Figma draws the line in the hit area.

### Dragging Movements (WCAG 2.5.7)

Keys don't satisfy it, so a single pointer must be able to resize without dragging. **The Splitter stays only a separator, and the alternative is the host's job.** The component's guidelines say so.

The site's alternative is a "Sizes" Menu in the top bar, beside the panel toggles: "Wider sidebar", "Narrower sidebar", "Wider inspector", "Narrower inspector", "Taller output", "Shorter output" and "Reset sizes". Each item changes that panel's preferred size by 48 px, from the size it has, within its bounds. An item is disabled when its panel isn't shown, or is already at that bound. One Menu keeps the top bar short, unlike a size control beside each toggle, and a Menu is what the shell's other commands use.

### Design and Figma

- **Axes:** `orientation`. **States:** pointer (`rest`, `hover`, `pressed`) and focus.
- **Variants:** two orientations by three pointer states, 6, with focus as a ring toggle as for Select. The root has a 96 px minimum length, so the Figma component has a size; the site's panes are longer.
- **Not modelled:** the value and its bounds, `primary`, `step` and `valueText`, listed in the sync report, and the value as a number state.
- **Identity:** the set and its layers carry Engine ids, so a renamed prop or part keeps instances linked through `key`.
- **One root direction.** The root is a row in both orientations, so the line fills its height when vertical and its width when horizontal. A horizontal line is then a filling part that a rule gives a fixed height, and the generated CSS undoes the fill's stretch, so the root's `align: center` centers it as Figma does. Before, a rule that sized a filling part another way kept the fill in CSS. No other shipped design has such a rule.

### Compatibility with ADR 0045

Every binding is to a semantic token: `control.height.sm`, `stroke.control`, `color.border.default`, `color.border.strong`, `color.item.indicator`, `color.focus.ring`, `stroke.focus` and `stroke.focus-offset`. Every case is addressable by part (`root`, `line`), prop (`orientation`) and state (pointer, focus). No case depends on the number state.

### Site

- **Where:** a Splitter at the sidebar's inline-end edge on the wide tier, at the inspector's inline-start edge and at the bottom panel's top edge on workbench pages where they dock. Each is shown only while its panel is, and only once its island has hydrated.
- **Layout version 3** stores each panel's preferred size in CSS pixels, or `null` for the default: `{ "version": 3, "panels": …, "tabs": …, "sizes": { "sidebar": 280, "inspector": null, "bottom": 320 } }`. Versions 1 and 2 keep what they have and get `null` sizes. The script in the head applies the sizes before paint, as custom properties on the root element.
- **The effective size** is the preferred size clamped in CSS, to ADR 0044's minimums and to the viewport: the sidebar and the inspector leave the stage its 480 px, and the bottom panel leaves the stage area 16rem. The bounds are registered custom properties, so the Splitters read the same numbers the CSS uses. Widening the window restores what a person chose, and tiers still collapse panels.
- **The bounds,** as implemented: the sidebar between 220 px and the smaller of 40rem and the window less the rail and 52rem; the inspector between 300 px and main's width less 480 px and the gutter; the bottom panel between 160 px and main's height less 16rem.
- **The value** is the stored size, or the size the panel has when none is stored, and a key moves it by 8 px. `valueText` is the clamped value in pixels, such as "320 pixels".
- **The sidebar's Splitter** is inside the sidebar's navigation landmark, so no content is outside a landmark, and is placed against the navigation element, so the sidebar's own scrolling neither moves nor clips it.
- **The workbench's inspector** scrolls its content inside itself, so its Splitter can stand over its edge. The token editor is also the inspector: it takes the inspector's stored size and has no Splitter, and the Sizes Menu offers only the panels with one.
- **The alternative:** the "Sizes" Menu, with a browser test that a click alone changes each panel's size. Its items are measured as its trigger is pressed.

### Compositions to test

- The three Splitters in the shell, by keys, by mouse and by touch, in left-to-right and right-to-left text. The site has no right-to-left page, so the component's browser tests cover right-to-left text, and touch runs where the browser can emulate it, in Chromium.
- A controlled host that refuses a change, and one that clamps it.
- Bounds that change under a stored size, by resizing the window, with the value shown clamped and restored.
- A Splitter whose pane collapses: the Splitter hides with it, and comes back with the size it had.

## Screen reader pass

The browser tests check the role, the name, the orientation, the values and the controlled pane, and axe, in Chromium, Firefox and WebKit. The pass uses the site's Button workbench page at the wide tier, and checks that:

- Tabbing to "Resize sidebar" announces a separator, its name and its value as a size in pixels.
- ArrowRight and ArrowLeft announce the new value. Home and End announce the minimum and the maximum.
- "Resize inspector" and "Resize output" do the same, and their arrow keys follow the side each pane is on.
- The "Sizes" Menu's items announce as dimmed when their panel is hidden or at its bound.

| Screen reader | Version | Browser | Version | Result     |
| ------------- | ------- | ------- | ------- | ---------- |
| VoiceOver     |         | Safari  |         | Not tested |
| NVDA          |         | Firefox |         | Not tested |
| NVDA          |         | Chrome  |         | Not tested |

## Alternatives

- **A split view that owns both panes.** It would decide the layout that main's grid already decides, and docking and workspaces would follow it. The separator alone fits any layout.
- **Bounds on every number state.** A state would then clamp and round itself, which only the Splitter needs. A later numeric control reuses the helper instead.
- **A value in percent.** A drag moves in pixels, and the shell's minimums are in pixels, so a percent would be converted both ways.
- **A 1 px separator with a wider invisible pseudo-element.** The hit area would then not be the element with the role, and Figma couldn't draw it.
- **Enter to collapse.** See Keys.

## Compatibility

Additive. `state.number`, `semantics.range` and the Splitter are new; a contract that uses them needs this Engine version. The manifest version stays 3: older readers ignore a state they don't model. The site's layout goes to version 3 and reads versions 1 and 2.

## Consequences

- The shell's panels resize by pointer, keys and the "Sizes" Menu, and the sizes last.
- A contract can hold a number, which Milestone 10's customization doesn't need and a later slider or numeric control can use.
- The Splitter stays out of specs until the layout container.
