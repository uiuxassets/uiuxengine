# 0072: Screen guide

## Status

Accepted for 0.14.0.

## Context

Agents get a description, guidelines, a schema and an example for each component ([ADR 0018](0018-agent-access.md)). That is enough to write a valid spec, and not enough to write a good screen: no contract can say what comes first on a screen, or how a list's row is built from a Stack, a Text and a Badge.

Two models that design whole screens with the Engine showed it. Given all the contracts and general advice, they wrote valid specs that were mostly one long column of text, often with a third of the screen empty. With layout rules and one worked example in their prompt, the same models used panels with bars, key figures and rows with two lines, and more of their edits were valid at once.

## Decision

- **`screenGuide` in `@uiuxengine/components` is a list of guidelines and example specs,** as pure data beside the contracts. It is the one thing for agents that is written by hand, because nothing it could be derived from exists.
- **It says only what no contract can.** What is true of one component stays in that component's guidelines.
- **The examples are whole screens, a list and a form,** built from Engine components only. Tests validate them, icon names included.
- **The examples have no events.** An event can name only an action the host registered, and an example that doesn't validate teaches the wrong thing.
- **Agents get it where they already look:** in `llms.txt` before the components, and from the MCP server's `get_screen_guide`, which its instructions name.
- **The agent index doesn't change.** The guide describes the Engine, not a project's definitions.

## Alternatives considered

- **A skill file for coding agents.** It works in the agents that support it, has to be installed and updated apart from the packages, and can disagree with the version a project has. A skill can point at the MCP server later.
- **More guidelines on Stack and Panel.** Every reader of one component would get advice about screens, and an example of one component can't show a screen.
- **Blocks for whole screens.** A block is code a project copies and owns. An agent that composes a new screen needs to see how one is built, not to install one.

## Consequences

- `llms.txt` is about 5 KB longer.
- A model may copy what an example says. The tool's description asks for the structure only, and a prompt that includes the guide should too.
- A new layout component changes the guide as well as its own contract.
