# 0030: Runtime state lifecycle and action outcomes

## Status

Accepted. It completes the state model of [ADR 0024](0024-component-state-and-events.md), [ADR 0027](0027-overlays.md) and [ADR 0028](0028-runtime-state-and-actions.md), and follows the [review of 0.3.0](../reviews/0.3.0.md).

- **Reviewed at Checkpoint A.** The review kept the recommended options: a reset returns to the value at appearance, and a disabled selection is submitted.
- **Implemented for 0.4.0.** Everything below, including the outcome observer and the stricter payload fit. The patch candidates were meant for a 0.3.1, which was never published; [the audit before 0.4.0](../reviews/pre-0.4.0.md) folded it into 0.4.0.
- **Payload fit.** An event field that may be left out doesn't fit an action field that is required, as well as the kind and nullability checks.

## Context

ADR 0028 gave the spec runtime held state with four transitions: initialized, preserved, disposed and replaced. The review of 0.3.0 found that this lifecycle has gaps.

Some transitions are wrong:

- A rejected spec disposes everything.
- An explicit `null` turns into the contract's initial value, in the runtime and in `useControllableState`.

Some transitions are undefined:

- Reset.
- A change of session.
- What a form receives for a selection whose option is gone.

The same holds for what happens after a dispatch:

- The renderer discards the result, so a failed action is silent.
- The renderer forwards fields from the browser's event object.
- `validateSpec` accepts a binding whose required field the event may leave out.

Two defects in component state interact:

- A request the host refuses makes the next identical request go unreported.
- Two overlays a host holds open can't both be shown. One of them then reports `aria-expanded` for a list that's hidden. Fixing the first defect alone could make the two overlays reopen each other every frame.

This ADR defines the lifecycle completely for the state model the runtime has today. It names the models it doesn't have yet, so later work can't blur them.

## Decision

### Absent, null, empty and supplied

| Term         | Meaning                                                                                                    | Example                                                            |
| ------------ | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| **Absent**   | No value was given. The next source applies.                                                               | `state` without `value`, or `defaultValue` left out or `undefined` |
| **Null**     | The empty value of a text state. It is supplied, and it is a value.                                        | `state: { value: null }`, `value={null}`, `defaultValue={null}`    |
| **Empty**    | A kind's empty value: `null` for text, `false` for boolean, `[]` for list. `""` is an ordinary text value. | A cleared Select                                                   |
| **Supplied** | Any value other than `undefined`, empty values included                                                    | `"m"`, `null`, `false`                                             |

- A fallback applies only when the value is absent. Code tests for `undefined`, or for whether the key is present in a spec. It never uses `??`, which would treat `null` as absent.
- In `useControllableState`:
  - `defaultValue={null}` starts empty.
  - `value={null}` on the first render is controlled and empty, and its initial value is `null`.
- In a spec, `state: { value: null }` starts empty. A node that doesn't give `value` starts at the contract's `initial`.

### The lifecycle of held state

A spec is **accepted** when it validates, and **rejected** when it doesn't. Only accepted specs change held state.

| Transition     | When                                                                                           | Held state                                                                                                                                                                                                                                              |
| -------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Initialize** | An identity first appears in an accepted spec                                                  | The node's supplied `state`, or else the contract's `initial`                                                                                                                                                                                           |
| **Preserve**   | An accepted spec keeps the identity and its component                                          | Unchanged                                                                                                                                                                                                                                               |
| **Replace**    | An accepted spec gives a state a different value from the one the last accepted spec gave      | The new value                                                                                                                                                                                                                                           |
| **Reject**     | A spec fails validation                                                                        | Unchanged, for every node. The renderer shows nothing or its fallback. The last accepted spec stays the baseline for the next comparison.                                                                                                               |
| **Reset**      | The node's form is reset                                                                       | The component requests its initial value: the one it was rendered with when its identity appeared ([ADR 0024](0024-component-state-and-events.md)). The runtime commits it and dispatches any bound action as `human`, because a person reset the form. |
| **Dispose**    | The identity leaves an accepted spec, a different component takes it, or the renderer unmounts | Discarded                                                                                                                                                                                                                                               |

