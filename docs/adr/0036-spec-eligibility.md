# 0036: Spec eligibility is declared on the contract

## Status

Accepted for 0.4.0. It follows the [audit before 0.4.0](../reviews/pre-0.4.0.md), and replaces `excludedFromSpecs` from [ADR 0032](0032-menu.md), [ADR 0033](0033-input-and-field.md) and [ADR 0034](0034-dialog.md).

## Context

Some components can't be used in specs. The unreleased work after 0.3.0 had `@uiuxengine/components` export `excludedFromSpecs`, a list of ids outside the definitions:

- **Three filters.** The React registry, the agent index (`specComponentsOf` in the CLI) and the MCP server each filtered by the list on their own.
- **A host could bypass it.** `validateSpec` didn't know the list. A host that passed `uiux.dialog` to `SpecRenderer` as one of its own components made it usable in specs, and a host's own definitions had no way to opt out at all.
- **Nothing reached the manifest.** Design tools, agents and other renderers read the manifest, which said nothing about which components a spec may use.

Menu, MenuItem and Input were on the list until actions knew who wrote a spec. [ADR 0031](0031-action-provenance-and-binding.md) now settles that, so they enter specs. Dialog stays out: a spec can't open one, and one shown from the start would take over the page.

## Decision

- **A contract says it.** `ComponentContract` gains `specs?: false`. Without it, specs may use the component. `validateContract` rejects any other value. The reason belongs in a comment next to it and in the component's ADR, because it's for the people who maintain the definition.
- **The manifest carries it**, because it carries the contract.
- **`validateSpec` enforces it, whatever registry it's given.** A node whose contract says `specs: false` is reported as `unknown_component` with the message `"uiux.splitter" can't be used in specs.`, at any depth. It isn't listed among the available components.
- **Everything derived leaves it out.** `toSpecSchema`, `describeRuntime`, `specComponents`, the agent index, `llms.txt` and the MCP server's `list_definitions` read the contract through `inSpecs`.
- **One registry builder.** `specRegistry` in core builds what `validateSpec` takes, for `SpecRenderer`, the MCP server's `validate_spec`, the agent index's tests and the playground. It defaults the author to `"agent"`, knows only the actions it's given, and refuses two components with one id.
- **Tabs and Splitter** say `specs: false`: a tab and its panel are related by ids that a host gives them ([ADR 0048](0048-composite-navigation.md)), and a Splitter sizes the host's panels ([ADR 0049](0049-splitter.md)). Every other Engine component may be used in specs, Dialog under the rules of [ADR 0063](0063-shared-state.md#dialogs-in-specs).

## Alternatives considered

- **Keep the list, and pass it to `validateSpec`.** Every validator would still need to be given it, and a host's own definitions still couldn't opt out.
- **A reason string, `specs: { allowed: false, reason }`.** A reason in data would reach agents, which are told only what they may use. The people who need it read the contract's source.
- **Leave eligibility to the host.** A host can already pass fewer components. What a definition knows about itself, such as a tab whose panel is elsewhere, shouldn't depend on every host knowing it.

## Compatibility

- **Removed before release.** `excludedFromSpecs` (components) and `specComponentsOf` (CLI) never shipped, so nothing published breaks. Code that filters components for specs reads `inSpecs(contract)`.
- **Specs.** Menu, MenuItem and Input become usable. A host's own component can now say `specs: false`. Neither changes a valid spec's meaning, so this ADR alone doesn't change `SPEC_VERSION`. ADRs 0030 and 0031 change it to 3 in the same release.
- **The manifest.** A contract may have `specs`. `manifestVersion` stays 2, because readers that ignore it lose nothing they had: the field only narrows what specs may use.

## Consequences

- Whether specs may use a component is part of its definition, and every reader of the manifest can see it.
- No host can render an ineligible component from a spec, however it builds its registry.
- A future component that specs can't use yet says so in its contract, and nothing else changes.
