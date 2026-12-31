# 0065: A short notation for specs

## Status

Proposed. It recommends not building a notation now. The notation is written down here, so that it can be built if the evidence changes.

## Context

A model writes a spec as JSON. The [count of the same screens in three formats](../reviews/landscape-2026-12.md#the-same-screens-in-each-format) found that notations made of nested calls, A2UI Express and OpenUI Lang, take about half the tokens. Fewer tokens cost less and arrive sooner. That count couldn't say whether a model writes a notation as reliably as JSON, or how much a notation for our own contracts would save.

### The notation

A prototype outside this repository compiled this to a spec, which `validateSpec` then checked:

```
$email = ""
$closing = false
stack(gap: "lg", items: [
  field(label: "Email", control: input(type: "email", value: $email)),
  button(label: "Save", variant: "primary", press: settings.save(email: $email)),
  button(label: "Close account", press: $closing = true),
  dialog(title: "Close your account?", open: $closing, actions: [
    button(label: "Request closure", variant: "danger", press: [account.requestClose(), $closing = false])
  ])
])
```

- **A component is a call,** by its alias or full id. Its props, slots, state and events are named arguments in any order, and the contract says which each one is.
- **Shared state is `$name`,** given a first value before the call.
- **An event** runs an action, sets shared state, or does both in a list.
- **It adds no capability.** There are no expressions, conditions or templates, as [ADR 0035](0035-reactive-runtime.md) requires.

### The test

Eight screens were described in a sentence or two each: a profile form, a dialog that creates a project, a confirmation, a feedback form, a report toolbar, billing with a cancellation, an access token's page and preferences. Four writers wrote all eight as JSON and four wrote them in the notation. Each read `llms.txt`, or the same text with the notation's rules and examples in place of the JSON ones, and had one attempt with no validator. Every writer was Claude Opus 5.6.

|                                          | JSON   | Notation |
| ---------------------------------------- | ------ | -------- |
| Screens written                          | 32     | 32       |
| Could be read                            | 32     | 32       |
| Accepted by `validateSpec`               | 32     | 32       |
| Had the components and actions asked for | 32     | 31       |
| Tokens, all 32 screens (`o200k_base`)    | 10,773 | 7,352    |

The one that fell short left out a Toolbar.

The writers didn't write identical screens, so all 64 were also converted and counted in each form:

| Form                                          | Tokens | Against the spec's JSON |
| --------------------------------------------- | ------ | ----------------------- |
| The spec's JSON                               | 21,258 |                         |
| The notation, spaced as the writers spaced it | 15,055 | 29% fewer               |
| The notation, without any spaces              | 12,808 | 40% fewer               |
| A flatter JSON                                | 15,015 | 29% fewer               |

The guide asked for no extra spaces, and every writer still put one after each comma and colon.

The flatter JSON is the same idea without a new syntax: `{"button":{"label":"Save","press":{"settings.save":{"email":"$email"}}}}`. It was only counted. No model was asked to write it.

**What the test doesn't say:**

- It is one model, and a strong one. Every screen was valid in both formats, so it can't show which is easier to write. A smaller model might show a difference.
- Eight writers are eight samples, not 64. Each wrote its eight screens in one go.
- The screens are small, about 13 components each.

## Decision

**A model keeps writing the spec itself, as JSON without indentation.** The Engine gets no notation and no second form of a spec.

- **JSON is already written correctly.** A notation would have to win on tokens alone.
- **It saves about 100 tokens on a screen of this size.** The guide a model reads first is about 5,000 tokens in either format.
- **A flatter JSON saves as much,** and any JSON parser reads it. So the saving comes from dropping `component`, `props`, `slots` and `state`, not from a new syntax.
- **JSON fits where specs travel.** A model provider can hold a model's output to a JSON Schema, and an MCP tool takes JSON arguments. A notation would be a string inside them that nothing checks until it is compiled.
- **A notation is a public format.** It needs a grammar, a parser with good errors, a writer, versions and documentation, and every contract gets a new rule: its props, slots, state and events may not share a name.

**It is worth opening again when one of these is true:**

- A smaller model that people use for this writes JSON specs that are often invalid, and writes a shorter form better in the same test.
- A product renders specs as they are written, and the time a screen takes to arrive is a complaint.
- Screens grow to where output tokens are a real part of a product's cost.

The flatter JSON is then the first to test, and the notation above the second.

## Alternatives considered

- **Build the notation now.** It works, and this model writes it reliably. It costs a second public format for a saving that nobody has asked for.
- **Make the flatter JSON the spec format.** Without outside users this is the time to change a format, so it is the strongest alternative. It saves the same 29%. But a text that starts with `$` would need an escape, a node's kind would be a key instead of a value, and an unknown name could no longer be reported as a wrong prop, slot or event. The validator's messages are what a model corrects itself with.
- **Positional arguments,** as A2UI Express and OpenUI Lang have. They save more, and make the order of a contract's props part of its API. Leaving out only the name of a component's main argument, such as a Button's label, takes the saving from 29% to 34%.
- **Export contracts to A2UI Express or OpenUI Lang.** The saving is the largest, about half. The Engine would then follow another project's language and its versions, and shared state and actions would have to fit it. It stays possible, since a catalog can be generated from the contracts.

## Consequences

- Specs, `llms.txt`, the MCP server and the Agent tab stay as they are.
- The Engine's specs stay longer than what A2UI Express and OpenUI Lang have a model write.
- `llms.txt` lists what each prop and slot takes. Preparing the test showed that it didn't, so a model had to guess a prop's values from one example.
- The test found a gap in the contracts: a Toolbar accepts a Field around an Input, which its guidelines rule out. It is in the [gap log](../GAPS.md).
