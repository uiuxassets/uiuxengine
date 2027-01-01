# 0048: Composite navigation: a segmented control, Tabs and Toolbar

## Status

Accepted for 0.6.0, Milestone 9's second group. It closes the gap log's "One choice among a few" and "Tabs". Its [screen reader pass](#screen-reader-pass) is still owed.

## Context

Three of the shell's stand-ins are composites, one tab stop holding several controls that the arrow keys move between ([GAPS.md](../GAPS.md)):

- **The color mode and density switches** in the top bar are Buttons with `aria-pressed`, one pressed at a time. That's one choice among a few, a radio group, announced as unrelated toggle buttons.
- **The bottom panel's switch** between React, Spec and Events is the same kind of Buttons, and on the narrow tier the inspector and the bottom panel are stacked below the stage. Both are tabs.
- **The stage bars** above the workbench's and the token editor's stages are rows of Selects and Buttons, each its own tab stop. That's a toolbar.

Core has one navigation policy, for vertical lists ([ADR 0032](0032-menu.md)): whether disabled items are reachable and whether moves wrap. Select, Menu and the multi-select listbox each have their own key table. A horizontal composite also needs the reading direction, which item holds the tab stop, and whether moving selects. When a composite holds another, such as a Select in a toolbar, both see the same keys.

## Decision

### Four policies

`@uiuxengine/core/behavior` gets four separate policies, which each component combines. Each holds only the options these three components use. It isn't a generic composite engine.

| Policy     | Options                                                                                                                                 | Segmented control         | Tabs                           | Toolbar                           |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ------------------------------ | --------------------------------- |
| Navigation | `orientation`, `wrap`, `disabled` (`skip` or `focusable`). The reading direction is an input, since the document decides it at run time | Native                    | Horizontal, wraps, skips       | Horizontal, wraps, skips          |
| Focus      | `tabStop`: `selected` or `lastFocused`, with a roving `tabindex`                                                                        | Native: the checked radio | The selected tab               | The last focused item, else first |
| Selection  | `followsFocus`                                                                                                                          | Native: yes               | Yes, with automatic activation | None                              |
| Activation | `automatic` or `manual`                                                                                                                 | Native                    | Automatic                      | Each item's own                   |

`NavigationPolicy` gains `orientation`, `"vertical"` when left out, so `LISTBOX_NAVIGATION` and `MENU_NAVIGATION` are unchanged. `tabStop(collection, { selected, lastFocused }, focus, navigation)` gives the key that holds the tab stop: the policy's choice while it is reachable, else the first reachable item. `TABS_POLICY` and `TOOLBAR_POLICY` combine them as data.

**Activation.** Tabs activate automatically: arrowing to a tab selects it and shows its panel at once, because the site's panels are already rendered and cheap to show. Manual activation, where Enter or Space selects the focused tab, applies when showing a panel is slow or has side effects, such as a request. No current panel is, so the policy has the option and Tabs don't expose it yet.

### Keyboard tables, named by pattern

Each pattern has its own table, a pure function of the key and the state, tested row by row like `selectKeyAction`:

- **`tabsKeyAction({ orientation, direction, activation }, key)`:** in a horizontal list, ArrowRight moves to the next tab and ArrowLeft to the previous one, reversed in right-to-left text; ArrowUp and ArrowDown do nothing. In a vertical one, ArrowDown and ArrowUp. Home and End go to the first and last tab. Enter and Space select the focused tab when activation is manual, and do nothing when it's automatic.
- **`toolbarKeyAction({ orientation, direction }, key)`:** the same arrows, Home and End move between items. Every other key belongs to the focused item.

A key with Alt, Control or Meta does nothing in either table, so browser and system shortcuts pass.

### Nested composites

The innermost composite handles the keys it owns and stops them. Other keys pass outward. A toolbar acts only on a key no item has handled.

| Focus on               | Keys it keeps                                                         | Keys the toolbar takes              |
| ---------------------- | --------------------------------------------------------------------- | ----------------------------------- |
| An open Menu or Select | Every key, Tab included, which closes it first                        | None                                |
| A closed Select        | ArrowUp, ArrowDown, Home, End, Enter, Space and typing, which open it | ArrowLeft and ArrowRight            |
| A Menu's trigger       | ArrowUp, ArrowDown, Enter and Space, which open the menu              | ArrowLeft, ArrowRight, Home and End |
| A Button               | Enter and Space                                                       | ArrowLeft, ArrowRight, Home and End |

So an open Select or Menu stops the propagation of every key it receives. A closed Select already prevents the keys it handles, and the toolbar skips a key whose default was prevented. In a vertical toolbar the closed Select's ArrowUp and ArrowDown would conflict; no toolbar is vertical, and a vertical one would need its own row here.

### Host-element relationships

A part can relate to an element its host owns, by an id the host passes. `semantics.host` lists the relationships an element takes that way: `controls` (`aria-controls`) and `labelledBy` (`aria-labelledby`). `ariaAttributes` and `partAriaAttributes` take the ids in `host`, and leave out a relationship whose id isn't given. A tab controls its panel, and a panel is named by its tab, though each is its own component. The Splitter needs `controls` for the pane it resizes in group 3.

### Vocabulary

- The `tab`, `tablist`, `tabpanel`, `toolbar`, `radiogroup` and `radio` roles.
- `nativeType: "radio"`, an `<input type="radio">`, which reports its checked state natively, as a checkbox does ([ADR 0047](0047-checkbox.md)).
- `semantics.orientation` names an enum prop of `horizontal` and `vertical` as `aria-orientation`, on the roles that support it. Tabs and Toolbar are horizontal, which is what their roles mean without it, so they don't declare it. The Splitter does.

### Segmented control: native radios

`uiux.segmented-control` holds one choice among a few, with items `uiux.segment`.

**The spike.** A group of `<input type="radio">` with a shared name, in Chromium, Firefox and WebKit through Playwright, before this ADR settled:

| Behavior                                     | Chromium             | Firefox              | WebKit                                                    |
| -------------------------------------------- | -------------------- | -------------------- | --------------------------------------------------------- |
| Arrow keys move focus and check the radio    | Yes                  | Yes                  | Yes                                                       |
| Wraps at the ends                            | Yes                  | Yes                  | No                                                        |
| ArrowLeft is "next" in right-to-left text    | Yes                  | Yes                  | No: ArrowRight is always next                             |
| Skips a disabled radio                       | Yes                  | Yes                  | Yes                                                       |
| Home and End                                 | Nothing              | Nothing              | Nothing                                                   |
| Tab lands on the checked radio, one tab stop | Yes                  | Yes                  | Only with the system's "Press Tab to highlight each item" |
| Shift+Tab with none checked                  | The last radio       | The first radio      | As above                                                  |
| Submission, `required`, reset, fieldsets     | Native, and all pass | Native, and all pass | Native, and all pass                                      |

**Native radios hold.** Every engine moves and checks with the arrow keys, keeps one tab stop, skips disabled radios and does forms natively. The differences are each engine's platform behavior, which its users already meet in every form on the web, and overriding them would mean replacing the native keyboard. So core gets no radio-group key table, and the segmented control doesn't handle keys.

**Contract.**

- `uiux.segmented-control`: `accessibleLabel`, `name`, `required` and `disabled`; a `value: state.text({ event: "valueChange" })` that is the key of one of its segments or empty; a `segments` slot of `uiux.segment`. Role `radiogroup` on a `<div>`, named by `accessibleLabel` or the host's `aria-labelledby`. Specs are eligible, as for Select.
- `uiux.segment`: `value`, `label` and `disabled`, with an owner-set `checked` state, as Option's `selected` is. Its root is a `<label>`, and its `input` part is the radio, `nativeType: "radio"`, which `covers` the root. A covering part may cover the root, whose CSS chain is then the part alone.

**Forms.** The radios share the control's `name`, or a generated one, so the browser groups them. The checked segment submits `name=value`; with none checked nothing is submitted. `required` is on every radio, as HTML requires, so a group with none checked blocks submission. On a form reset, an uncontrolled control goes back to `defaultValue` and a controlled one requests its initial value, which its host may refuse.

**Inside a Toolbar: deferred.** Native radios move on ArrowLeft and ArrowRight, which a toolbar also takes. Until one needs to, a toolbar doesn't hold a segmented control.

### Tabs: compound, with a root that draws nothing

The site needs panels placed anywhere: on the narrow tier they are the shell's inspector and bottom panel, which main's grid places. So Tabs are compound:

- **`Tabs`** owns the selected value and the ids that relate tabs to panels. It isn't a contract: it draws nothing, so it has no design, CSS or Figma component. In React it's a context provider with `value`, `defaultValue` and `onValueChange`.
- **`uiux.tab-list`**, role `tablist`, holds `uiux.tab` items in a `tabs` slot. It declares the `value` state, which its Tabs root holds.
- **`uiux.tab`**, role `tab` on a `<button>`: `value`, `label` and `disabled`, with an owner-set `selected` state (`aria-selected`). It `controls` its panel through the host relationship.
- **`uiux.tab-panel`**, role `tabpanel`: a `value` that names its tab, and a `content` slot. It's named by its tab through the host relationship, and takes the tab stop after the tab list, with `tabindex="0"`, so a panel without focusable content can be reached. A panel whose content starts with a focusable element passes `tabIndex={-1}`, so Tab doesn't stop twice; the site's panels do.

The model expresses this without a core change beyond the host relationships, so the fallback, a TabList relating to panels the host owns, isn't needed.

**Panels.** Inactive panels stay mounted and `hidden`, so a panel keeps its state, such as the event log, while it isn't shown. Ids come from `useId`. When the selected tab is removed or disabled, `repairActive` moves selection to the next tab, and focus with it if the tab had focus.

**A panel needs a tab list.** A TabPanel acts as a panel only while its Tabs root has a TabList mounted. Without one, every panel is shown with no role, as plain content. The narrow tier relies on it: its tab list exists only once the page has hydrated in a narrow window, so without JavaScript, and on wider tiers, the inspector and the output stay as they are.

**Shared bars.** A TabList and a Toolbar can sit side by side in one visual bar, as tabs and their panel's actions do. They are siblings, never nested, and each is its own tab stop.

**Specs:** `specs: false` for the three contracts, because a tab and its panel are related by ids that a host gives them, and a spec has none ([ADR 0062](0062-layout-container.md)).

### Toolbar

`uiux.toolbar`, role `toolbar`, named by `accessibleLabel` or the host's `aria-labelledby`, holds an `items` slot of `uiux.button`, `uiux.select` and `uiux.menu`. A Field around a Select counts as the Select: its visible label stays, and the Select is the item. Segmented controls, Tabs and toolbars aren't items. A child it can't take logs an error in development.

- **Roving tab stop.** Each item's focusable element is the first one inside it, outside any popover. The tab stop is the last focused item, else the first enabled one. A disabled Button can't take focus, so it's skipped.
- **Changes while focused.** When the item with focus is removed, focus moves to the item now at its place, else the previous one, as `repairActive` hands over an active key. Added and reordered items keep the tab stop where it was.
- **Specs:** it may be used in one, with the items its slot lists ([ADR 0062](0062-layout-container.md)).

### Design and Figma

- **Segmented control:** a track with the control's stroke and a Button's height, holding the segments 2 px inside it, in three sizes ([ADR 0066](0066-control-sizes-and-defaults.md)). An unchecked segment is its label in `color.fg.muted`, which hover brightens to `color.fg.default` without a background, as a tab's does. The checked one is drawn as a secondary Button, and hover doesn't change it. Pointer and focus follow the segment; disabled suppresses them. A segment's corners and the gap between segments follow the track, and on the web the checked look slides between segments (see [Sliding indicators](#sliding-indicators)).
- **Tab:** the label centred in the tab, above an indicator on its bottom edge, which the selected tab fills with `color.item.indicator`. A transparent spacer as tall as the indicator sits on the top edge, so the label stays centred at any control height. Pointer and focus follow the tab. On the web, the underline slides between tabs.
- **TabList and Toolbar:** a horizontal frame of their items, with no style of their own, so a bar's surface is the host's.
- **TabPanel:** a frame that holds its content, with the focus ring the panel takes.

In Figma, each is a component set, with focus as a ring toggle as for Select. Tabs as a whole are an arrangement a designer makes from a TabList and TabPanels, as a developer does.

- **Variants:** a segment has 18, its pointer, checked and disabled states with disabled suppressing pointer, in three sizes, and a tab has 6, the same with selected and one size. The segmented control has 3. The tab list, the tab panel and the toolbar have one each, and the tab panel's focus is its ring toggle. That's 30 variants in six sets.
- **Identity:** each set and layer has its Engine id, as every component does, so renaming a prop, a part or a value keeps instances linked through `key`. The radio a segment covers has no layer, so it has no identity in Figma.

### Sliding indicators

When the value changes, one segment loses the checked look and another gains it, and a tab's underline does the same. Drawn on each item, the selection would jump instead of moving to its new place. A transition written for one component would be copied into each one that has one selected item among several, with its own timing and its own bugs. So moving a selection is part of the design model, and the segmented control and Tabs both use it.

[ui-sdk.dev's segmented control](https://ui-sdk.dev/docs/react/components/segmented-control) has a separate `SegmentedControlIndicator` part. Script measures the checked item and sets `--…-left`, `--…-top`, `--…-width` and `--…-height` on it, CSS moves the part with them, `data-visible` shows it once it's placed, and `data-activation-direction="none"` stops the first placement from animating. The consumer writes the indicator's look on that part. We keep the measuring, the variables and the rule that the first placement doesn't animate. We don't keep a hand-written part, because then its look would live outside the definition, and Figma and customizations wouldn't see it.

#### An indicator is declared on a slot

A container declares an indicator on the content slot that holds its items:

```ts
{
  id: "segments",
  kind: "slot",
  source: { slot: "segments" },
  indicator: { state: "checked", part: "root" },
}
```

The tab list declares `{ state: "selected", part: "indicator" }` on its `tabs` slot, which slides the underline.

- **`state`** is the item state the indicator follows. **`part`** is the item's frame that has the look. **`duration`**, a duration token, is how long a move takes, and defaults to `duration.movement`.
- **The look stays on the item.** The indicator draws what the item's design gives `part` while `state` is on: its fill, stroke, shadow and radius, in each pointer state. Nothing is written twice. A customization of the segment's checked look moves with the indicator, and Figma keeps drawing it on the item's variants.
- **Validation:**
  - The slot takes several items.
  - A design has at most one indicator.
  - On every item the slot accepts, `state` is a boolean state the owner sets, with no event of its own, and a state dimension follows it.
  - The item's design has no variant axes but those its owner sets for every item, and no rule on one changes what the layer draws, because one layer can't draw several items' looks at once ([ADR 0066](0066-control-sizes-and-defaults.md)).
  - `part` is a frame of the item.
  - `duration` is a duration token.
  - `validateDesign` takes the other components' designs as a `design` lookup for these checks. The manifest and the Figma plan pass it.

#### On the web: one layer under the items

`emitCSS` takes the definitions of the components a design contains, so it can read each item's look. For an indicator it emits:

- The slot frame gets `position: relative; isolation: isolate`.
- Its `::before` is the layer. It sits under the items, at `--_uiux-indicator-x`, `--_uiux-indicator-y`, `--_uiux-indicator-width` and `--_uiux-indicator-height`, and shows only while the root has `data-uiux-indicator`.
- For each combination of the item's states other than focus, the layer takes the look of `part`, through `:has(> .uiux-segment:where([data-uiux-checked]))` and the like. The CSS writes only the combinations that differ from what an earlier rule already gives.
- While the layer is shown, the item's own fill and stroke under `part` are transparent, so the look isn't drawn twice.
- The position and size transition over the indicator's `duration`, only while the root's `data-uiux-indicator` is `moving`. The position is `left` and `top`, not `translate`: WebKit runs a `translate` transition on its compositor, ahead of `width` on the main thread, so a layer that moves right and narrows passed its destination before settling back. The fill and stroke always transition over `duration.feedback`, as the item's own do.

The properties start with `_` because they're private to the generated CSS and the renderer, and aren't tokens. `indicatorSelectors(contract, design, definitions)` gives a renderer the slot's and the items' selectors, and `INDICATOR_PROPERTIES` the property names, so a renderer builds no selector itself.

**The one place a parent styles its item.** Elsewhere a parent sets only its items' sizing, and an item keeps its own class and CSS. Here the parent's CSS makes the indicated part's fill and stroke transparent, because the layer draws them. It's limited to the part the indicator names, while the layer is drawn and colors aren't forced.

#### Placing the layer

The React renderer's internal `useIndicator` hook places the layer, for the segmented control and the tab list alike:

- After every render, it measures the indicated part in the slot frame and sets the four properties on the root, in pixels. A `ResizeObserver` on the frame and its items measures again when a label, the density or a loaded font changes the size.
- Measurements are divided by the frame's scale, so a fractional width or a scaled ancestor still gives a layer that covers the part exactly.
- The first placement sets `data-uiux-indicator="placed"`, so the layer appears where it belongs without sliding. Moving the state to another item sets `moving` until the move's transitions end, then `placed` again. It's set, and the style computed, before the new box is written: a box the browser computes while the layer is still `placed` jumps. A resize while `placed` follows at once. When no move starts, as under reduced motion, it goes back to `placed` at once.
- With no item in the state, the root has no `data-uiux-indicator` and the properties are removed, so each item draws itself. That is also what a page without JavaScript, or before hydration, shows.

The hook stays internal, like the other React bindings, until a block needs it.

#### Forced colors, reduced motion and Figma

The layer, the transparent item and the transitions are all inside `@media (forced-colors: none)`. In forced colors, the browser replaces backgrounds and box shadows with system colors, and a layer would show as a block in the wrong place. So the layer is off there, and the checked segment and the selected tab's underline keep their own `Highlight` from their platform CSS. The transitions are also inside `(prefers-reduced-motion: no-preference)`: with reduced motion the layer moves at once.

Figma has no motion between variants of an item in a frame. The segment's and the tab's variants keep the look, and the sync report says that it slides in code.

#### Corners and spacing inside the track

A theme token, `radius.control-inner`, is the radius of a control inside a track: `max(0, radius.control - CONTROL_TRACK_INSET)`. `CONTROL_TRACK_INSET` is 2 px, exported from `@uiuxengine/tokens`. The track's padding uses the constant, and a segment's root uses the token, which aliases `size.1`, so the corners are 1 px inside a 3 px track. Curves are concentric only when the inner radius is the outer radius minus the distance between them; with `radius.control` on both, the gap at each corner was wider than along the sides.

Semantic tokens alias primitives, so the token can't be computed from `radius.control`. As for `control.padding-icon`, a test checks the relation, and `checkTokenOverrides` warns when an override changes `radius.control` without `radius.control-inner`.

The track's stroke is an inset box shadow, drawn inside the padding, so it doesn't move the curves, and a segment is 1 px from the stroke. Segments are 1 px apart too, the inset minus `stroke.control`, which a test checks. So the space around the checked segment is the same on every side.

### Compatibility with ADR 0045

Every binding is to a semantic token: the segment's look is `color.fg.muted`, `color.fg.default` and the secondary Button tokens with `radius.control-inner`, the tab's indicator `color.item.indicator`, the panel's ring `color.focus.ring`, and the lists' gaps `control.gap.*`. Every case a customization can address is a part, a prop or a boolean state: `checked` and `selected`, pointer, focus and disabled. No case depends on a number state.

### Compositions to test

- Field around a Select inside a Toolbar, with the Select's keys kept while it's open and ArrowLeft and ArrowRight passing to the toolbar while it's closed.
- A Menu inside a Toolbar, whose trigger keeps ArrowUp, ArrowDown, Enter and Space.
- A TabList beside a Toolbar in one bar, each its own tab stop.
- Nested Tabs, as the site's narrow tier holds the bottom panel's tabs, each list driving only its own panels.
- A segmented control in a form, with `required`, submission, reset and a disabled fieldset.
- A segmented control under a scaled ancestor, with segments of fractional width, whose layer still covers the checked one.

## Screen reader pass

The browser tests check roles, names, the checked and selected states, the relationships between tabs and panels, and axe, in Chromium, Firefox and WebKit. The pass uses the playground's "Segmented control, Tabs and Toolbar in use" section (`pnpm dev`) and the site's workbench, and checks that:

- Tabbing to "Shipping" announces a radio group and its name, then the radio, its label and its position, such as "1 of 3". The arrow keys announce each radio as checked, and "Pickup" as dimmed.
- Tabbing to "Output" announces a tab list and the selected tab, "selected", with its position. The arrow keys announce each tab as selected, and the next Tab press reaches the panel, named after its tab.
- Tabbing to "Output actions" announces a toolbar. The arrow keys move between Copy, Format, More and Clear, and the toolbar is one tab stop.
- On the site's narrow tier, the "Panels" tabs switch between the inspector and the output, and the bottom panel's own tabs are announced as a separate tab list.

| Screen reader | Version | Browser | Version | Result     |
| ------------- | ------- | ------- | ------- | ---------- |
| VoiceOver     |         | Safari  |         | Not tested |
| NVDA          |         | Firefox |         | Not tested |
| NVDA          |         | Chrome  |         | Not tested |

### Site

- The color mode and density switches are segmented controls, and their tests read the checked state instead of `aria-pressed`.
- The bottom panel's switch is a TabList with a panel for each view.
- On the narrow tier, Tabs switch between the inspector and the output. Without JavaScript, the two stay stacked.
- The stage bars are Toolbars.
- The layout in `apps/site/src/store.ts` goes to version 2 with the selected tabs. A version 1 layout keeps its panels and gets the default tabs.

## Alternatives

- **A radio-group key table over buttons,** with `role="radio"`. It would make every engine wrap and follow the reading direction, at the cost of rebuilding native forms, `required` and fieldsets. The spike found nothing that calls for it.
- **One `Tabs` component with a design,** drawing the list above the panels. The narrow tier's panels are placed by the shell's grid, which such a component can't do.
- **A TabList relating to panels the host owns.** It's the fallback the plan kept, and the host relationship it needs is built anyway. Compound Tabs give the same markup with less wiring in the host.
- **A generic composite engine** in core, with every pattern's options. Three components don't call for one, and each pattern keeps its own key table.
- **A hand-written indicator part, as ui-sdk.dev has.** Its look would be the consumer's, outside the definition, and Figma and customizations wouldn't follow it.
- **A sliding transition in the segmented control's platform CSS.** It works for one component, and Tabs and every later one would copy it.
- **An indicator with a look of its own in the container's design.** The checked look would be defined twice, and could drift from the variants Figma draws.
- **The View Transitions API.** It animates snapshots, so a hover during a move would show on a picture, not the control. Only one transition runs at a time per document, so two controls changing together would interrupt each other.
- **CSS anchor positioning,** with the layer anchored to the checked item. The overlays already need a fallback where it isn't supported ([ADR 0027](0027-overlays.md)), and here the fallback would be measuring, so measuring is the one path.

## Compatibility

New contracts, policy options, roles and an optional `semantics.host` and `semantics.orientation`. `NavigationPolicy`'s `orientation` is optional, so policies a host built keep working. Select and Menu stop the propagation of keys while open, which a handler above them only saw as keys they ignored.

- **Indicators are additive.** `SlotNode.indicator`, `indicatorSelectors`, `INDICATOR_PROPERTIES`, `radius.control-inner` and `CONTROL_TRACK_INSET` are new. `emitCSS` takes the definitions as an optional fourth argument: without them, a design whose indicator names components it isn't given throws, and a design without one is unchanged. `validateDesign` takes an optional `design` lookup, and without it the item designs aren't checked. The manifest version stays 3.
- **A project's token overrides** that change `radius.control` get a warning until they also set `radius.control-inner`.

## Consequences

- The shell's top bar, bottom panel, narrow tier and stage bars use Engine components.
- The segmented control behaves as each engine's native radios do, differences included.
- A segmented control's selection and a tab list's underline slide to the new item, and any later container of selectable items gets the same motion, timing and accessibility behavior by declaring an indicator. The selected look still has one source, the item's design, on every platform.
- A parent styles its items' fill and stroke for the first time, limited to the indicated part.
- Tabs stay out of specs, and Toolbar is in them.
- A segmented control in a toolbar, a vertical toolbar, and manual activation wait for a consumer.
