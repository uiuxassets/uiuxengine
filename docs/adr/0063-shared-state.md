# 0063: State shared between nodes in a spec

## Status

Proposed, for review before any code. It is the first capability of [ADR 0035](0035-reactive-runtime.md), and stays inside its boundaries: no code, expressions or templates. It needs [ADR 0062](0062-layout-container.md).

## Context

The runtime holds state for one node at a time ([ADR 0028](0028-runtime-state-and-actions.md)). Menu, Input and Dialog all stopped at the same place: one node can't reach another. A Button can't open a Dialog, and a Save button can't send what an Input holds. ADR 0035 chose the first step at Checkpoint D: state that a common ancestor holds, one node's event sets and another node's state reads.

## Decision

### A node declares shared state

Any node may have `shared`: names, each with its first value. The value's type is the state's kind.

```json
{ "component": "stack", "shared": { "email": "ada@example.com", "confirming": false } }
```

- **Kinds are the contract's:** a boolean, text (a string or `null`), a list of strings, or a number.
- **Names** are camelCase, such as `confirming`. A spec has at most 100, which a host can lower.
- **Reach.** The node and everything below it can use the name. A node can't declare a name that a node above it has, so a name means one thing wherever it is read.
- **It is interface state,** never the host's data. A host that wants a value gets it from an action.

### Three ways to use it

**A state follows it.** Where a node's `state` takes a value, it also takes `{ "shared": "email" }`. The component shows the shared value, and a person's change goes back to it. Every node that names it changes together. The kinds must match.

**An event sets it.** A binding takes `set`, with a fixed value for each name:

```json
{ "press": { "set": { "confirming": true } } }
```

**An action takes it.** A binding takes `payload`, which fills the action's fields:

```json
{ "press": { "action": "settings.save", "payload": { "email": { "shared": "email" } } } }
```

A binding has `action`, `set` or both, and `payload` only with `action`. When an event does several of these, the order is fixed:

1. The component's own state changes.
2. The payload is read.
3. `set` is applied.
4. The action is dispatched.

So a press that sends a value and clears it sends what was there.

### What it can't do

- **No computing.** Nothing is compared, joined, counted, converted or inverted. A number Input's value stays text.
- **No chains.** Only an event sets shared state, and shared state causes no event. So nothing can loop.
- **No conditions, and no props.** Shared state reaches a component's controllable state and nothing else. Disabling Save until a box is checked needs conditions, which are a capability of their own.
- **No waiting.** `set` doesn't wait for the action, and a failed action undoes nothing. The host hears the failure through `onActionOutcome` ([ADR 0030](0030-runtime-state-lifecycle.md)). "Save, then close if it worked" needs outcomes in specs, which come later.

### Validation

`validateSpec` checks the whole spec, and rejects:

- a name nothing above declares, or that is declared twice on one path;
- a state, a `set` value or a payload field whose kind doesn't match;
- a text that can be `null` in a required field that can't take it. A text can be `null` when its first value or a `set` is, or when an event of a component that follows it can report `null`, as Select's can;
- a first value or a `set` value that isn't the key of an item, where the state it reaches has to be one, as Select's value has.

A payload field given by both the event and `payload` takes the one in `payload`. The host's checks at dispatch stay as they are. The JSON Schema describes the shapes, and can't check names, as it can't check depth.

### Lifecycle

Shared state belongs to the node that declares it and follows ADR 0030's rules for a node's own state:

- It starts when that node appears, and is dropped when it leaves.
- A new spec keeps the value while the node, the name and the kind are the same, and replaces it when it gives a different first value than the last spec did.
- A rejected spec changes nothing.
- A state that follows shared state isn't also held by its own node.

### Dialogs in specs

Dialog drops `specs: false`, and its `open` follows shared state. Two additions to contracts let any component follow the same rules, a project's own included:

- **`modal: { open: "open", dismissible: "dismissible" }`** on a contract names the state that shows a modal surface and the prop that lets a person leave it.
- **`activation: true`** on an event says that it is a person choosing to do something: Button's `press` and Menu's `itemPress`. A changed value, a field losing focus or a list opening isn't.

In a spec an agent wrote, a modal component:

1. must have its `open` follow a shared boolean, whose first value is `false`;
2. opens only through a `set` of `true` on an `activation` event. No other kind of event may set that name to `true`, and only modal components may follow it. Otherwise a Checkbox or a Disclosure could open it;
3. can't have `dismissible: false`;
4. starts closed when a new spec newly connects it to a name, even if that name is `true` at that moment. Otherwise a spec could first bind the name to something harmless, wait, and then attach a dialog to it.

