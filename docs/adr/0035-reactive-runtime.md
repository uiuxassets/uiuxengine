# 0035: Reactive runtime boundaries

## Status

Proposed, boundaries only. It decides what the runtime may and may not become, not how: it stays Proposed while no capability it describes is built, and each capability is accepted in its own ADR. There is no spec syntax, no implementation, no protocol adapter and no runtime package. Each interaction ADR refines it: Menu (0032), Input and Field (0033) and Dialog (0034). It is reviewed at Checkpoint D before any runtime work. ADRs 0032 to 0034 each include a compatibility assessment against it.

- **Evidence.** Menu, Input and Field, and Dialog are built, unreleased. What they showed is in [Evidence from three components](#evidence-from-three-components), and the refinements it leads to are in [Refinements](#refinements).
- **Reviewed at Checkpoint D.** The review accepted every refinement. What it decided is in [Decided at Checkpoint D](#decided-at-checkpoint-d). Each capability gets its own ADR as it is designed, and this one stays the boundaries.

## Context

The 0.3 runtime renders a validated spec, holds local state for each node, and dispatches actions ([ADR 0028](0028-runtime-state-and-actions.md), [ADR 0030](0030-runtime-state-lifecycle.md)). It can't do any of the following:

- show host data;
- render a host-owned value;
- update part of an interface;
- reflect an action's result;
- let one node affect another.

Agents need each of these to build interfaces that stay useful after the first render. Agent UI protocols already solve parts of the problem. AG-UI has state snapshots and JSON Patch deltas. A2UI has a path-based data model and a component catalog.

These features interact, so each one designed alone would constrain the others. This ADR fixes the boundaries first, so Menu, Input and Dialog can each be checked against them.

## Decision

### What the runtime never does

- **No code.** The runtime never runs code an agent or a spec supplies. That includes JavaScript, expressions, templates and regular expressions. Every behavior is a fixed vocabulary the Engine defines and validates.
- **No host concerns.** The runtime never fetches data, authenticates, stores anything or implements business rules. The host supplies data and performs actions. The runtime renders, holds interface state and reports.
- **Nothing implicit.** The runtime never widens what a spec may do. Every data reference, binding and update falls under [ADR 0031](0031-action-provenance-and-binding.md) authorship, and a spec only reaches what its author may reach.
- **No gaps in validation.** The runtime never applies anything it hasn't validated. A whole spec, a patch, and the data a reference resolves to are each validated before they take effect.

### State ownership

| Model             | Owner                                             | Lifecycle                                     | Notes                                                                                                                           |
| ----------------- | ------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Local**         | The runtime, for each node                        | ADR 0030                                      | Exists today                                                                                                                    |
| **Scoped local**  | The runtime, for a scope node and its descendants | Lives and dies with the scope node's identity | Interface state that several nodes share, such as which panel is expanded. Never host data.                                     |
| **Authoritative** | The host                                          | The host's                                    | The runtime renders the host's value controlled. Events become requests the host answers with a new value.                      |
| **Optimistic**    | The host, with a provisional local value          | From a request until its outcome              | Needs an outcome correlated to the request (ADR 0030's `dispatch`) and a rule for an outcome that arrives after a newer request |

Each state a spec uses has exactly one model, and it can't change while the node lives.

### Data references

- **The catalog.** The host declares a catalog of named, read-only data, each item with a schema in the prop vocabulary, much like actions. A spec references data by name, and validation checks the reference against the catalog.
- **What a binding can do.** It maps catalog data or held state to a prop or slot without computing anything. Formatting, filtering and joining are the host's job, done before the data reaches the catalog.
- **Data is never trusted.** It is validated against its schema whenever it changes, and a value that doesn't fit renders as if absent, with a development error. Data never becomes a component id, an action name, an icon id or an element id.
- **Discovery.** Catalog entries carry the same authorship rule as actions: `describeRuntime` lists only what the author may reference.

### Actions, outcomes and reconciliation

- **Outcomes.** Outcomes follow ADR 0030. An action may later declare a result schema, so its outcome can carry data the host chooses to return. That data is validated like a payload.
- **Reconciliation** applies only to authoritative and optimistic state. A local value is never rolled back.
- **Pending state.** An optimistic value is pending from its request until its outcome. A pending state is observable to the spec only through the fixed vocabulary, for example to disable a button while a request is pending.

### Identity, reset and replacement

- **Identity** stays as ADR 0028 defines it: the parent's identity, the slot, and the key or position. Patches and bindings address nodes by identity, never by array position.
- **Identity boundaries.** Today a descendant keeps its state when its ancestor's component changes. The reactive runtime adds an explicit boundary, so an author can say that a subtree is new and its state starts over. Without one, nothing about descendants changes.
- **Reset.** Explicit reset is part of the fixed vocabulary. It resets a node or a scope to its initial values. It is distinct from a form reset (ADR 0030), and from a spec giving a different value.

### Sessions and security context

A session is a mounted renderer together with the context the host gave it: its author, actions, catalog and any user or workspace it renders for.

When the context changes, the session ends and the following are discarded:

- held state;
- pending requests;
- revisions;
- subscriptions to catalog data.

An outcome from an ended session is delivered to the host but changes nothing. A rejected spec or patch doesn't end a session (ADR 0030).

### Conditional and collection rendering

- **Conditions** are over held state or catalog data, from a small fixed set of comparisons. They are never expressions.
- **Collections** render one node per item of a catalog list. Each node is keyed by the item's key, so identity and selection follow the item ([ADR 0025](0025-collections-and-selection.md)).
- **Limits.** Rendered nodes count against the node limit as they render. A collection past the limit renders up to it and reports an issue. It never renders nothing at all.

### Incremental updates

- **Atomic.** A patch either applies whole or not at all. It is validated as the whole spec it would produce.
- **Revisions.** Each accepted spec or patch produces a new revision. A patch names the revision it was based on, and a patch based on a stale revision is rejected, not rebased. The agent sends a new patch or a whole spec.
- **Authorship.** A patch has an author, under ADR 0031. Applying an agent's patch to a host's spec makes the spec an agent spec from then on.
- **Candidate vocabulary.** JSON Pointer and JSON Patch are candidates for the patch vocabulary, which aligns with AG-UI. Their array positions don't match identity addressing, though, so the Engine may need its own addresses.

### Limits

Every dimension has a limit, and the host can lower them:

- nodes and depth;
- catalog size and string length;
- collection length;
- patch size and patch rate;
- pending requests per node and per session.

A limit fails closed. It rejects or truncates with an issue, and it never fails silently.

### Questions each interaction ADR answers

ADRs 0032 to 0034 each assess:

- Which state model each of the component's states can use. For example, a field's value may be authoritative, while a menu's open state stays local.
- Whether its identity stays stable under patches and collection rendering.
- Whether every event has a declared payload, so bindings can be validated.
- Whether it needs catalog data. Menu items may come from data, and a field may show host validation messages.
- Whether a spec can open the surface it introduces, and under which authorship. This applies to a Dialog or a submenu.
- What a stale outcome means for it. For example, a field's value may have changed since the request was made.

### Existing decisions this will revisit

- **ADR 0028.** A spec replaces a held value only when the value it gives differs from the last spec's value. An authoritative host must be able to reassert a value, so this rule has to coexist with authoritative state.
- **ADR 0024.** A spec's `state` is only an initial value, and specs have no controlled mode. Authoritative state is that controlled mode.
- **ADR 0025.** `keyOf` for items that come from data rather than slots.
- **ADR 0027.** Overlays whose open state comes from a spec or a binding.
- **ADR 0018.** The MCP server stays read-only. Patches come from agents through the host, never through the MCP server.
- **ADR 0033.** An Input holds a host's write while a person composes text. Authoritative updates have to respect the same hold.
- **ADR 0034.** A Dialog the browser closed stays closed until the host changes `open`. Authoritative `open` has to follow the same rule.

## Evidence from three components

Each interaction ADR answered the questions above. Their answers, side by side:

| Question          | Menu ([0032](0032-menu.md))                | Input and Field ([0033](0033-input-and-field.md))                  | Dialog ([0034](0034-dialog.md))                             |
| ----------------- | ------------------------------------------ | ------------------------------------------------------------------ | ----------------------------------------------------------- |
| State models      | `open` is local. A menu holds no value     | `value` is local. An authoritative value could replace a draft     | `open` is local, or authoritative when the host controls it |
| Identity          | Items keyed by `value`; focus follows keys | A draft belongs to its node                                        | Being open, and focus inside, belong to its node            |
| Payloads          | `itemPress { value }`                      | `valueChange` and `valueCommit { value }`                          | `openChange { open }`                                       |
| Catalog data      | Items could come from a list               | Host validation messages                                           | None                                                        |
| Opening a surface | A Dialog, through a host action only       | None                                                               | A spec can't open one                                       |
| Stale outcomes    | None: a command has nothing to reconcile   | The value may have changed since the request                       | "Save, then close" depends on the save's outcome            |
| In specs today    | No, until ADR 0031 is implemented          | Field with a Select, yes. Input, no, until ADR 0031 is implemented | No, until ADR 0031 is implemented and a spec can open one   |

What the three have in common:

1. **One node reaching another blocks all three.** A menu item or a Button that opens a Dialog, and a Button that submits what an Input holds, are each one node acting on another node's state. Nothing else in this ADR is needed first: none of the three needs catalog data or patches to be useful in a spec.
2. **The renderer already has the two rules authoritative state needs.** A request the host refuses leaves the host's value: Select, Menu, Input and Dialog all do this in React. A close the platform forces holds until the host's value changes: Select's displaced list ([ADR 0030](0030-runtime-state-lifecycle.md)) and Dialog's forced close. Neither rule is specific to React.
3. **Focus is part of identity.** Menu's focus follows an item's key, an Input's draft and caret live in its element, and a Dialog's modality and focus live in its element. Remounting any of them loses what a person was doing, so an update must reach them through their props, never by replacing the node.
4. **Where focus goes when its element is gone is the host's to say.** Dialog doesn't guess when the element that opened it disappears: it asks `returnFocus`, then leaves focus on the page with a development warning. A patch that removes the focused node poses the same question.
5. **Owned parts need no bindings of their own.** Menu's trigger and Dialog's close button are Button instances whose events the renderer binds, and the owner declares its own event. A spec binds only the events a component declares.
6. **What a person types can reach an agent's action.** An Input's value is the person's text, even in an interface an agent wrote. A reference that copies it into an action's payload carries it into an action the agent chose. ADR 0031 already limits that action to `allowAgent` ones, and its handler sees `source: "human"`.
7. **A modal surface is a security surface.** A Dialog shown from an agent's spec can imitate a system or credential prompt, take over the page as it renders, and with `dismissible: false` leave no way out but its own actions.
8. **Cross-node rules need whole-spec validation.** A Field names its Select, so validation checks the two together. A patch validated on its own couldn't see that it removes a Field's label. This confirms validating a patch as the whole spec it would produce.
9. **"Any content" waits for a manifest version.** Dialog's content slot lists components because every reader of `accepts`, a 0.3 Figma plugin included, expects a list.

## Refinements

These follow from the evidence and add no syntax:

- **The first capability is state shared between nodes.** Scoped local state, from the table above, held by a common ancestor, which one node's event sets and another node's state reads, from the fixed vocabulary. It makes a Button or a menu item that opens a Dialog, and a submit that reads an Input, possible without catalog data, patches or protocol adapters. It comes after ADR 0031 is implemented, because each of the three binds actions an agent may author.
- **Authoritative state isn't held.** ADR 0028's rule, that a spec replaces a held value only when its value differs, stays for local state. An authoritative value is the host's, rendered controlled every time, so a refused request shows the host's value again. The one exception is the platform's: an overlay the platform closed stays closed until the host's value changes.
- **An authoritative update reaches a component as a prop.** It never remounts the node. An Input applies it at once, except during composition, when it applies as the composition ends.
- **A patch keeps focus on a node whose identity survives.** When a patch removes the focused node, the renderer doesn't guess where focus goes; it reports it to the host.
- **An agent's spec can't show a modal surface on its own.** A modal opens only from a person's event in the same spec, never as the spec renders, and never with `dismissible: false`. Alert dialogs wait for ADR 0031 to say whether an agent may author one at all.
- **Values a person typed never become identifiers,** as catalog data never does: not a component id, an action name, an icon id or an element id.

## Decided at Checkpoint D

1. **The first capability is state shared between nodes,** after ADR 0031 is implemented. Catalog data and patches come later. Its ADR defines the vocabulary.
2. **Authoritative state is rendered controlled every time.** The one exception is an overlay the platform closed, which stays closed until the host's value changes.
3. **An authoritative update during an edit applies at once,** except during composition, when it applies as the composition ends. It isn't held until the field loses focus.
4. **A patch that removes the focused node is reported to the host.** The renderer doesn't move focus. It isn't moved to a surviving ancestor.
5. **An agent's spec may show a modal surface only from a person's event in the same spec,** never as the spec renders, and never with `dismissible: false`. Alert dialogs still wait for ADR 0031.
6. **This ADR stays the boundaries.** Each capability gets its own ADR as it is designed, checked against this one.

## Consequences

- The three interaction patterns are designed against a known target. A pattern that needs something outside these boundaries says so in its own ADR.
- Nothing here adds syntax or code. Until Checkpoint D, the runtime remains local state with dispatch, as ADR 0030 defines it.
