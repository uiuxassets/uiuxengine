# Roadmap

## Milestone 1: one Button through every consumer (done)

| Step          | Scope                                                                                                        | Status      |
| ------------- | ------------------------------------------------------------------------------------------------------------ | ----------- |
| A. Foundation | Monorepo, tokens, contract and design model, Button definition, generated CSS, manifest                      | Implemented |
| B. React      | Native Button with UI/UX Icons, playground with theme and density switchers, browser and accessibility tests | Implemented |
| C. Figma      | Plugin that syncs variables and the Button component set in place                                            | Implemented |
| D. Runtime    | Spec validation, approved icon catalog, host-registered actions, React spec renderer                         | Implemented |

Done: a change in `button.design.ts` appears in the playground and, after one Sync, in existing Figma instances without losing their overrides, and the same Button renders from a validated JSON spec. Validated in the UI/UX Engine Figma file on 27 November 2026.

## Milestone 2: model extensions (done)

Composition, independent state dimensions with focus rings and ARIA states, identity across renames, and typography and shadow tokens, in ADRs [0010](adr/0010-composition.md) to [0013](adr/0013-composite-tokens.md). Each is implemented in core, CSS, React, specs and the Figma plugin, proven on test-only fixtures (Badge, ListItem, List and Card) by the three conformance suites and the Figma self-test, and Button is on the new state model.

## Milestone 3: one block through every channel (done)

The Empty State is the one reference block, a definition plus React source in `registry/blocks/empty-state/`:

- Full ids are canonical and definition sets own namespaces ([ADR 0015](adr/0015-canonical-identity.md)), and text wraps and truncates the same in CSS, React, specs and Figma ([ADR 0014](adr/0014-text-layout.md)).
- `pnpm generate` writes its CSS, manifest entry, registry item and agent index ([ADR 0016](adr/0016-blocks.md), [ADR 0017](adr/0017-registry-items.md)).
- `@uiuxengine/cli` installs it with a lockfile, upgrades it without overwriting edits, and generates a project's manifest and CSS. The Figma plugin syncs that manifest from a bundle or localhost.
- `@uiuxengine/mcp` shows it to coding agents, read-only, and it renders from a validated spec ([ADR 0018](adr/0018-agent-access.md)).
- `pnpm block:check` proves all of it in a project outside the workspace, in CI. Access is registry metadata only, and a test proves it changes nothing else ([COMMERCIAL.md](COMMERCIAL.md)).

## Milestone 4: open-source distribution (done, published as 0.1.0)

Everything an independent developer needs to discover, install, generate, render and inspect an Engine block from public sources alone:

- The six packages are on npm, with a license, a README and checked dependency licenses in each tarball. `pnpm release` versions, snapshots and publishes them from a tag, and resumes a failed run ([ADR 0019](adr/0019-releases.md), [RELEASING.md](RELEASING.md)).
- Each release writes an immutable registry snapshot, and the CLI installs from the snapshot of the project's Engine version by default ([ADR 0020](adr/0020-registry-snapshots.md)).
- uiuxengine.com is a static site built from the definitions: guides, a page per component and block, the changelog, licensing, the registry and `llms.txt` ([ADR 0021](adr/0021-site.md)). It is an Engine project itself, and tests check its output and run it in a browser.
- `pnpm block:check --published <version>` repeats the outside-the-workspace check against npm and uiuxengine.com after a release.

## Milestone 5: interaction foundation (0.3.0, released)

The model for interactive components, proven by Select and Option across React, CSS, Figma, specs and agent discovery, in ADRs [0023](adr/0023-interaction-architecture.md) to [0029](adr/0029-figma-variant-budget.md):

- Component state with controlled, uncontrolled and owner-set values, and events with typed payloads.
- Keyed collections, with selection, navigation, typeahead and keyboard contracts as pure logic in core, shared with a test-only multi-select listbox.
- Part semantics and relationships, labelling inside or outside, and forms: submission, reset and required validation.
- Overlays as intent, delivered by the Popover API and CSS anchor positioning on the web and by absolute layers in Figma.
- Runtime state held by node identity, and action payloads validated on every dispatch, separately from authorization.
- A focus ring toggle in Figma that takes Button from 120 variants to 72, with an in-place migration that 0.4.0 removes.
- Browser tests in Chromium, Firefox and WebKit, and a browser support policy: Baseline newly available, with no polyfills.

