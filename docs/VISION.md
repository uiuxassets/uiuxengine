# Vision

UI/UX Engine is the interface engine for humans and machines: one architecture, multiple representations, shared intelligence.

## The problem

Professional software (developer tools, observability, analytics, enterprise and AI-native applications) needs dense, precise, accessible interfaces. Today the same component exists three times: in code, in a design file, and in whatever an AI agent guesses from documentation. The three drift apart, and agents can only operate interfaces by reading pixels or the DOM.

## The idea

Every component is described once, as serializable data:

- a **contract**: properties, slots, events, semantics and constraints;
- a **design definition**: structure, layout, token bindings, variants and states.

Everything else is derived from or validated against that description: TypeScript types, CSS, native Figma components, JSON Schema, agent-readable metadata, and runtime validation of AI-generated interfaces.

## Three audiences, one foundation

- **Developers** get accessible, high-density components with native semantics and strong types.
- **Designers** get native, editable Figma components that update in place when the code changes, with variables for every token.
- **Agents** get a machine-readable manifest of components, icons and actions, and a runtime that renders only validated specifications. AI composes the interface; Engine decides how it renders and behaves.

## Principles

Framework independence, design and code parity within a defined vocabulary, human and agent parity through shared actions, determinism, composability, accessibility, developer ownership (no required service or account), interoperability with existing standards, and commercial sustainability through premium application experiences built on the same open foundation.

Depth over breadth: the Engine is measured by how well its foundation carries sophisticated, high-density applications across code, agents and Figma, not by how many components it ships. uiuxengine.com, built as a reference application, is the demonstration ([ADR 0038](adr/0038-reference-application.md)).

## Ecosystem

| Product                  | Role                                             | Status                      |
| ------------------------ | ------------------------------------------------ | --------------------------- |
| Engine SDK and UI        | Contracts, tokens, components, renderers         | In progress                 |
| Engine Figma             | Sync of definitions into native Figma components | In progress                 |
| Engine Runtime and Agent | Declarative rendering, actions, discovery        | In progress                 |
| Pro                      | Premium blocks, workspaces and templates         | Planned                     |
| Cloud                    | Hosted sync, registries, governance              | Only after validated demand |
| UI/UX Icons              | Default icon library, independent project        | Existing                    |

See [ROADMAP.md](ROADMAP.md) for sequencing and [COMMERCIAL.md](COMMERCIAL.md) for the business model.
