# 0024: Component state and typed events

## Status

Accepted, with [ADR 0023](0023-interaction-architecture.md). Select's value and open state are controlled or uncontrolled, and its events carry typed payloads in React, specs and the agent index.

## Context

A contract has props, slots and events. Props are what a consumer sets, and nothing else exists: a Select's value, whether it is open and which option is active have no place in the model. If they were props, a consumer or an agent's spec could mark an option active against the Select that owns it, and a design couldn't tell "the host set this" from "the component is in this state". Events carry no data, so a Select couldn't say which value was chosen, and no tool could check a payload.

## Decision

### Contract state

A contract gains `state`: named values that change while the component is used.

```ts
state: {
  value: state.text({ event: "valueChange", description: "The selected option's value." }),
  open: state.boolean({ event: "openChange", initial: false }),
},
```

- Kinds are `boolean`, `text` and `list`. A text state's empty value is `null`, so `""` stays a value like any other. A boolean's empty value is `false`. A list holds strings, such as the keys a multi-select listbox has selected, and its empty value is `[]`.
- An event's payload is a map of fields. A field is a prop definition or `prop.list()`, which exists only in payloads. Fields are required unless they set `required: false`. A text field may set `nullable: true`, which is allowed only in payloads, so a text state can report that it was cleared.
- A state with an `event` is **controllable**: the host may control it, and the component reports requested changes through the event. A state without one is **owner-set**: only the Engine component that contains this one sets it, and neither a consumer nor a spec can.
- `initial` is the value an uncontrolled component starts with when the host gives none. It defaults to the empty value.
- `validateContract` checks that a controllable state's event exists and that its payload has a field of the state's name and kind (a nullable text field for a text state), that names don't collide with props, slots or events, and that `initial` fits the kind.
- `InferState<C>` types the state. `InferProps` is unchanged.

### Four kinds of state, defined

| Kind         | Who holds the current value                    | In React                            | In a spec                                                     |
| ------------ | ---------------------------------------------- | ----------------------------------- | ------------------------------------------------------------- |
| Controlled   | The host, which passes it on every render      | `value`, including `null` for empty | Not available ([ADR 0028](0028-runtime-state-and-actions.md)) |
| Uncontrolled | The component, starting from an initial value  | `defaultValue`, or nothing          | `state: { value }` is initial                                 |
| Owner-set    | The containing Engine component                | No prop                             | Not available                                                 |
| Derived      | Nobody: computed from other state every render | No prop                             | Not available                                                 |

- A component is controlled for a state when the host passes the value on its first render, `null` included. `undefined` means uncontrolled. The mode is fixed at mount; switching reports a development error and keeps the first mode.
- An option's `selected` is owner-set on the Option, and the Select derives it from its own value and the option's key ([ADR 0025](0025-collections-and-selection.md)). The text a Select's trigger shows is derived the same way. Derived values are never stored, so they can't disagree with their source.

### Initial and current values, reset and empty

- The **current** value is what the component shows now. The **initial** value is `defaultValue` for an uncontrolled component, the value of the first render for a controlled one, and otherwise the contract's `initial`.
- **Reset**, such as a form reset, requests the initial value. An uncontrolled component commits it; a controlled one asks the host. Either way the event fires when the value changes, so a host that follows an uncontrolled component's events stays in step.
- **Empty** is a value, not an absence. A controlled Select with `value={null}` shows its placeholder and stays controlled.

### Requested and committed changes

- Every event is a **request**. An uncontrolled component commits the change, then emits the event. A controlled component only emits it; the change is committed when the host passes the new value back. If the host doesn't, the component keeps showing the current value and doesn't retry.
- A component emits an event only for a change it requests: from a person's input, an agent's dispatch or a reset. It never echoes a change the host made, and never emits during render or mount.
- An event fires only when the value changes, and at most once per interaction. Choosing the option that is already selected closes the list and emits `openChange` only.
- **Order.** Within one interaction, events for application state come before events for behavioral state: choosing an option emits `valueChange`, then `openChange`.
- **Impossible combinations.** A prop can rule out a state, for example `disabled` rules out `open`. While it does, the component behaves and looks as if the state were at its rest value. If the state was on when the prop changed, the component requests the rest value with its event, so a controlling host can follow. This one case is a request the host's change caused, and it is the only one.

### Typed events

- An event may declare a `payload`, with fields in the prop vocabulary: `event({ payload: { value: prop.text({ nullable: true }) } })`. `nullable` is allowed only in payloads.
- `payloadSchema(event)` gives its JSON Schema, for specs, actions and agents.
- In React, a handler for an event with a payload receives the payload object: `onValueChange({ value })`. New fields can be added to a payload later without breaking handlers. An event without a payload may pass the platform event, as `onPress` does.

### Visual state that follows component state

- A design state dimension may follow a boolean state: `{ kind: "state", state: "open" }`. Renderers set `data-<name>` while it is on, and the CSS selects that attribute.
- Prop dimensions may now suppress state dimensions as well as pointer and focus, which is how a design says that disabled and open can't occur together. The combination then has no preview case and no Figma variant.
- `semantics.states` may map a boolean state, as it maps a boolean prop: `{ selected: "aria-selected" }`.
- **Forcing.** Previews force a state dimension with the same `data-<name>` attribute. It changes looks only: no event fires, no popup opens and no focus moves. A preview of an open Select shows the list in place, inside the page, not in the top layer.

## Compatibility

- **Contracts.** `state` and `payload` are new and optional, so Button's contract and every installed block are unchanged. A text prop's `nullable` is rejected outside payloads.
- **Public API.** `state`, `InferState` and `payloadSchema` are added to core. `EventDef` gains `payload`. `SpecProps` types handlers for payload events as `(payload) => void`; a component registered with `() => void` still type-checks.
- **Manifest.** A design dimension of kind `state` is something a 0.2.0 Figma plugin would misread, so `MANIFEST_VERSION` goes from 1 to 2 under [ADR 0009](0009-version-policy.md). The plugin rejects manifests it doesn't know, and the changelog says to update it.
- **Specs.** Unchanged by this ADR. [ADR 0028](0028-runtime-state-and-actions.md) adds initial state to specs.

## Consequences

- A component's behavior has a contract: tests, specs and agents can rely on what is controllable, what events say and in which order.
- Hosts follow one convention for every controllable state: `value`, `defaultValue` and `onValueChange`, with an object payload.
- Owner-set state keeps items honest: an Option can't claim to be selected, so assistive technology hears what the Select decided.
- The state model is serializable, so the runtime can hold it and an agent can read it later without another vocabulary.