A new spec may change what an open dialog holds, since a person opened it and can leave. A spec the host wrote has none of these limits, as [ADR 0031](0031-action-provenance-and-binding.md) lets it bind any action.

### What a person types

A shared value can carry a person's text into an action that an agent chose. This adds no reach: an agent's spec binds only `allowAgent` actions, and the handler gets `source: "human"` and `author: "agent"` as before. One press can now send several fields, so `allowAgent` on an action that takes personal data is a decision about all of them. The guide for hosts says so. Shared values never become a component id, an action, an icon, a destination or an element id: a spec has no place to put a reference there.

## A settings screen

This is the milestone's test: several fields, a Button that opens a Dialog, and a submit that reads an Input.

```json
{
  "component": "stack",
  "shared": { "email": "ada@example.com", "plan": "team", "confirming": false },
  "slots": {
    "items": [
      {
        "component": "field",
        "props": { "label": "Email" },
        "slots": {
          "control": {
            "component": "input",
            "props": { "type": "email" },
            "state": { "value": { "shared": "email" } }
          }
        }
      },
      {
        "component": "field",
        "props": { "label": "Plan" },
        "slots": {
          "control": {
            "component": "select",
            "state": { "value": { "shared": "plan" } },
            "slots": {
              "options": [
                { "component": "option", "props": { "value": "solo", "label": "Solo" } },
                { "component": "option", "props": { "value": "team", "label": "Team" } }
              ]
            }
          }
        }
      },
      {
        "component": "stack",
        "props": { "direction": "horizontal", "gap": "sm" },
        "slots": {
          "items": [
            {
              "component": "button",
              "props": { "label": "Save", "variant": "primary" },
              "events": {
                "press": {
                  "action": "settings.save",
                  "payload": { "email": { "shared": "email" }, "plan": { "shared": "plan" } }
                }
              }
            },
            {
              "component": "button",
              "props": { "label": "Close account", "variant": "danger" },
              "events": { "press": { "set": { "confirming": true } } }
            }
          ]
        }
      },
      {
        "component": "dialog",
        "props": { "title": "Close your account?" },
        "state": { "open": { "shared": "confirming" } },
        "slots": {
          "actions": [
            {
              "component": "button",
              "props": { "label": "Keep it" },
              "events": { "press": { "set": { "confirming": false } } }
            },
            {
              "component": "button",
              "props": { "label": "Close account", "variant": "danger" },
              "events": {
                "press": { "action": "account.requestClose", "set": { "confirming": false } }
              }
            }
          ]
        }
      }
    ]
  }
}
```

`settings.save` takes `email` as text, and `plan` as text that can be `null`, because a form reset can leave a Select empty.

## Alternatives considered

- **Naming another node,** such as `{ "open": "confirmDialog" }` on a Button. Shorter for a dialog, and it says nothing about a Save button that reads two fields. It would also tie an event to a component that a later spec may replace.
- **One state for the whole spec,** as A2UI's data model is. Two copies of the same part would share it by accident, and nothing says when it ends.
- **Declaring kinds,** `{ "kind": "boolean", "initial": false }`. The value already says its kind, and an agent writes it for every name.
- **A string with a prefix,** such as `"$email"`. A person's text can start with the same character, and it is the first step to a template language.
- **`toggle`.** It depends on the value at that moment, which is computing. A Button that opens and a Button that closes each say what they do.
- **A form component that collects its fields.** It answers the Save button only. Native forms still work in React.
- **Letting any event open a Dialog.** A field that loses focus would take over the page.

## Compatibility

- **`SPEC_VERSION` goes from 6 to 7.** A spec is a closed format, so new fields raise it ([ADR 0009](0009-version-policy.md)). Every valid version 6 spec stays valid and means the same.
- **Contracts.** `modal` and `activation` are optional, and arrive in the manifest that ADR 0062 already raises to 6.
- **An agent's specs can show a Dialog** after an upgrade, with no change in the host. The limits above are what makes that acceptable. The changelog says it first.
- **MCP and `describeRuntime`** describe the new shapes. `validate_spec` checks them with the author it is given.

## Consequences

- A spec can be a small working screen: fill in, confirm, send. The host still owns the data and every effect.
- Everything that connects two nodes is visible in the spec as a name, and can be checked before anything renders.
- Conditions, outcomes in specs, catalog data and patches stay for their own decisions. Conditions will probably be asked for first.
- An agent's dialog can still say something misleading. A person can always leave it, and it can only do what the agent could already do.

## For review

1. **Dialogs are on for agents after the upgrade,** under the four rules, rather than something each host turns on.
2. **`set` together with an action** closes the Dialog before the result is known. The other choice is to leave it out until outcomes are in specs, which leaves "Close account" with a Dialog that stays open.