- **Descendants.** These are unchanged. A descendant keeps its state when an ancestor's component changes ([ADR 0028](0028-runtime-state-and-actions.md)). Explicit identity boundaries are part of [ADR 0035](0035-reactive-runtime.md).
- **Sessions.** The runtime has no session of its own. Held state lives as long as the mounted renderer, whatever registry or callbacks the host passes. A host that changes user, workspace or security context remounts the renderer with a new React `key`, and that disposes everything. A new action registry alone isn't a session change, because hosts may rebuild one on every render.
- **Rejected specs and authorization.** Keeping state across a rejected spec is about continuity. It grants nothing: every dispatch is still authorized and validated when it happens.
- **The playground** is a workbench. It keeps showing the last accepted interface and puts the error beside it, for both parse and validation errors. That is the playground's own policy. `SpecRenderer` renders nothing or its fallback.

### Component state the runtime relies on

- **A refused request.** The component compares each new request with the host's current value, not with the last request it made. So when a person repeats a request the host refused, it's reported again. The component still never retries on its own ([ADR 0024](0024-component-state-and-events.md)).
- **When the platform rules out a state.** ADR 0024 lets a prop rule out a state: the component behaves and looks as if the state were at rest, and requests the rest value once. That rule extends to two conditions the platform causes:
  - **A disabled ancestor**, such as a disabled fieldset. This rules out `open` and person-made changes, just as the `disabled` prop does, and the design's disabled appearance applies.
  - **An overlay the platform closed to show another one in its place.** The overlay is treated as closed. Its trigger reports `aria-expanded="false"`, it requests `open: false` once, and it isn't reshown until the host changes `open` or a person opens it.

  A person's own dismissal is not one of these conditions. A host that keeps a Select open after Escape or light dismissal still reshows it, as in [ADR 0027](0027-overlays.md).
- **Shipping these together.** The refused-request fix and the displaced-overlay rule ship together. The second is what stops two held-open overlays from looping once refused requests are reported.

### State models

| Model             | Who owns the value                       | What the runtime does                                                                                                               | Status                                                  |
| ----------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| **Local**         | The runtime, per node                    | Commits a person's change, then dispatches the bound action. It doesn't wait for the action and doesn't undo the change on failure. | What the runtime is today                               |
| **Authoritative** | The host                                 | Renders the host's value, and turns events into requests the host answers                                                           | Named, not built ([ADR 0035](0035-reactive-runtime.md)) |
| **Optimistic**    | The host, with a provisional local value | Shows the change at once, then confirms or rolls it back when the outcome arrives                                                   | Named, not built ([ADR 0035](0035-reactive-runtime.md)) |

The runtime's local commit is not optimistic: nothing reconciles it with an outcome. Docs and APIs don't call it optimistic.

### A selection in a form

A single selection is in one of four conditions. None of them is ever rewritten.

| Selection                           | Trigger shows   | Form value     | `required` |
| ----------------------------------- | --------------- | -------------- | ---------- |
| **Valid:** names an enabled item    | The item's text | The key        | Satisfied  |
| **Disabled:** names a disabled item | The item's text | The key        | Satisfied  |
| **Unresolved:** names no item       | The placeholder | Nothing (`""`) | Fails      |
| **Empty:** `null`                   | The placeholder | Nothing (`""`) | Fails      |

- **An unresolved selection** keeps its key. It resolves again when the item comes back, and is submitted again from then on. In development it reports an error, as it already does in 0.3.0. What a person sees and what the form submits always agree.
- **A disabled selection** is submitted. HTML's `<select>` leaves a disabled selected option out of the form. The Engine doesn't, because dropping a value the host set would quietly change the application's data ([ADR 0025](0025-collections-and-selection.md)). The changelog and [COMPONENT-MODEL.md](../COMPONENT-MODEL.md) say so.
- **The rule for later components.** A future multiple selection submits only its resolved keys and fails `required` when none resolve.

### Action outcomes

`SpecRenderer` takes an optional `onActionOutcome`. It is called once for each dispatch the renderer makes, when that dispatch settles.

```ts
interface ActionOutcome {
  /** Increases with each dispatch this renderer makes, so a host can order outcomes that settle out of order. */
  dispatch: number;
  action: string; // "order.setSize"
  event: string; // "valueChange"
  node: { id: string; component: string; key?: string };
  result: DispatchResult;
}
```

- **Correlation.**
  - `node.id` is the node's identity, as an opaque string. It stays equal while the identity holds, and it is never used for element ids.
  - `dispatch` orders the outcomes.
