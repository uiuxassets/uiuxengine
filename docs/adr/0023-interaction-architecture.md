# 0023: Interaction architecture

## Status

Accepted. Select and Option in 0.3.0 are its reference implementation, across React, CSS, Figma, specs and agents, and the browser tests pass in Chromium, Firefox and WebKit. ADRs [0024](0024-component-state-and-events.md) to [0029](0029-figma-variant-budget.md) decide the parts.

## Context

Button and the Empty State proved the model for components whose behavior the platform supplies: a native `<button>` takes focus, activates and submits on its own. Every component after them on the roadmap (Select, Menu, Combobox, Listbox, Tabs, Tree, Data Grid) has behavior the platform doesn't give: a current value, an active item, an open popup, a keyboard contract. A review of 0.2.0 found what the model lacks for them:

- **Events carry nothing.** `EventDef` is a description. React handlers are `() => void`, `SpecRenderer` dispatches without a payload, and `ActionDefinition` takes `payload: unknown` with no schema, so an agent's payload is never checked.
- **There is no component state.** Nothing is controlled or uncontrolled, and a design's prop dimension must follow a boolean prop, so `selected`, `active` or `open` would be props any consumer or spec could set against the component that owns them.
- **Items have no identity.** Slot items render with index keys, spec nodes by position, and nothing checks that items are unique.
- **Semantics stop at the root.** One role, six boolean ARIA states and a label. No part has a role, and no attribute relates two elements (`aria-controls`, `aria-activedescendant`).
- **Renderers can't reach parts.** `renderParts` emits each part as a bare `<span data-uiux-part>`: no element choice, attributes, handlers or refs.
- **Layout is flow only.** No layer is anchored to another part, nothing scrolls, and `visibleWhen` unmounts what it hides.
- **Data and design-time values aren't told apart.** A text part shows a text prop, so a trigger can't show the selected item's text, and the Figma planner reports every prop without a visual part as unsupported.
- **The runtime is stateless**, spec nodes have no identity, and `maxNodes` counts every item.
- **Agents don't see events.** The agent index has none, and `describeRuntime` lists their names only.
- **Figma variants don't scale.** Every state dimension is a VARIANT property: Button has 120 variants against a warning at 64.
- **No browser policy is written down**, and browser tests run in Chromium only.

## Decision

### Three kinds of state, each with one owner

- **Application state**, such as the selected value and the options, belongs to the host. The Engine receives it as props and reports requested changes as events. It never rewrites it on its own.
- **Behavioral state**, such as whether a popup is open, which item is active and the typeahead buffer, belongs to the component. A host may control the parts it needs to, such as `open`.
- **Visual state** is the design's `states`. It follows the other two and is never a source of truth. Forcing it in a preview changes looks only: it fires no event, opens nothing and moves no focus ([ADR 0011](0011-state-model.md)).

### Three layers of behavior

| Layer                       | Where                      | What                                                                               |
| --------------------------- | -------------------------- | ---------------------------------------------------------------------------------- |
| Model                       | `@uiuxengine/core`, data   | Contract state, event payloads, item descriptors, part semantics, overlays         |
| Framework-independent logic | `core/src/behavior/`, pure | Collections, selection, navigation, typeahead, keyboard contracts as tables        |
| Bindings                    | `react/src/behavior/`      | Controllable state, active descendant, the overlay, form participation, DOM events |

The logic takes data and returns data. It has no DOM, timers or framework, so it is tested in Node and a second renderer reuses it. The bindings connect it to React and the browser. Native capabilities, such as the top layer, light dismissal, focus-visible heuristics, button activation and constraint validation, are used wherever they do the job. The Engine writes behavior only where the platform has none.

### No new packages, internal hooks

Logic is exported from core where specs, Figma or agents need it. The React bindings stay internal to `@uiuxengine/react` until an independently distributed component or block needs them, so their API can change with what Menu or Combobox teaches. [ADR 0032](0032-menu.md) changed this from "until a second shipped component uses them", because Select and Menu now share them. Separate `runtime`, `figma` and `agent` packages stay Planned ([ARCHITECTURE.md](../ARCHITECTURE.md)).

### The second consumer rule, where behavior is shared

Logic shared between components is proven by two of them. Collection, selection, navigation and typeahead are used by Select and by a test-only multi-select listbox built on the `fixture.list` and `fixture.list-item` fixtures, with its own keyboard contract. The overlay binding has no second consumer in this milestone. It is proven by Select and by an overlay fixture at the model level, and Menu becomes its second consumer. Nothing is put into a fixture only to have a second consumer.

### The model states intent; projections choose implementations

A definition says what a component means: this frame is an overlay anchored below that part, this state is controllable, this part is a listbox that the trigger controls. It names no platform feature. CSS, React, Figma and specs each project it with what their platform has, and a projection can change its implementation without changing a definition. Popover and CSS anchor positioning are how the web projection implements overlays today ([ADR 0027](0027-overlays.md)).

### Own listbox behavior on platform overlays

Select is a `<button>` trigger and a listbox in the top layer, with the Engine's own listbox behavior. It isn't built on `<select>` with `appearance: base-select`. That ships in Chrome 135 and Safari 27 but is still behind a flag in Firefox in November 2026, so under the policy below it isn't usable yet. It would also give Menu, Combobox, Tree and Data Grid nothing to reuse, while an own listbox gives them the collection, navigation and typeahead. The Popover API and CSS anchor positioning are Baseline in all three engines, anchor positioning since January 2026, so the overlay itself is the platform's.

### Browser support policy

- The Engine supports the browsers in which a feature it uses is **Baseline newly available** on the release date: the current versions of Chrome, Edge, Firefox and Safari, on desktop and mobile. Each release's changelog names the newest feature it relies on.
- **No polyfills or fallback code paths** for browsers outside the policy. They degrade through CSS only: a declaration a browser doesn't understand is ignored, and the CSS is arranged so that what remains is usable. A gap in a supported browser is fixed as a defect, not with a fallback.
- Browser tests run in Chromium, Firefox and WebKit.

The cross-browser spike for this milestone checked Chromium 159 and WebKit 27.2 with Playwright 1.65. Its results are in ADRs [0026](0026-semantics-forms-focus-keyboard.md) and [0027](0027-overlays.md). Firefox 159 could not start in the environment the spike ran in. The browser test suite has since run in Firefox in CI and passed before 0.3.0 was released, which is what these ADRs were accepted on.

## Compatibility

- Nothing in this ADR changes a published API or format by itself. Its parts list their own effects.
- The browser policy is new. 0.2.0 relies on no recent browser feature, so Button and the Empty State work where they did. Select is the first component that needs the policy: in older browsers its list opens centred in the viewport.

## Consequences

- A new interactive component starts from the model and the shared logic, and adds only what is specific to it.
- A second renderer, such as a native or server-driven one, reuses the logic and the keyboard tables and writes only bindings.
- Hosts keep their data, authorization and business rules. The Engine reports requests and never decides them.
- Supporting only current browsers keeps the Engine small. Users of older browsers, notably iOS before 26, get a usable degraded interface but not the designed one.
