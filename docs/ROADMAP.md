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

## Next

0. **Text layout.** Wrapping, truncation and max lines, text sizing and overflow across CSS, Figma and specs, as proposed in [ADR 0014](adr/0014-text-layout.md). It comes before production components, which all need it.
1. **Interaction SDK and components.** Select, then the components a dense application shell needs. Introduce behavior primitives (focus, keyboard navigation, selection, collections) when a component needs them.
2. **Agent foundation.** Runtime state and data bindings, catalog discovery from `uiuxicons.json`, protocol adapters (MCP, AG-UI, A2UI) where they fit.
3. **Open-source distribution.** Docs site, CLI, public registry, npm publishing.
4. **Professional application experiences.** Data grids, trees, virtualized collections, resizable and dockable panels, command palettes, a reference application.
5. **Engine Pro.** A small number of high-value resources with Figma counterparts.
6. **Advanced agentic applications and Engine Cloud**, only when there is demand.

## Not now

Authentication, billing, licensing servers, private registries, deployment, bidirectional Figma sync, and changes to UI/UX Icons.