- **Delivery.**
  - The observer is the one current when the dispatch settles.
  - An outcome is delivered even when the node has gone or been replaced, or the renderer has unmounted, because the action ran in the host either way. Whether the node still exists is for the host to judge from `node.id`.
- **No payload values.**
  - An outcome carries no payload.
  - Issues name fields and constraints, never values.
  - A `failed` result passes on the host's own thrown `error`.
- **Effects.** None. An outcome doesn't change held state, retry or roll back. There is no pending state and no asynchronous lifecycle.
- **Without an observer.** In development, a failed outcome with no observer reports a development error, so failures are never silent.
- **Agent dispatches.** An agent's direct dispatch already returns its result to the host code that made it, so it needs no observer.

### Payloads from events

- **Extraction.**
  - The runtime builds an action's payload only from the fields the event declares in its contract that the action also declares.
  - An argument the component passes that isn't the event's declared payload contributes nothing. That covers a browser event, a React event, or extra fields.
  - An event without a payload sends `{}` to an action that has one, and nothing to an action that has none.
- **Fit.**
  - A binding fits when every payload the event can report is one the action accepts, apart from value bounds.
  - The new part is that a required action field needs a field the event always reports. An optional event field no longer satisfies it.
  - The existing checks stay: kinds match, a nullable field needs a nullable target, and an event's enum values must all be among the action's.
- **Bounds.**
  - Number `min`, `max` and `integer`, and text `maxLength`, are checked at dispatch only.
  - An out-of-bounds value returns `invalid_payload`, which the outcome observer now makes visible.
  - [COMPONENT-MODEL.md](../COMPONENT-MODEL.md) documents this as a dispatch-time check.
- **Every dispatch** is still validated, whatever its source.

## Alternatives considered

- **Reset to the value the latest spec gave.** This matches the author's latest intent. It would also make a controlled component's initial value something other than its first render, which contradicts ADR 0024 for every host. Explicit reset semantics belong to ADR 0035.
- **Keep the last accepted spec rendered, in production.** This is the playground's choice. In production, a host whose agent sends a broken spec should see that it failed. Rendering the stale interface would hide the failure, and it would keep live bindings the agent tried to replace.
- **Show an unresolved key in the trigger.** This would show people a raw key, such as `sku_1932`, instead of text.
- **Roll back the local commit on failure.** That is the optimistic model without its reconciliation. It would also undo a person's choice for a failure they can't see.
- **A dispatch callback per binding in the spec.** Specs don't carry code. The host observes outcomes, and the spec stays data.

## Compatibility

| Change                                                           | Effect on existing code                                                                                                          | Release                                                     |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Rejected specs preserve state                                    | Fixes a defect. A host that relied on a broken spec clearing state remounts the renderer instead.                                | Patch candidate                                             |
| `null` handling                                                  | Fixes a defect. A spec or `defaultValue` of `null` now starts empty. Select is unaffected, because its fallback is `null`.       | Patch candidate                                             |
| Unresolved selection submits nothing and fails `required`        | Fixes a defect. A form that submitted a stale key now gets nothing, and validation catches it.                                   | Patch candidate                                             |
| Platform event fields never reach payloads                       | Fixes a defect                                                                                                                   | Patch candidate                                             |
| Refused requests reported again, with the displaced-overlay rule | Fixes a defect and settles undefined behavior. A host may now receive a repeated `openChange` or `valueChange` it didn't before. | Patch candidate, reviewed at Checkpoint B                   |
| A disabled fieldset rules out `open` and changes                 | Fixes a defect against ADR 0026                                                                                                  | Patch candidate                                             |
| `onActionOutcome` and `ActionOutcome`                            | New API. The API surface gains names.                                                                                            | Minor                                                       |
| Optional event field no longer fits a required action field      | A spec that validated may now be rejected. Under [ADR 0009](0009-version-policy.md) this means a `SPEC_VERSION` change.          | Minor, bundled with ADR 0031 into one `SPEC_VERSION` change |

Contracts, design definitions, the manifest and the agent index are unchanged.

## Consequences

- Every held-state transition has a rule and a test, including rejection, reset and session.
- `null` means the same thing in contracts, specs, React props and the runtime.
- What a Select shows and what its form submits can no longer disagree.
- A host hears every outcome of a person's interaction, and nothing in an outcome reveals payload values.
- Authoritative and optimistic state are named but not built. When ADR 0035 builds them, `dispatch` ordering and `node.id` correlation are already in place.
