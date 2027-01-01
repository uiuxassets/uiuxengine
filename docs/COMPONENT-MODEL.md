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
  id: "uiux.button",
  name: "button",
  version: "0.2.0",
  props: {
    variant: prop.enum(["primary", "secondary", "ghost", "danger"], {
      default: "secondary",
    }),
    size: prop.enum(["sm", "md", "lg"], { default: "md" }),
    label: prop.text(),
    accessibleLabel: prop.text(),
    disabled: prop.boolean({ default: false }),
    loading: prop.boolean({ default: false }),
  },
  slots: { icon: slot.icon(), iconEnd: slot.icon() },
  events: { press: event() },
  semantics: {
    role: "button",
    nativeElement: "button",
    states: { loading: "aria-busy" },
  },
  constraints: [
    requireOneOf(["label", "accessibleLabel"]),
    requireOneOf(["label", "icon"]),
    requires("iconEnd", "label"),
  ],
});
```

- The vocabulary is deliberately small: `enum`, `boolean`, `text`, `number` and `destination` props, `boolean`, `text`, `list` and `number` state, `icon` and `content` slots, events with payloads, item descriptors, and `requireOneOf`, `requires` and `keyOf` constraints. Everything in it maps to TypeScript, JSON Schema and Figma component properties. See [ADR 0003](adr/0003-own-contract-vocabulary.md).
- `InferProps<typeof contract>` produces the TypeScript props. There is no second definition.
- `validateProps` returns structured issues and never throws on untrusted input.
- `toJSONSchema` produces a JSON Schema (draft 2020-12) for agents and tools.
- A `destination` prop is where a link goes: a URL in React, and in a spec the name of a destination the host registers, never a URL ([ADR 0050](adr/0050-link.md)). It has no default, and a payload can't carry one.
- Icon slots take an `IconRef`: `{ "type": "icon", "id": "play", "variant"?: "line", "weight"?: "regular" }`.
- **Icon slots have two names.** `icon` is the primary icon, standalone or preceding the primary content. `iconEnd` is an icon following the primary content, whether or not there is a primary icon. Primary content is what the component mainly shows: a Button's label, an Input's value or placeholder, an Empty State's title. An accessible name, `accessibleLabel` or a Field's label, is never primary content. There is no `iconSize`, `iconColor`, `iconWeight` or `iconOnly` prop: size, color and weight come from the component and its tokens, and a missing label already means icon-only.
- **`requires(prop, required)`** says that one prop or slot needs another. A Button's `iconEnd` needs a `label`, because it follows one and an icon-only Button has room for one icon. `validateProps` and `validateSpec` report it, `toJSONSchema` says it with `dependentRequired`, `validateDesign` checks owned instances against it, and React logs it in development and renders what it was given.
- Content slots take other components: `slot.content({ accepts: ["fixture.list-item"], multiple: true, required: true })`. A single slot takes at most one item and a required slot at least one. In React an item is a React node or data, `{ component, props }`. In a spec it is a nested spec node. See [ADR 0010](adr/0010-composition.md).
- A content slot that takes `"any"` holds every component but the items of a collection, such as Option: `slot.content({ accepts: "any", multiple: true })`. Stack's items and the content of Dialog, Disclosure and Tab Panel are such slots ([ADR 0062](adr/0062-layout-container.md)).
- `modal` names the state that shows a modal surface and the prop that lets a person leave it, and `activation: true` marks an event that is a person choosing to do something, as Button's `press` is. An agent's spec opens a modal only from such an event ([ADR 0063](adr/0063-shared-state.md#dialogs-in-specs)).
- `specs: false` keeps a component out of specs, as Splitter's contract does. `validateSpec` rejects it, and `inSpecs(contract)` is what `SpecRenderer`, `describeRuntime`, the agent index and the MCP server filter by. Leave it out otherwise ([ADR 0036](adr/0036-spec-eligibility.md)).
- `semantics.label` names a text prop that becomes `aria-label`, for components such as a listbox that have no visible label.
- `semantics.states` maps boolean props and state to ARIA states, such as `{ selected: "aria-selected" }`. `validateContract` checks each attribute against the role, and `ariaAttributes(contract, props)` gives renderers the role and the attributes. See [ADR 0011](adr/0011-state-model.md).

### State, events and collections

Select shows the rest of the vocabulary:

```ts
export const selectContract = defineContract({
  id: "uiux.select",
  props: {
    accessibleLabel: prop.text(),
    placeholder: prop.text(),
    name: prop.text(),
    required: prop.boolean(),
    disabled: prop.boolean(),
    invalid: prop.boolean(),
  },
  slots: {
    options: slot.content({
      accepts: ["uiux.option"],
      multiple: true,
      required: true,
    }),
  },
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
        states: {
          open: "aria-expanded",
          invalid: "aria-invalid",
          required: "aria-required",
        },
      },
      list: { role: "listbox", label: "accessibleLabel" },
    },
  },
});
```

- **State** is what the component holds, separate from props ([ADR 0024](adr/0024-component-state-and-events.md)). Its kind is `boolean`, `text`, `list` or `number`, whose empty values are `false`, `null`, `[]` and `0`. A number state holds any finite number and has no bounds of its own: a component that needs them takes them as props, as the Splitter does ([ADR 0049](adr/0049-splitter.md)). A state with an `event` is controllable: in React, `value`, `defaultValue` and `onValueChange`. Passing `value` makes it controlled, and a change is a request that commits only when the host passes the new value back. A request the host refuses can be made again. `null` is the empty value, which is different from not controlled: `value={null}`, `defaultValue={null}` and a spec's `state: { value: null }` all start empty, and only an absent value falls back to the contract's `initial` ([ADR 0030](adr/0030-runtime-state-lifecycle.md)). A state without an event is owner-set: Option's `selected` and `active` are written by its Select, and neither a consumer nor a spec can set them. `InferState` types it and `validateState` checks it.
- **Events** carry a payload in the prop vocabulary, and `InferPayload` types the handler. Events have a fixed order: `valueChange` before `openChange` when a choice closes the list.
- **Items.** An item contract names its key, text and disabled props: Option has `item: { key: "value", text: "label", disabled: "disabled" }`. `createCollection` builds ordered, keyed data from slot items without a DOM, and duplicate keys are an issue. `keyOf("value", "options")` requires a state value to be the key of one of a slot's items. Keys are compared in a `Map`, so `__proto__` is an ordinary key, and no id or selector is built from one ([ADR 0025](adr/0025-collections-and-selection.md)).
- **Part semantics** give parts their own role, element, label and ARIA states, and relationships to other parts by part id. `controls` becomes `aria-controls`, resolved to the id the renderer generates for that part. `activeDescendant` names the part that holds the collection, and becomes `aria-activedescendant` with the id of that collection's active item, which the renderer gives; it is absent while no item is active. A combobox or button part that controls a `menu`, `listbox`, `tree`, `grid` or `dialog` part also gets `aria-haspopup` with that role. `partAriaAttributes` gives renderers a part's attributes ([ADR 0026](adr/0026-semantics-forms-focus-keyboard.md)).
- **Native inputs.** `nativeType` gives a native input its type, such as `checkbox`. A typed input takes its role from the type and states nothing the browser already says: Checkbox's `checked` is the input's own checked state, never `aria-checked`. A part that `covers` a design frame isn't drawn. The renderer puts it inside that frame, after the frame's children, and makes it cover the frame and draw nothing, so it takes the presses and the focus while the design draws what's under it. Its focus styles the frame it covers, and Figma has no layer for it ([ADR 0047](adr/0047-checkbox.md)). A Segment's radio, `nativeType: "radio"`, covers the Segment's root, whose CSS is then the radio alone ([ADR 0048](adr/0048-composite-navigation.md)).
- **Semantics on an owned instance.** A part can be an `instance` node, such as Menu's trigger, which is an `uiux.button`. Its entry repeats the instance's own role and element, and adds only relationships and states: `trigger: { role: "button", nativeElement: "button", controls: "list", states: { open: "aria-expanded" } }`. Validation rejects an entry that changes the instance's role or element, or that labels it, because the instance names itself ([ADR 0032](adr/0032-menu.md)).
- **Labelling.** A Select or an Input is named by `accessibleLabel`, by a Field, or by the host's `<label for>` or `aria-labelledby`. A spec names one with `accessibleLabel` or a Field. A Checkbox is also named by its own `label`, in a spec too, unless a Field names it; then its label describes it. Its part says so with `visibleLabel`. A Select's list is named from the same source and never by the trigger, which would give it the chosen value as its name. `validateContract` rejects a part labelled by a combobox or listbox part.
- **Slot semantics.** A component names the element another component is labelled by with `semantics.labelable`: Input's is its `input` part, and Select's is its `trigger`. An owner relates itself to the item of one of its content slots with `semantics.slots`: Field's `control: { labelledBy: "label", describedBy: ["description", "error"], states: { invalid: "aria-invalid" } }`. The slot must take one item, and every contract it accepts must declare `labelable`. `slotAriaAttributes` gives the item's attributes. A label part rendered as `<label>` names a native labelable element with `for`, so a click on it focuses the control; any other label is `aria-labelledby`, and so is the owner's label for an item whose root is already a `<label>`, such as Checkbox, so the input has one label element ([ADR 0047](adr/0047-checkbox.md)). A part that isn't shown describes nothing. In a spec, an item an owner labels needs no label prop of its own ([ADR 0033](adr/0033-input-and-field.md)).
- **Root relations.** A root can be named and described by its own parts: Dialog's `labelledBy: "title", describedBy: ["description"]`. `labelledBy` must be a semantic part, and each `describedBy` part must be in the design. `rootRelationAttributes` gives the root's `aria-labelledby` and `aria-describedby`, and leaves out a part that isn't shown ([ADR 0034](adr/0034-dialog.md)).
- **Host relations.** An element can relate to an element its host owns, which isn't one of its parts, by an id the host passes: `semantics.host` lists `controls` and `labelledBy`. A Tab controls its TabPanel, and the TabPanel is named by its Tab, though each is its own component. `ariaAttributes`, `partAriaAttributes` and `rootRelationAttributes` take the ids in `host`, and leave out a relationship whose id isn't given ([ADR 0048](adr/0048-composite-navigation.md)).
- **Orientation.** `semantics.orientation` names an enum prop of `horizontal` and `vertical` that becomes `aria-orientation`, on a role that supports it. A component whose orientation is its role's default, as a tab list's and a toolbar's horizontal is, doesn't declare it.
- **Ranges.** `semantics.range` names a value, a minimum, a maximum and an optional text, on a `scrollbar`, `separator`, `slider` or `spinbutton`: Splitter's `{ value: "value", min: "min", max: "max", text: "valueText" }`. The value may be a number state. They become `aria-valuenow`, clamped to the bounds, `aria-valuemin`, `aria-valuemax`, which is never below the minimum, and `aria-valuetext` when the text isn't blank ([ADR 0049](adr/0049-splitter.md)).

## Identity and definition sets

- A definition's `id` is canonical: `namespace.name`, such as `uiux.button` or `acme.notice`. The namespace says who publishes it. Specs, the manifest, Figma plugin data and the lockfile all use the full id.
- A contract's `name` is its id's name in camelCase, `tabList` for `uiux.tab-list`. Its folder and CSS file keep the id's form: `tab-list/`, and `@uiuxengine/components/tab-list.css`. `validateContract` checks the name.
- Official definitions also have an alias, their name without `uiux.`, so `button` in a spec means `uiux.button`. Other namespaces have no aliases.
- The CSS class is the id with its dot replaced by a hyphen: `uiux-button` for `uiux.button`, and `acme-notice` for `acme.notice` ([ADR 0057](adr/0057-uiux-namespace.md)). Namespaces are one word, so a class splits back into exactly one id, and two definitions with the same name in different namespaces never share a class.
- An Engine name can't start with the word `icon` or `chart`, whose `uiux-` classes belong to UI/UX Icons and UI/UX Charts. Props, slots and states can't be named `part`, `indicator`, `theme`, `colorMode`, `density` or `has…`, because the Engine sets those attributes, and no two sources in a component may emit the same `data-uiux-*` attribute.
- A `DefinitionSet` is one publisher's definitions: `{ namespace, components, collections?, records? }`. The Engine's components are one set, each block is a set of one, and a project or another package adds its own. `buildManifest({ sets })` merges them, and rejects a component outside its set's namespace, a duplicate id or class, a collection two sets define, and a component that contains one no set defines. `SpecRenderer` and `describeRuntime` take the host's React components for its sets. See [ADR 0015](adr/0015-canonical-identity.md).

## Design definition

```ts
export const buttonDesign = defineDesign({
  component: "uiux.button",
  axes: ["variant", "size"],
  states: {
    pointer: { kind: "pointer", values: ["rest", "hover", "pressed"] },
    focus: { kind: "focus" },
    disabled: { kind: "prop", prop: "disabled", suppresses: ["pointer", "focus"] },
    loading: { kind: "prop", prop: "loading", suppresses: ["pointer"] },
  },
  root: { id: "root", kind: "frame", layout: { ... }, children: [ /* spinner, icon, label, icon-end */ ] },
  rules: [
    { id: "primary", when: { props: { variant: "primary" } }, set: { root: { style: { fill: token("color.action.primary.bg") } } } },
    { id: "primary-hover", when: { props: { variant: "primary" }, states: { pointer: "hover" } }, set: { ... } },
    { id: "focus", when: { states: { focus: true } }, set: { root: { style: { ring: { color: token("color.focus.ring"), width: token("stroke.focus"), offset: token("stroke.focus-offset") } } } } },
  ],
});
```

- **Parts** have stable ids (`root`, `spinner`, `icon`, `label`, `icon-end`). Ids appear in the DOM as `data-uiux-part` and in Figma as plugin data, so tools can rely on them.
- **Layout** uses a vocabulary that maps to both flexbox and Figma auto layout: direction, align, justify, gap, padding, sizing (`hug`, `fill`, `{ fixed }`), and min and max sizes. Padding has `x` and `y`, and `start` and `end` for one side, which override `x` there. A rule that sets `x` resets both sides, as CSS `padding-inline` does. Frames nest. `align` and `justify` default to `start` on every platform, and a child that fills stretches across its parent's direction. A rule that sizes a filling child another way undoes the fill, so its parent's `align` places it again.
- **Styles** bind to semantic tokens: fill, stroke, radius, foreground, a shadow token and a focus ring for frames; a typography token, or font family, size, line height and weight, and a `decoration` of `underline` or `none`, for text; size for icons. Text and icons inherit the nearest foreground, and validation rejects a text or icon with no color of its own and no foreground around it, because no platform has a default the others share. Typography and shadow tokens are composites in the `styles` collection ([ADR 0013](adr/0013-composite-tokens.md)).
- **States** are independent dimensions: pointer (`rest`, `hover`, `pressed`), focus, boolean props such as `disabled`, and boolean component state such as Select's `open` (`{ kind: "state", state: "open" }`). Pointer and focus can follow a part instead of the root: Select's are on its trigger. A prop dimension can suppress the others, which then stay at rest, so a disabled button shows no hover and can't show focus, and a disabled select can't be open. States are what a component looks like. What assistive technology is told is `semantics.states` in the contract, and behavior stays in the renderer. Forcing a state in a preview changes looks only: it fires no event, opens no popover and moves no focus. See [ADR 0011](adr/0011-state-model.md) and [ADR 0024](adr/0024-component-state-and-events.md).
- **Rules** are ordered conditional overrides, like a cascade. A rule applies when its prop values, state values (`states: { pointer: "hover", focus: true }`), present props and absent props match. Button's `icon-md` rule matches `{ props: { size: "md" }, present: ["icon"] }` and insets that side by `control.padding-icon.md` ([ADR 0041](adr/0041-icon-side-padding.md)). Matching rules apply in list order and later rules win, on every platform. `resolveDesign` is the reference that the CSS and the Figma planner follow.
- **Visibility** (`visibleWhen`) depends on prop presence or boolean props, for example the spinner shows only while loading.
- **Overlays.** A frame's `overlay` states intent: the part it's anchored to, the state that opens it, the side, alignment and offset, whether it matches its anchor's width and which way it flips. A side is above, below, before or after the anchor, and a rule may change it. It names no platform feature. Select's list is `{ anchor: "trigger", open: "open", side: "block-end", align: "start", offset: 4, matchAnchorWidth: true, flip: "block" }`. An overlay stays mounted while closed, so it keeps its ids and relationships. See [ADR 0027](adr/0027-overlays.md).
- **Scrolling.** A frame's `scroll: { block: 240 }` gives it a maximum height past which its content scrolls. `{ block: "fill" }` scrolls in the height its container gives it, and `{ inline: true }` scrolls a row sideways, as a list of document tabs does ([ADR 0067](adr/0067-document-tabs.md)).
- **Derived text.** A text part can show the text of the selected item instead of a prop: `content: { selectedText: { state: "value", slot: "options", empty: "placeholder" } }` shows the label of the option whose key is the value, or the placeholder prop when there is none.
- **Composition.** An `instance` node renders another component as an owned part, with literal props, such as Dialog's close button's `icon: icon("x")`, or bindings to the parent's props (`{ prop: "actionLabel", placeholder: "Open" }`). An instance's icon slot can be bound only to one of the parent's icon slots, as Menu passes its `icon` to its Button's `icon`. A `slot` node renders a content slot's items, with a layout for the items, their sizing (`items`) and sample items for previews and design tools (`placeholder`). A parent sets only the sizing of what it contains. A component can't contain itself, and the manifest lists components after the components they contain.
- **Props the owner sets.** A slot's `itemProps: { size: "size" }` gives every item the value of the owner's own enum or boolean prop, as a segmented control gives its segments its size and a nav tells its items to show icons only. The item's contract marks the prop `setBy: "owner"`, which keeps it out of its schema and out of specs ([ADR 0066](adr/0066-control-sizes-and-defaults.md)).
- **Indicators.** A slot's `indicator: { state, part }` makes the look an item's `part` has while `state` is on slide between items, as a segmented control's checked segment does. The look stays in the item's design. `duration`, a duration token, is how long a move takes, `duration.movement` by default. The slot takes several items, a design has at most one indicator, and every accepted item has `state` as a boolean state its owner sets, with a state dimension following it, no variant axes but those its owner sets, and `part` as a frame ([ADR 0048](adr/0048-composite-navigation.md#sliding-indicators)).

## CSS generation

`emitCSS(design)` produces plain CSS from the design definition:

- the root class is `{namespace}-{name}`, and parts are selected with `[data-uiux-part="…"]`;
- axis props become attributes (`data-uiux-variant="primary"`), boolean state props become `data-uiux-disabled` and `data-uiux-loading`, component state becomes `data-uiux-open` or `data-uiux-selected` from `stateAttributes`, and props used in `present` or `absent` conditions get `data-uiux-has-{prop}` when present;
- `hover` is `:hover` and `pressed` is `:active`, and focus is `:focus-visible`. Each is off while a prop that suppresses it is set. Previews force them with `data-uiux-pointer="hover"` and `data-uiux-focus`, which change looks only;
- a ring is an `outline` with `outline-offset`, so it coexists with strokes and shadows. Typography expands to the variables of its fields, and a shadow and a stroke compose into one `box-shadow`, so a rule that changes one keeps the other;
- all rule conditions are wrapped in `:where()`, so every rule has the same specificity and the cascade follows rule order;
- a child that fills its frame grows along the frame's direction and stretches across it. When a rule turns the frame, the rule also sizes the filling children, and a slot's filling items, for the new direction;
- strokes are emitted as inset box shadows, which matches Figma's inside strokes without changing the layout;
- part selectors use child combinators from the root (`.uiux-card > [data-uiux-part="footer"]`), so they stop at a contained component's root or a slot frame. A contained component keeps its own class and CSS, and the parent sets only its sizing;
- an overlay is the web's: the renderer makes the part a `popover`, which the browser puts in the top layer and dismisses, and the CSS places it with anchor positioning (`position-area`, `anchor-size()` for the width and `position-try-fallbacks` for flipping). The placement is inside `@supports`, so a browser without anchor positioning shows the list centred. A part rendered without `popover`, as a forced preview is, sits in place below its anchor with the same offset, alignment and minimum width, and shows while the state is on;
- a scrolling frame gets `max-block-size`, `overflow-y: auto` and `overscroll-behavior: contain`, or `overflow-x: auto` when it scrolls sideways;
- an indicator is the slot frame's `::before`, under the items, at the private `--_uiux-indicator-x`, `-y`, `-width` and `-height` the renderer sets with `data-uiux-indicator` on the root. It takes the item part's fill, stroke, shadow and radius in each of the item's states, through `:has()`, and while it's drawn the part's own fill and stroke are transparent: the one place a parent styles more than its items' sizing. Its position and size transition only while `data-uiux-indicator` is `moving`, so the first placement and resizes don't animate. All of it is off in forced colors, and the transitions under reduced motion. `emitCSS` reads the items' looks from the definitions it's given as its fourth argument, and `indicatorSelectors` gives a renderer the selectors it measures.

`dataAttributes(design, props)` gives renderers the exact attributes the CSS expects, and `isPartVisible(design, part, props)` evaluates visibility, so a renderer never re-implements design logic.

## Renderers

A renderer maps contract props onto native platform elements, spreads `dataAttributes`, renders the parts that are visible, and resolves icons. `renderParts` renders owned instances and slot items through a `component` callback, with props that core resolves; slot items that are already React nodes render as they are. `useComponent` applies `ariaAttributes`, so the role and ARIA states come from the contract. The React Button uses a native `<button>`, `aria-label` for `accessibleLabel`, `aria-busy` from `semantics.states` and `aria-disabled` while loading (so it stays focusable), and fires `onPress` for the `press` event. `onPress` takes no arguments, because `press` has no payload.

`renderParts` takes optional part bindings, `{ trigger: { element, props } }`, which give a part its element, attributes, handlers and ref. For an owned instance, the binding's props merge into the instance's props and land on its root element, and `element` doesn't apply. Slot items are keyed by their item key when the item contract has one, and by position otherwise. The React Select binds its trigger to a native `<button>` and its list to a `popover`. Focus stays on the trigger while `aria-activedescendant` moves through the options, so closing restores nothing. A visually hidden input stacked over the trigger carries the value, so a Select submits with its `name`, blocks an empty required submission and moves focus to the trigger, and returns to `defaultValue` on a form reset. What the form gets follows what the trigger shows ([ADR 0030](adr/0030-runtime-state-lifecycle.md)):

| Selection             | Form value         | `required` |
| --------------------- | ------------------ | ---------- |
| An enabled option     | The option's value | Satisfied  |
| A disabled option     | The option's value | Satisfied  |
| A value no option has | Nothing            | Fails      |
| None                  | Nothing            | Fails      |

- **Submitting a disabled option.** HTML's `<select>` leaves a disabled selected option out of the form. A Select submits it, because the host set that value.
- **A value no option has.** It is kept, never rewritten. It is submitted again once an option with that value returns.
- **A disabled fieldset** disables a Select natively. It then looks disabled, can't open and can't be changed.
- **Two overlays.** When one overlay closes because another one opened, it reports `openChange` once. It stays closed until the host changes `open` or a person opens it.

The React Menu moves real focus instead ([ADR 0032](adr/0032-menu.md)). Its trigger is a Button with part bindings for the popover, ARIA and keys, and its items are `<button role="menuitem" tabindex="-1">`. Opening focuses an item. Activating one focuses the trigger, emits `itemPress` and then requests `open: false`, so a dialog opened from `itemPress` returns focus to the trigger. Escape focuses the trigger, and an overlay that closes with focus inside it, by light dismissal or because another opened, focuses its trigger too. Menu and MenuItem are in specs: an agent's spec can bind `itemPress` only to an action marked `allowAgent` ([ADR 0031](adr/0031-action-provenance-and-binding.md)).

The React Input renders its `input` part as a native `<input>` ([ADR 0033](adr/0033-input-and-field.md)). Its value is controllable state, and an edit is a request: a host that refuses one keeps showing its own value. While a person composes text with an input method, the Input shows their draft, reports once when the composition ends, and holds a host's write until then. `valueCommit` follows the native `change` event, when a person leaves the field after an edit or presses Enter. A form reset requests the value the Input had when it appeared. Native constraints such as `required` and `type="email"` block a submission, but only the host makes an Input look and announce invalid, with `invalid` or a Field. `className`, `style` and data attributes go on the root, which draws the field, and other attributes on the `<input>`.

The React Field renders its label as a `<label>` and gives its control, such as an Input, a Textarea or a Select, the id, `aria-describedby` and `aria-invalid` through a context internal to the package. The control's own id and relationships come first. Field and its controls are in specs.

The React Textarea is a native `<textarea>` that shares Input's handling of edits, composition, commits and resets ([ADR 0061](adr/0061-content-components.md)). Disclosure is a native `<details>`: a press on its `<summary>` is a request, and what the browser opens by itself is reported. Its design is the open one, and platform CSS turns the chevron of a closed one. CodeBlock is a `<pre>` that takes focus and scrolls, with an owned Button that copies `code`, and it renders highlighted `children` in place of the plain text.

The React SegmentedControl is a group of native radios inside `<label>` elements, which share its `name`, or a generated one it doesn't submit ([ADR 0048](adr/0048-composite-navigation.md)). The browser moves and checks with the arrow keys, keeps one tab stop and handles `required`, submission and disabled fieldsets, each engine as it does for every radio group, so the control handles no keys. A check is a request, and a host that refuses one keeps its own radio checked. A form reset requests the value the control had when it appeared. `className`, `style` and data attributes on a Segment go on its `<label>`, and other attributes on its radio. The checked look slides to the newly checked segment: an internal hook measures the checked segment in the track after every render and on resize, dividing by any scale, and sets the indicator's properties ([ADR 0048](adr/0048-composite-navigation.md#sliding-indicators)). With none checked, or before hydration, each segment draws itself.

Tabs are compound. `Tabs` holds the selected value and the ids that relate tabs to panels, and renders nothing. A `TabList` holds `Tab` buttons with a roving `tabindex` on the selected tab, and the arrow keys, reversed in right-to-left text, Home and End move and select at once, from `tabsKeyAction`. The selected tab's underline slides to the newly selected tab, placed by the same internal hook as the segmented control's. When the selected tab is removed or disabled, the TabList requests the next tab, and moves focus with it if the tab had focus. A `TabPanel` names the value of its tab, and stays mounted and `hidden` while another is selected, so it keeps its state. It's a `tabpanel`, named by its tab and in the tab order with `tabindex="0"`, only while its Tabs root has a TabList: without one it's plain content, shown. A panel whose content starts with a focusable element can pass `tabIndex={-1}`, so it isn't a tab stop of its own. TabList, Tab and TabPanel aren't in specs until a spec can have several roots.

The React Toolbar holds Buttons, Selects, Menus, Fields around a Select and Tooltips around a Button, and keeps one tab stop among them: the item focused last, else the first enabled one. ArrowLeft and ArrowRight, reversed in right-to-left text, Home and End move between items, from `toolbarKeyAction`. An item keeps the keys it handles: a closed Select prevents the keys that open it, which the Toolbar then ignores, and an open Select or Menu stops every key it receives. When the focused item is removed, focus moves to the item now at its place, else the previous one.

The React Splitter is a focusable `separator` between two panes, whose value is the size of the primary pane, `start` or `end` in reading order ([ADR 0049](adr/0049-splitter.md)). The arrow keys of its axis move it by `step`, and Home and End go to `min` and `max`, from `splitterKeyAction`. A primary-button drag captures the pointer and requests the start value plus the distance in CSS pixels, snapped to whole steps from `min`, and requests only changes. `pointerup`, `pointercancel` and lost capture end it, and Escape during a drag requests the value it started from. A value outside the bounds is shown clamped and never rewritten, so a host that keeps a preferred size gets it back when its bounds widen. `aria-controls` names the primary pane. It's only the separator: the host lays out the panes, and gives a way to resize them without dragging (WCAG 2.5.7). Splitter isn't in specs.

The parts of an application are Nav, NavGroup, NavItem, Panel, Bar and Tooltip ([ADR 0068](adr/0068-application-parts.md)). NavItem is a native link, and NavGroup a native `<details>` that shares Disclosure's hook and starts open. Panel's body scrolls, and takes the focus only when it scrolls and nothing in it can. `bodyRef` is that element, to keep or restore where it is. Tooltip gives its label to the control inside it as `accessibleLabel`, or as `aria-describedby` when the control has another name, and shows it in a manual popover, one at a time.

Popover, SearchField, SearchList and SearchItem find and open things ([ADR 0070](adr/0070-popover-and-search.md)). Popover's trigger is a Button, and its surface takes the focus when it opens. `Search` holds the text and connects a field to a list, wherever the two stand. The field is then a combobox that keeps the focus: `searchKeyAction` moves the active result, opens it or clears the text. Enter clicks the result with the modifiers that are held, so a link opens as it does from the pointer. The host decides what matches.

The React Link and LinkButton are native `<a href>` elements, whose `href` is a URL ([ADR 0050](adr/0050-link.md)). The browser follows them, so Tab, Enter, the context menu and opening in a new tab work as for any link, and they have no events. Link is a text link in `color.fg.link`: `inline` underlines it always and hides its icon, for a link in a sentence, and a link on its own is underlined on hover. Its label takes the surrounding font in the browser. LinkButton's design is built from Button's design data, without the spinner or the loading and disabled rules, so each of its variants looks exactly like Button's. In a spec, `href` names a destination: `createDestinationRegistry` holds the host's, each with an `href`, a description and `allowAgent`, and `SpecRenderer` takes them as `destinations`. An agent's spec names only `allowAgent` destinations, and one it may not use is reported as unknown, as a missing one is. `SpecRenderer` resolves the name again at render, and a link whose destination is gone renders without an `href`. A registry refuses a script URL.

The React Dialog is a native `<dialog>` that it opens with `showModal()` and closes with `close()`, from its controllable `open` state ([ADR 0034](adr/0034-dialog.md)). The browser makes the page inert, puts the dialog in the top layer, focuses its first focusable element, which is the close button when it's dismissible, and returns focus to the element that opened it. `initialFocus` names another element to focus, because React's `autoFocus` doesn't reach content that mounted while the dialog was closed. When the element that opened it can't take focus back, the Dialog focuses what `returnFocus` gives, or leaves focus on the page with a development warning. Escape and the close button request `open: false`, which a host can refuse; when the browser closes it anyway, or a `<form method="dialog">` submits, it reports `openChange` once and stays closed until the host changes `open`. `dismissible={false}` sets `closedby="none"`, and a backdrop click never closes it. Platform CSS locks the page's scroll while a Dialog is modal. A forced preview, which `previewCases` gives `data-uiux-open` because Dialog's design holds `previewState: { open: true }`, renders the dialog shown, in place and not modal. Dialog isn't in specs: a spec can't open one, and one shown from the start would take over the page.

## Behavior

Behavior is pure logic in core, exported from `@uiuxengine/core/behavior`, and React binds it to the DOM ([ADR 0023](adr/0023-interaction-architecture.md), [ADR 0025](adr/0025-collections-and-selection.md)):

- **Collections**: `createCollection` and `itemText`, from slot items and an item descriptor.
- **Selection**: `selectItem`, `toggleItem` and `clearSelection`, as reducers over keys. When items change, the selection doesn't: a removed key names no item and a disabled item may stay selected.
- **Navigation**: `moveActive`, whose `first` and `last` moves give the first and last reachable items, and `repairActive`, which keeps an active item wherever it moves and, when it's removed or disabled, hands over to the next enabled item after its old position, or else the previous one. They take a navigation policy, which defaults to `LISTBOX_NAVIGATION`: disabled items are skipped and moves don't wrap. `MENU_NAVIGATION` keeps disabled items reachable and wraps the next and previous moves. A component passes its policy; the contract and the collection don't hold it ([ADR 0032](adr/0032-menu.md)). A policy's `orientation` is `vertical` when left out; a horizontal one takes the reading direction from the caller.
- **Composites**: a `CompositePolicy` combines a navigation policy with a focus policy, whose `tabStop` is the `selected` or the `lastFocused` item, a selection policy, whose `followsFocus` selects the item focus moves to, and an `automatic` or `manual` activation. `TABS_POLICY` and `TOOLBAR_POLICY` are Tabs' and Toolbar's, and `tabStop` gives the key that holds the tab stop ([ADR 0048](adr/0048-composite-navigation.md)).
- **Bounds**: `clampValue`, `snapValue` and `stepValue` keep a number within `min` and `max` and on whole steps from `min`, and `splitterDelta` turns a separator's movement into a change of its value, by orientation, reading direction and primary pane ([ADR 0049](adr/0049-splitter.md)).
- **Typeahead**: `typeahead`, with a buffer that resets after `TYPEAHEAD_TIMEOUT`, and the same policy.
- **Keyboard**: `selectKeyAction` for Select (the select-only combobox), `listboxKeyAction` for a multi-select listbox, `menuTriggerKeyAction` and `menuKeyAction` for Menu, `tabsKeyAction` and `toolbarKeyAction` for Tabs and Toolbar, and `splitterKeyAction` for Splitter. Each maps a key and the current state to what should happen, from a table in [ADR 0026](adr/0026-semantics-forms-focus-keyboard.md), [ADR 0032](adr/0032-menu.md), [ADR 0048](adr/0048-composite-navigation.md) or [ADR 0049](adr/0049-splitter.md). A key with Alt, Control or Meta does nothing in the Tabs, Toolbar and Splitter tables. Tab closes a Select without choosing, and closes a Menu while focus moves on.

The React bindings for controllable state, collections, the active descendant, typeahead and overlays are shared by Select and Menu, Input shares controllable state and the disabled fieldset check, and Dialog shares controllable state. They stay internal until an independently distributed component or block needs them, so their shapes can still change. A test-only multi-select listbox, built on the list fixtures, also uses the shared logic.

## Blocks and ownership

A block, such as the Empty State in `registry/blocks/empty-state/`, is a component distributed as source: a contract, a design and a React file that a project copies and then owns. It uses the same model as a component and composes Engine components through instances and content slots. See [ADR 0016](adr/0016-blocks.md).

| What                            | Source of truth          | How it changes                               |
| ------------------------------- | ------------------------ | -------------------------------------------- |
| Generated CSS, manifest entry   | The definition           | Edit the definition, then regenerate         |
| Figma component                 | The definition           | Edit the definition, regenerate, then sync   |
| React structure                 | The definition           | Rendered by `useComponent` and `renderParts` |
| React behavior, wiring and copy | The installed React file | The project edits it freely                  |

React edits that leave the definition's structure stay in code. Nothing reads React source back into a definition or into Figma, so React and Figma agree on what the definition describes and nothing more. A structural change, such as a new part, belongs in the definition.

Once installed with `uiuxengine add`, the project's copy is the definition: `uiuxengine generate` builds the project's manifest and CSS from the installed files, `uiuxengine figma` bundles them for Figma, and the MCP server describes them to agents. `uiuxengine upgrade` brings in a new revision without overwriting the project's edits ([DISTRIBUTION.md](DISTRIBUTION.md#engine-cli)).

## Figma mapping

The Figma planner, `@uiuxengine/figma`, maps a definition as below, and a plugin applies the plan in a file ([ADR 0052](adr/0052-figma-planner-package.md)).

| Engine                                    | Figma                                                               |
| ----------------------------------------- | ------------------------------------------------------------------- |
| Token collections and modes               | Variable collections and modes, with aliases and web code syntax    |
| Axis props (`variant`, `size`)            | VARIANT properties                                                  |
| State dimensions                          | One VARIANT property each; suppressed combinations have no variant  |
| A focus dimension that only shows rings   | A `focus` BOOLEAN property that shows the ring layers               |
| Text props bound to a text part (`label`) | TEXT property                                                       |
| Selected text                             | TEXT property named after the part, with its placeholder            |
| Icon slots                                | INSTANCE_SWAP property, plus a BOOLEAN visibility property          |
| Owned parts (`instance` nodes)            | Exposed nested instance of the child's matching variant             |
| Content slots                             | SLOT property that allows only the accepted component sets          |
| A slot's `required` and `multiple`        | The slot's minimum of one item and maximum of one item              |
| A slot node and its placeholder items     | A SLOT node in each variant, with the items as its default          |
| An optional part shown when present       | A `show…` BOOLEAN, on for text and for slots with placeholder items |
| Boolean props that show a part            | BOOLEAN property of the same name, with the contract default        |
| Props a rule needs present or absent      | A `has…` VARIANT property instead of the BOOLEAN, `true` for text   |
| Padding per side (`start`, `end`)         | `paddingLeft` and `paddingRight`                                    |
| Layout, including min and max sizes       | Auto layout                                                         |
| A root that fills its container           | Fixed at its max size, or else its min size; instances can fill     |
| Token bindings                            | Variable bindings                                                   |
| Typography and shadow tokens              | Text and effect styles, with every field bound to its variable      |
| Focus ring                                | A layer with an outside stroke, the ring offset outside its frame   |
| Overlays                                  | An absolute layer against its anchor, in the variants where open    |
| Scrolling frames                          | Clips and scrolls, vertically up to its maximum height, or sideways |
| Component sets                            | A background bound to `color.bg.canvas`                             |
| Part ids, component ids                   | Shared plugin data                                                  |

A prop that a rule needs present or absent becomes a variant property, so an icon-only Button is square in Figma as in code, and a side with an icon is inset as in code. Button's are `hasLabel`, which defaults to `true`, and `hasIcon` and `hasIconEnd`, which default to `false`. Combinations a `requireOneOf` or `requires` constraint rules out aren't planned: an icon-only Button has its `icon` and no `iconEnd` ([ADR 0040](adr/0040-absence-in-figma.md), [ADR 0041](adr/0041-icon-side-padding.md)). What the plugin can't express, such as an overlay that flips side when there's no room, is listed in the sync report instead of being approximated silently.

## Differences between projections

The model is the same everywhere. Each projection shows what its platform can:

| Model                                | React                                                               | Figma                                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Content slot items                   | Any accepted content, given at runtime                              | The placeholder items, until a designer adds, removes or reorders items on an instance                   |
| `accepts`, `required`, a single slot | Enforced in specs; React renders any children                       | Flagged on the slot, not refused                                                                         |
| Content of a placeholder item        | Rendered                                                            | Not applied; the nested instance shows its own samples                                                   |
| A prop bound to an owned part        | Flows from the parent at runtime                                    | The placeholder value, edited on the exposed nested instance                                             |
| `semantics.label`                    | `aria-label`                                                        | Not modeled; listed in the sync report                                                                   |
| A number state and `semantics.range` | The value, clamped, and its ARIA values                             | Not modeled; listed in the sync report. A Splitter's variants show its orientations and pointer states   |
| A destination prop                   | The `<a>`'s `href`; in a spec, the URL of the destination it names  | Not modeled; listed in the sync report                                                                   |
| A slot's indicator                   | One layer that slides to the item in the state                      | Not modeled; listed in the sync report. Each item's variants show the look                               |
| Focus ring offset and radius         | `outline-offset`, following the radius                              | Numbers resolved at sync: a position can't bind a variable                                               |
| Overlay                              | Top layer, placed by the browser                                    | A layer against its anchor, on its side; it doesn't flip                                                 |
| Selected text                        | The chosen option's label                                           | A sample text, edited on the instance                                                                    |
| An input's placeholder               | Native placeholder, in `color.fg.muted`                             | The part's text, in the color of a typed value                                                           |
| Slot semantics                       | `for`, `aria-describedby`, and the owner's `invalid` on the control | Not modeled: a Field's invalid variant shows its error, and the control's own invalid variant its stroke |
| Behavior and keyboard                | The contract's tables                                               | Not modeled: variants show how each state looks                                                          |
| A modal dialog                       | Top layer, centered, over a `color.backdrop` backdrop               | The panel alone: a component can't cover the frame it's placed in                                        |
| An owned instance's fixed icon       | The icon the parent gives, such as Dialog's `x`                     | The nested instance's own sample icon                                                                    |
