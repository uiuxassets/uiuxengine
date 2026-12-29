# 0028: Runtime state and action payloads

## Status

Accepted, with [ADR 0023](0023-interaction-architecture.md). The spec renderer holds state by node identity, and every dispatch is validated against its action's payload schema.

## Context

The spec runtime renders a validated spec and turns events into actions. It was built for Buttons: events carry nothing, so `SpecRenderer` dispatches with no payload, and an action's `payload` is `unknown`, so whatever an agent sends reaches the handler unchecked. Spec nodes have no identity and the runtime holds no state, so replacing a spec, which is how an agent updates an interface, would reset every Select in it. `maxNodes` (100) counts every option, so one Select with a long list uses up the budget. The agent index and `describeRuntime` list event names only, so an agent can't tell what an event says or what an action expects.

## Decision

### Vocabulary

- An **event** is what a component reports: `valueChange` with `{ value }`. It is declared in the contract ([ADR 0024](0024-component-state-and-events.md)).
- An **action** is something the host can do: `order.setSize`. It is declared in the host's action registry, with a payload schema.
- **State** is what the runtime holds for each spec node between renders and spec replacements.
- **Authorization** is who may dispatch an action: `allowAgent`. It is a separate check from payload validation, and a valid payload grants nothing.

### Node identity

- A spec node may have a `key`: a non-empty string, unique among its siblings in the same slot or at the top level. Without one, its identity is its position.
- A node's identity is its parent's identity, its slot and its key or position. Duplicate keys among siblings are an issue at the second node's path.
- Keys are compared as strings in a `Map`, so `__proto__` and `constructor` are ordinary keys. An element id or CSS selector is never derived from a key or a value: React generates ids with `useId`.

### State the runtime holds

- A node may set the initial value of its component's controllable state: `{ component: "select", state: { value: "m" } }`. Owner-set state is rejected, so a spec can't mark an option selected or active.
- The runtime holds each node's controllable state and renders the component controlled with it. When the component requests a change, the runtime commits it and then dispatches any bound action, so a spec's Select works without a host round trip.
- **Initialized** when an identity first appears, from the node's `state`, or else the contract's `initial`.
- **Preserved** across spec replacement while the identity and the component stay the same. A node that moves position without a key is a different node.
- **Disposed** when its identity leaves the spec, or a different component takes its place.
- **Replaced by a new spec** only when the new spec gives a state a different value from the one the previous spec gave. An agent that resends the same spec keeps what the person chose; an agent that changes `state.value` means to set it. A spec that stops giving a value doesn't reset it.
- Held state is the runtime's own. It isn't sent anywhere and no API exposes it yet. Reading it is part of spec-level state and data bindings, which come later and build on these keys.
- [ADR 0030](0030-runtime-state-lifecycle.md) defines the whole lifecycle: rejected specs, resets, `null` and absent values, and what a form receives.

### Action payloads

- An action may declare a `payload` in the prop vocabulary, as an event does:

```ts
createActionRegistry({
  "order.setSize": {
    description: "Sets the shirt size on the current order.",
    payload: { value: prop.text({ nullable: true }) },
    allowAgent: true,
    handler: ({ payload }) => setSize(payload.value),
  },
});
```

- An action without a `payload` takes none.
- **In a spec**, binding an event to an action requires the event's payload to fit the action's: every field the action requires is in the event's payload with the same kind, and the event can't leave it out or give `null` where the action doesn't take it. An agent's spec may bind only actions marked `allowAgent` ([ADR 0031](0031-action-provenance-and-binding.md)). A binding to an action without a payload is allowed and dispatches nothing extra, as Button's `press` does. The runtime sends an action only the event's fields that the action declares. `validateSpec` reports a binding that doesn't fit at the binding's path, and `SpecRegistry` gains `actionPayload` to look up an action's payload.
- **At dispatch**, every payload is validated against the action's schema, whatever its source: a person's interaction through a spec, an agent or the host's own code. A payload that doesn't fit returns `{ ok: false, code: "invalid_payload", issues }` and the handler doesn't run. Unknown fields are rejected, so an agent can't smuggle data through.
- **Authorization** is checked before the payload, and returns `not_allowed` as today. A refused dispatch tells an agent that isn't allowed nothing about the schema, and `describeRuntime` lists for an agent only the actions it may use. A valid payload from an agent that isn't allowed is still refused.
- The handler receives the validated payload, typed from the schema.

### Size limits

`maxNodes` keeps counting every node, options included, because each costs the same to validate and render. Its default goes from 100 to 500, so a spec with a few Selects of ordinary length fits. Longer lists belong in the host's data, which data bindings will reach later.

### Discovery

- `describeRuntime` lists, for each component, its events with their payload schemas and its controllable state with its schema, and for each action its author may use, its payload schema.
- The agent index lists each component's events with their payloads and its controllable state.
- The MCP server returns the same through its existing tools. It stays read-only.

### Room for what comes next

Keys and held state are what incremental spec updates and data bindings need: a patch can address a node by identity, and a binding can read held state. Neither is built in this milestone.

## Compatibility

- **Specs.** `key` and `state` on a node are new, so `SPEC_VERSION` goes from 1 to 2 under [ADR 0009](0009-version-policy.md): a 0.2.0 validator rejects them. Every version 1 spec is a valid version 2 spec.
- **Actions.** `ActionDefinition` gains `payload`, and `DispatchResult` gains `invalid_payload`. This is a breaking change: an action without a `payload` used to receive whatever was dispatched, and now refuses a payload. A host that dispatches payloads adds a schema to the action. The changelog says so.
- **`RuntimeDescription`.** A component's `events` changes from a list of names to a list of objects with a name, a description and a payload schema. This breaks a host that reads names from it; `events.map((event) => event.name)` gives the old list.
- **Agent index.** Events and state are new fields. An older reader that ignores them reads the rest correctly, so `AGENT_INDEX_VERSION` stays 1.
- **Limits.** Raising `maxNodes` accepts specs that 0.2.0 rejected, and rejects none it accepted.

## Consequences

- An agent can update an interface by sending a whole new spec without undoing what the person has chosen.
- Every payload that reaches a handler has been checked against a schema the host wrote, and authorization stays a decision the host makes per action.
- Agents can discover what each event reports and what each action expects, and write bindings that fit before they send them.
- The runtime now holds state, so it has a lifecycle to test: initialization, preservation, replacement and disposal by identity.
