# 0031: Action provenance and binding authorization

## Status

Accepted. It adds who may bind an action to [ADR 0028](0028-runtime-state-and-actions.md), and follows the [review of 0.3.0](../reviews/0.3.0.md).

- **Reviewed at Checkpoint A.** The review chose `"agent"` as the default author.
- **Implemented for 0.4.0.** `SpecRenderer`, `describeRuntime`, `validateSpec` and dispatch follow the decision. Core's `specRegistry` builds the registry `validateSpec` reads, with each action's `allowAgent` and payload and the author.
- **Dependents.** Menu, MenuItem and Input are in specs now that it is implemented.
- **One change to the MCP server.** The decision said the MCP tools were unchanged, but `validate_spec` can't apply the author rule from action names alone. It now takes `actions` as objects, `{ name, allowAgent, payload }`, and an `author`, so its advice matches what `SpecRenderer` will do. It stays read-only and advisory.

## Context

`allowAgent` controls one thing: whether an agent may dispatch an action directly. A spec is a second path to the same action, and nothing guards it:

- **Any registered action is bindable.** That includes actions marked `allowAgent: false`.
- **A press dispatches as `human`.** When a person presses a Button in a spec, the handler receives `source: "human"`, whoever wrote the spec. A handler can't tell an interface the host wrote from one an agent wrote.
- **The workaround is open.** An agent that may not call `account.delete` can render a Button labelled "Continue" that is bound to it, and wait for a person to press it. The site's own guide binds an `allowAgent: false` action in an agent's spec.
- **Discovery lists everything.** `describeRuntime` lists every action with its payload schema. That contradicts ADR 0028's statement that a refused agent learns nothing about a schema.

Five different questions are being answered by a single flag:

| Concept           | Question                                       | Who answers it                                                                  |
| ----------------- | ---------------------------------------------- | ------------------------------------------------------------------------------- |
| **Authorship**    | Who wrote this interface?                      | The host, when it renders the spec. Never the spec.                             |
| **Discovery**     | What is this author told exists?               | `describeRuntime`                                                               |
| **Binding**       | Which actions may this spec connect to events? | `validateSpec`, at render                                                       |
| **Invocation**    | Who caused this dispatch?                      | The source of the dispatch: a person's interaction, an agent or the host's code |
| **Authorization** | May this dispatch proceed?                     | `allowAgent` as a coarse gate, then the host's handler and backend              |

The Engine doesn't know users, sessions or permissions, and it shouldn't. What it can do is pass on what it knows: who wrote the interface, and who acted. It can also make sure that a spec an agent wrote can't reach an action the agent couldn't call itself.

## Decision

### Authorship is declared by the host

- `SpecRenderer` takes `author: "agent" | "host"`, and it defaults to `"agent"`. A spec is untrusted unless the host says otherwise.
- The spec has no way to state its author. Its format has no such field, and unknown keys are already rejected. A host never derives the author from the spec's content.
- A spec has one author. A host that merges an agent's content into its own spec renders the result as `"agent"`. A spec is as trusted as its least trusted contributor.
- `"host"` is for interfaces the host's own code or its developers wrote, such as specs checked into the repository. That includes specs a coding agent wrote during development, which a developer reviews like any other code.

### Binding follows `allowAgent`

`allowAgent` means that **an agent may cause this action**. An agent can cause an action by dispatching it directly, or by binding it in a spec the agent wrote.

- **What an agent's spec may bind.** In a spec whose author is `"agent"`, an event may bind only an action marked `allowAgent: true`. Binding any other action is reported as `unknown_action` at the binding's path, with the same message as an action that doesn't exist, so a spec can't probe for action names.
- **What a host's spec may bind.** In a spec whose author is `"host"`, any registered action may be bound, as in 0.3.0.
- **Checked twice.** The binding rule is checked again at dispatch. The renderer passes the spec's author with every dispatch, and the registry refuses an agent-authored dispatch of an action that isn't `allowAgent` with `not_allowed`. This holds even if the registry changed after validation.
- **The property this gives.** A spec an agent wrote can cause nothing the agent couldn't cause by dispatching directly.

### Handlers see both invocation and authorship

`ActionContext` gains `author`. It is present when a dispatch comes from a spec, and absent when an agent or the host's code dispatches directly.

| Dispatch                           | `source`                 | `author`  |
| ---------------------------------- | ------------------------ | --------- |
| A person, in a spec the host wrote | `"human"`                | `"host"`  |
| A person, in a spec an agent wrote | `"human"`                | `"agent"` |
| An agent, directly                 | `"agent"`                | absent    |
| The host's code, directly          | Whatever the host passes | absent    |

A handler for a sensitive action can ask a person to confirm an agent-authored press, or refuse it, because the spec's author chose the label and placement the person saw.

### Discovery lists what an author may use

- `describeRuntime` takes `author`, and it also defaults to `"agent"`.
- For `"agent"`, it lists only `allowAgent` actions with their payload schemas. Its `specSchema` allows only those actions to be bound.
- For `"host"`, it lists every action, for the host's own tooling.

### Authorization stays with the host

- `allowAgent` stays a coarse capability per action. It isn't a permission system.
- Whether this person may do this thing is decided by the host's handler and backend, as before.
- The Engine adds no roles, scopes, policies, signatures or user identity.

### What the MCP server does

`validate_spec` is a development-time check, and it stays read-only and advisory. It doesn't know a running host's registry, so its result never authorizes anything: `SpecRenderer` validates again with the host's author and actions.

## Alternatives considered

- **A separate `bindable` flag per action.** Two flags would answer one question, "may an agent cause this?", in two places. A host that sets one and forgets the other reopens the workaround.
- **A separate registry per renderer.** This works in 0.3.0, but it's a convention. Without a default, it protects no host that doesn't know to do it.
- **Default to `"host"`.** This is compatible, but it fails open. The hosts this ADR protects are the ones that haven't thought about it.
- **Provenance in the spec, or signed specs.** A spec can't vouch for itself. Signatures need key management and identity, which belong to the host.
- **Report a forbidden binding as `not_allowed`.** This is more precise for debugging. But the issue reaches the spec's author, and it would confirm that the action exists.

## Compatibility

- **Breaking for hosts that bind non-agent actions in agent-authored specs.**
  - Under the default, such a spec is rejected.
  - The fix is either `allowAgent: true` on the action, when an agent may cause it, or `author="host"`, when the host wrote the spec.
  - The site's guide changes to show one of them explicitly. The changelog lists the change first.
- **`SPEC_VERSION` goes from 2 to 3.** Specs that 0.3 accepted can be rejected, which [ADR 0009](0009-version-policy.md) treats as a spec version change. This is bundled with the stricter payload fit in [ADR 0030](0030-runtime-state-lifecycle.md), so there is one change, not two.
- **`describeRuntime` lists fewer actions by default.** A host whose tooling reads every action passes `author: "host"`.
- **Additive API.**
  - `author` on `SpecRenderer` and `describeRuntime`.
  - `author` on `ActionContext`.
  - `author` in a dispatch's options.

  These names are added to the API surface.
- **Release.** All of this is for a minor release, not a patch.
- **Unchanged.** Contracts, design definitions, the manifest and the agent index. The MCP server's `validate_spec` input changed, as the status says.

## Consequences

- `allowAgent` means what its name says, whichever path the agent takes.
- Handlers can distinguish who acted from who wrote the interface. Neither is something a spec can claim.
- Input, Menu and later spec-participating components inherit the boundary without extending it.
- Hosts that want an agent's interfaces to reach more actions have to say so, either per action or per renderer.