The Figma self-test and the Button migration passed in Figma on 29 November 2026, the browser tests pass in CI in all three engines, Button's set is migrated (ADR 0029), and Select passes with VoiceOver and Safari (ADR 0026). NVDA and mobile screen readers aren't tested yet. The [review of 0.3.0](reviews/0.3.0.md) lists what the release got wrong, and [ADR 0030](adr/0030-runtime-state-lifecycle.md) what changed.

## Milestone 6: menus, fields and dialogs (0.4.0, released)

Menu and MenuItem, Input and Field, and Dialog, with trustworthy runtime state, attributable actions and spec eligibility on the contract, in ADRs [0030](adr/0030-runtime-state-lifecycle.md) to [0036](adr/0036-spec-eligibility.md), and the fixes from the [audit before 0.4.0](reviews/pre-0.4.0.md). Content slots sync to Figma as native slots ([ADR 0037](adr/0037-native-figma-slots.md)).

The Figma self-test passed in Figma on 1 December 2026, with the Engine's sets synced, and the browser tests pass in all three engines. 0.4.0 shipped without the screen reader passes below, and its changelog says so.

## Capabilities

The work after 0.3.0 is organized by what it lets people and agents do, not by component. A capability is done when it works in React, CSS, Figma, specs and agent discovery, or when its ADR says which of them it leaves out and why.

| Capability                           | What it covers                                                                                                                                                                               | Status                                                                                                   |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Trustworthy runtime state            | Every lifecycle transition of held state defined and tested ([ADR 0030](adr/0030-runtime-state-lifecycle.md))                                                                                | Released in 0.4.0, with the outcome observer and the stricter payload fit                                |
| Attributable actions                 | A spec has an author, and an agent's spec binds only what the agent may call ([ADR 0031](adr/0031-action-provenance-and-binding.md))                                                         | Released in 0.4.0                                                                                        |
| Composite navigation with real focus | Menu and MenuItem ([ADR 0032](adr/0032-menu.md)), then submenus and Tabs                                                                                                                     | Menu released in 0.4.0, in specs. Submenus deferred                                                      |
| Editable values and labelled fields  | Input and Field ([ADR 0033](adr/0033-input-and-field.md))                                                                                                                                    | Released in 0.4.0, in specs                                                                              |
| Modal interaction                    | Dialog ([ADR 0034](adr/0034-dialog.md))                                                                                                                                                      | Released in 0.4.0. Out of specs by its contract ([ADR 0036](adr/0036-spec-eligibility.md))               |
| Reactive runtime                     | State shared between nodes, authoritative state, outcomes, catalog data, incremental updates, then protocol adapters (AG-UI, A2UI) where they fit ([ADR 0035](adr/0035-reactive-runtime.md)) | Boundaries proposed and reviewed at Checkpoint D. State shared between nodes comes first, in its own ADR |
| More shell components                | Combobox and Tooltip, on the same foundation                                                                                                                                                 | Not started                                                                                              |
| Density and scale                    | Virtualization, Tree, Data Grid, resizable and dockable panels, and a command palette                                                                                                        | Not started                                                                                              |
| Engine Pro                           | A small number of high-value blocks with Figma counterparts, in the same format with `access: "pro"`, from a separate registry ([COMMERCIAL.md](COMMERCIAL.md))                              | Not started. Engine Cloud comes only when there is demand                                                |

Screen reader passes still owed: Select has passed with VoiceOver and Safari, but not NVDA. Menu, Input, Field and Dialog have automated accessibility checks in three engines, but no pass with VoiceOver or NVDA yet. No component has been tested with a mobile screen reader.

## Next

1. **The screen reader passes** listed above, for Menu, Input, Field and Dialog with VoiceOver and NVDA.
2. **State shared between nodes**, the first reactive capability, chosen at Checkpoint D. It gets its own ADR, and lets a spec open a Dialog and submit what an Input holds.

A behavior hook becomes public when an independently distributed component or block needs it ([ADR 0032](adr/0032-menu.md)).

## Not now

Authentication, billing, licensing servers, private registries, deployment, bidirectional Figma sync, and changes to UI/UX Icons.
