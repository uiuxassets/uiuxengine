# Component model

A component has four concerns. The first two are serializable data and are shared by every platform.

| Concern                                                       | File                                | Shared   | Status      |
| ------------------------------------------------------------- | ----------------------------------- | -------- | ----------- |
| Contract: props, state, slots, events, semantics, constraints | `select.contract.ts`                | yes      | Implemented |
| Design: parts, layout, token bindings, variants, states       | `select.design.ts`                  | yes      | Implemented |
| Platform CSS: cursors, transitions, motion, forced colors     | `select.platform.css`               | web only | Implemented |
| Renderer: platform implementation                             | `select.tsx` in `@uiuxengine/react` | no       | Implemented |

Behavior that components share, such as collections, selection, keyboard navigation and typeahead, is pure logic in core with React bindings ([Behavior](#behavior)). The Button relies on native `<button>` behavior.

## Contract

```ts
export const buttonContract = defineContract({
  id: "engine.button",
  name: "button",
  version: "0.1.0",
  props: {
    variant: prop.enum(["primary", "secondary", "ghost", "danger"], { default: "secondary" }),
    size: prop.enum(["sm", "md", "lg"], { default: "md" }),
    label: prop.text(),
    accessibleLabel: prop.text(),
    disabled: prop.boolean({ default: false }),
    loading: prop.boolean({ default: false }),
  },
  slots: { leadingIcon: slot.icon(), trailingIcon: slot.icon() },
  events: { press: event() },
  semantics: { role: "button", nativeElement: "button", states: { loading: "aria-busy" } },
  constraints: [
    requireOneOf(["label", "accessibleLabel"]),
    requireOneOf(["label", "leadingIcon", "trailingIcon"]),
  ],
});
```

- The vocabulary is deliberately small: `enum`, `boolean`, `text`, `number` props, `boolean` and `text` state, `icon` and `content` slots, events with payloads, item descriptors, and `requireOneOf` and `keyOf` constraints. Everything in it maps to TypeScript, JSON Schema and Figma component properties. See [ADR 0003](adr/0003-own-contract-vocabulary.md).
- `InferProps<typeof contract>` produces the TypeScript props. There is no second definition.
- `validateProps` returns structured issues and never throws on untrusted input.
- `toJSONSchema` produces a JSON Schema (draft 2020-12) for agents and tools.
- Icon slots take an `IconRef`: `{ "type": "icon", "id": "play", "style"?: "line", "weight"?: "regular" }`.
- Content slots take other components: `slot.content({ accepts: ["fixture.list-item"], multiple: true, required: true })`. A single slot takes at most one item and a required slot at least one. In React an item is a React node or data, `{ component, props }`. In a spec it is a nested spec node. See [ADR 0010](adr/0010-composition.md).
- `semantics.label` names a text prop that becomes `aria-label`, for components such as a listbox that have no visible label.
- `semantics.states` maps boolean props and state to ARIA states, such as `{ selected: "aria-selected" }`. `validateContract` checks each attribute against the role, and `ariaAttributes(contract, props)` gives renderers the role and the attributes. See [ADR 0011](adr/0011-state-model.md).

### State, events and collections

Select shows the rest of the vocabulary:

```ts
export const selectContract = defineContract({
  id: "engine.select",
  props: {
    accessibleLabel: prop.text(),
    placeholder: prop.text(),
    name: prop.text(),
    required: prop.boolean(),
    disabled: prop.boolean(),
    invalid: prop.boolean(),
  },
  slots: { options: slot.content({ accepts: ["engine.option"], multiple: true, required: true }) },
  state: {
    value: state.text({ event: "valueChange" }),
    open: state.boolean({ event: "openChange" }),
  },
  events: {
    valueChange: event({ payload: { value: prop.text({ nullable: true }) } }),
    openChange: event({ payload: { open: prop.boolean() } }),
  },
  constraints: [keyOf("value", "options")],
  semantics: {
    role: "generic",
    parts: {
      trigger: {
        role: "combobox",
        nativeElement: "button",
        label: "accessibleLabel",
        controls: "list",
        activeDescendant: "list",
        states: { open: "aria-expanded", invalid: "aria-invalid" },
      },
      list: { role: "listbox", label: "accessibleLabel" },
    },
  },
});
```

- **State** is what the component holds, separate from props ([ADR 0024](adr/0024-component-state-and-events.md)). A state with an `event` is controllable: in React, `value`, `defaultValue` and `onValueChange`. Passing `value` makes it controlled, and a change is a request that commits only when the host passes the new value back. `null` is the empty value, which is different from not controlled. A state without an event is owner-set: Option's `selected` and `active` are written by its Select, and neither a consumer nor a spec can set them. `InferState` types it and `validateState` checks it.
- **Events** carry a payload in the prop vocabulary, and `InferPayload` types the handler. Events have a fixed order: `valueChange` before `openChange` when a choice closes the list.
- **Items.** An item contract names its key, text and disabled props: Option has `item: { key: "value", text: "label", disabled: "disabled" }`. `createCollection` builds ordered, keyed data from slot items without a DOM, and duplicate keys are an issue. `keyOf("value", "options")` requires a state value to be the key of one of a slot's items. Keys are compared in a `Map`, so `__proto__` is an ordinary key, and no id or selector is built from one ([ADR 0025](adr/0025-collections-and-selection.md)).
- **Part semantics** give parts their own role, element, label and ARIA states, and relationships to other parts by part id: `controls` becomes `aria-controls` and `activeDescendant` becomes `aria-activedescendant`, both resolved to the ids the renderer generates. `partAriaAttributes` gives renderers a part's attributes ([ADR 0026](adr/0026-semantics-forms-focus-keyboard.md)).
- **Labelling.** A Select is named by `accessibleLabel`, or by the host's `<label for>` or `aria-labelledby`, and a spec can only use `accessibleLabel`. The list is named from the same source and never by the trigger, which would give it the chosen value as its name. `validateContract` rejects a part labelled by a combobox or listbox part.

## Identity and definition sets

- A definition's `id` is canonical: `namespace.name`, such as `engine.button` or `acme.notice`. The namespace says who publishes it. Specs, the manifest, Figma plugin data and the lockfile all use the full id.
- Engine definitions also have an alias, their name without `engine.`, so `button` in a spec means `engine.button`. Other namespaces have no aliases.
- The CSS class is one-to-one with the id: `ue-button` for `engine.button`, and `ue-acme_notice` for `acme.notice`, since ids can't contain `_`. Two definitions with the same name in different namespaces never share a class.
- A `DefinitionSet` is one publisher's definitions: `{ namespace, components, collections?, records? }`. The Engine's components are the `engine` set, each block is a set of one, and a project or another package adds its own. `buildManifest({ sets })` merges them, and rejects a component outside its set's namespace, a duplicate id or class, a collection two sets define, and a component that contains one no set defines. `SpecRenderer` and `describeRuntime` take the host's React components for its sets. See [ADR 0015](adr/0015-canonical-identity.md).

## Design definition

```ts
export const buttonDesign = defineDesign({
  component: "engine.button",
  axes: ["variant", "size"],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover", "pressed"] },
    focus: { kind: "focus" },
    disabled: { kind: "prop", prop: "disabled", suppresses: ["pointer", "focus"] },
    loading: { kind: "prop", prop: "loading", suppresses: ["pointer"] },
  },
  root: { id: "root", kind: "frame", layout: { ... }, children: [ /* spinner, leading-icon, label, trailing-icon */ ] },
  rules: [
    { id: "primary", when: { props: { variant: "primary" } }, set: { root: { style: { fill: token("color.action.primary.bg") } } } },
    { id: "primary-hover", when: { props: { variant: "primary" }, states: { pointer: "hover" } }, set: { ... } },
    { id: "focus", when: { states: { focus: true } }, set: { root: { style: { ring: { color: token("color.focus.ring"), width: token("stroke.focus"), offset: token("stroke.focus-offset") } } } } },
  ],
});
```

- **Parts** have stable ids (`root`, `spinner`, `leading-icon`, `label`, `trailing-icon`). Ids appear in the DOM as `data-part` and in Figma as plugin data, so tools can rely on them.
- **Layout** uses a vocabulary that maps to both flexbox and Figma auto layout: direction, align, justify, gap, padding, sizing (`hug`, `fill`, `{ fixed }`), and min and max sizes. Frames nest. `align` and `justify` default to `start` on every platform, and a child that fills stretches across its parent's direction.
- **Styles** bind to semantic tokens: fill, stroke, radius, foreground, a shadow token and a focus ring for frames; a typography token, or font family, size, line height and weight, for text; size for icons. Text and icons inherit the nearest foreground, and validation rejects a text or icon with no color of its own and no foreground around it, because no platform has a default the others share. Typography and shadow tokens are composites in the `styles` collection ([ADR 0013](adr/0013-composite-tokens.md)).
- **States** are independent dimensions: pointer (`rest`, `hover`, `pressed`), focus, boolean props such as `disabled`, and boolean component state such as Select's `open` (`{ kind: "state", state: "open" }`). Pointer and focus can follow a part instead of the root: Select's are on its trigger. A prop dimension can suppress the others, which then stay at rest, so a disabled button shows no hover and can't show focus, and a disabled select can't be open. States are what a component looks like. What assistive technology is told is `semantics.states` in the contract, and behavior stays in the renderer. Forcing a state in a preview changes looks only: it fires no event, opens no popover and moves no focus. See [ADR 0011](adr/0011-state-model.md) and [ADR 0024](adr/0024-component-state-and-events.md).
- **Rules** are ordered conditional overrides, like a cascade. A rule applies when its prop values, state values (`states: { pointer: "hover", focus: true }`) and absent props match. Matching rules apply in list order and later rules win, on every platform. `resolveDesign` is the reference that the CSS and the Figma planner follow.
- **Visibility** (`visibleWhen`) depends on prop presence or boolean props, for example the spinner shows only while loading.
- **Overlays.** A frame's `overlay` states intent: the part it's anchored to, the state that opens it, the side, alignment and offset, whether it matches its anchor's width and which way it flips. It names no platform feature. Select's list is `{ anchor: "trigger", open: "open", side: "block-end", align: "start", offset: 4, matchAnchorWidth: true, flip: "block" }`. An overlay stays mounted while closed, so it keeps its ids and relationships. See [ADR 0027](adr/0027-overlays.md).
- **Scrolling.** A frame's `scroll: { block: 240 }` gives it a maximum height past which its content scrolls.
- **Derived text.** A text part can show the text of the selected item instead of a prop: `content: { selectedText: { state: "value", slot: "options", empty: "placeholder" } }` shows the label of the option whose key is the value, or the placeholder prop when there is none.
- **Composition.** An `instance` node renders another component as an owned part, with literal props or bindings to the parent's props (`{ prop: "actionLabel", placeholder: "Open" }`). A `slot` node renders a content slot's items, with a layout for the items, their sizing (`items`) and sample items for previews and design tools (`placeholder`). A parent sets only the sizing of what it contains. A component can't contain itself, and the manifest lists components after the components they contain.

## CSS generation

`emitCSS(design)` produces plain CSS from the design definition:

- the root class is `ue-{name}` and parts are selected with `[data-part="…"]`;
- axis props become attributes (`data-variant="primary"`), boolean state props become `data-disabled` and `data-loading`, component state becomes `data-open` or `data-selected` from `stateAttributes`, and props used in `absent` conditions get `data-has-{prop}` when present;
- `hover` is `:hover` and `pressed` is `:active`, and focus is `:focus-visible`. Each is off while a prop that suppresses it is set. Previews force them with `data-pointer="hover"` and `data-focus`, which change looks only;
- a ring is an `outline` with `outline-offset`, so it coexists with strokes and shadows. Typography expands to the variables of its fields, and a shadow and a stroke compose into one `box-shadow`, so a rule that changes one keeps the other;
- all rule conditions are wrapped in `:where()`, so every rule has the same specificity and the cascade follows rule order;
- strokes are emitted as inset box shadows, which matches Figma's inside strokes without changing the layout;
- part selectors use child combinators from the root (`.ue-card > [data-part="footer"]`), so they stop at a contained component's root or a slot frame. A contained component keeps its own class and CSS, and the parent sets only its sizing;
- an overlay is the web's: the renderer makes the part a `popover`, which the browser puts in the top layer and dismisses, and the CSS places it with anchor positioning (`position-area`, `anchor-size()` for the width and `position-try-fallbacks` for flipping). The placement is inside `@supports`, so a browser without anchor positioning shows the list centred. A part rendered without `popover`, as a forced preview is, sits in place and shows while the state is on;
- a scrolling frame gets `max-block-size`, `overflow-y: auto` and `overscroll-behavior: contain`.

`dataAttributes(design, props)` gives renderers the exact attributes the CSS expects, and `isPartVisible(design, part, props)` evaluates visibility, so a renderer never re-implements design logic.

## Renderers

A renderer maps contract props onto native platform elements, spreads `dataAttributes`, renders the parts that are visible, and resolves icons. `renderParts` renders owned instances and slot items through a `component` callback, with props that core resolves; slot items that are already React nodes render as they are. `useComponent` applies `ariaAttributes`, so the role and ARIA states come from the contract. The React Button uses a native `<button>`, `aria-label` for `accessibleLabel`, `aria-busy` from `semantics.states` and `aria-disabled` while loading (so it stays focusable), and fires `onPress` for the `press` event.

`renderParts` takes optional part bindings, `{ trigger: { element, props } }`, which give a part its element, attributes, handlers and ref. Slot items are keyed by their item key when the item contract has one, and by position otherwise. The React Select binds its trigger to a native `<button>` and its list to a `popover`. Focus stays on the trigger while `aria-activedescendant` moves through the options, so closing restores nothing. A visually hidden input stacked over the trigger carries the value, so a Select submits with its `name`, blocks an empty required submission and moves focus to the trigger, and returns to `defaultValue` on a form reset.

## Behavior

Behavior is pure logic in core, and React binds it to the DOM ([ADR 0023](adr/0023-interaction-architecture.md), [ADR 0025](adr/0025-collections-and-selection.md)):

- **Collections**: `createCollection` and `itemText`, from slot items and an item descriptor.
- **Selection**: `selectItem`, `toggleItem` and `clearSelection`, as reducers over keys. When items change, the selection doesn't: a removed key names no item and a disabled item may stay selected.
- **Navigation**: `moveActive`, `firstEnabled`, `lastEnabled` and `repairActive`, which keeps an active item wherever it moves and, when it's removed or disabled, hands over to the next enabled item after its old position, or else the previous one.
- **Typeahead**: `typeahead`, with a buffer that resets after `TYPEAHEAD_TIMEOUT`.
- **Keyboard**: `selectKeyAction` for Select (the select-only combobox) and `listboxKeyAction` for a multi-select listbox. Each maps a key and the current state to what should happen, from a table in [ADR 0026](adr/0026-semantics-forms-focus-keyboard.md). Tab closes a Select without choosing.

The React bindings for controllable state, collections, the active descendant and overlays stay internal until a second shipped component uses them. A test-only multi-select listbox, built on the list fixtures, is the second consumer of the shared logic now.

## Blocks and ownership

A block, such as the Empty State in `registry/blocks/empty-state/`, is a component distributed as source: a contract, a design and a React file that a project copies and then owns. It uses the same model as a component and composes Engine components through instances and content slots. See [ADR 0016](adr/0016-blocks.md).

| What                            | Source of truth          | How it changes                               |
| ------------------------------- | ------------------------ | -------------------------------------------- |
| Generated CSS, manifest entry   | The definition           | Edit the definition, then regenerate         |
| Figma component                 | The definition           | Edit the definition, regenerate, then sync   |
| React structure                 | The definition           | Rendered by `useComponent` and `renderParts` |
| React behavior, wiring and copy | The installed React file | The project edits it freely                  |

React edits that leave the definition's structure stay in code. Nothing reads React source back into a definition or into Figma, so React and Figma agree on what the definition describes and nothing more. A structural change, such as a new part, belongs in the definition.

Once installed with `engine add`, the project's copy is the definition: `engine generate` builds the project's manifest and CSS from the installed files, `engine figma` syncs them, and the MCP server describes them to agents. `engine upgrade` brings in a new revision without overwriting the project's edits ([DISTRIBUTION.md](DISTRIBUTION.md#engine-cli)).

## Figma mapping

| Engine                                    | Figma                                                              |
| ----------------------------------------- | ------------------------------------------------------------------ |
| Token collections and modes               | Variable collections and modes, with aliases and web code syntax   |
| Axis props (`variant`, `size`)            | VARIANT properties                                                 |
| State dimensions                          | One VARIANT property each; suppressed combinations have no variant |
| A focus dimension that only shows rings   | A `focus` BOOLEAN property that shows the ring layers              |
| Text props bound to a text part (`label`) | TEXT property                                                      |
| Selected text                             | TEXT property named after the part, with its placeholder           |
| Icon slots                                | INSTANCE_SWAP property plus a BOOLEAN visibility property          |
| Owned parts (`instance` nodes)            | Exposed nested instance of the child's matching variant            |
| Single content slots                      | INSTANCE_SWAP property, preferring the accepted component sets     |
| Multiple content slots                    | A frame of sample instances, one per placeholder item              |
| Boolean props that show a part            | BOOLEAN property of the same name, with the contract default       |
| Layout, including min and max sizes       | Auto layout                                                        |
| A root that fills its container           | Fixed at its max size, or else its min size; instances can fill    |
| Token bindings                            | Variable bindings                                                  |
| Typography and shadow tokens              | Text and effect styles, with every field bound to its variable     |
| Focus ring                                | A layer with an outside stroke, the ring offset outside its frame  |
| Overlays                                  | An absolute layer against its anchor, in the variants where open   |
| Scrolling frames                          | A maximum height that clips and scrolls vertically                 |
| Component sets                            | A background bound to `color.bg.canvas`                            |
| Part ids, component ids                   | Shared plugin data                                                 |

What the plugin can't express, such as rules on absent props (icon-only buttons), is listed in the sync report instead of being approximated silently.

## Differences between projections

The model is the same everywhere. Each projection shows what its platform can:

| Model                         | React                                  | Figma                                                        |
| ----------------------------- | -------------------------------------- | ------------------------------------------------------------ |
| Content slot items            | Any accepted content, given at runtime | A fixed sample: the placeholder items                        |
| Content of a placeholder item | Rendered                               | Not applied; the nested instance shows its own samples       |
| A prop bound to an owned part | Flows from the parent at runtime       | The placeholder value, edited on the exposed nested instance |
| `semantics.label`             | `aria-label`                           | Not modeled; listed in the sync report                       |
| Focus ring offset and radius  | `outline-offset`, following the radius | Numbers resolved at sync: a position can't bind a variable   |
| Overlay                       | Top layer, placed by the browser       | A layer against its anchor, on its side; it doesn't flip     |
| Selected text                 | The chosen option's label              | A sample text, edited on the instance                        |
| Behavior and keyboard         | The contract's tables                  | Not modeled: variants show how each state looks              |
