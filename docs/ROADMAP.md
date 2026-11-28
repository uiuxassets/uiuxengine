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

## Milestone 4: open-source distribution (ready, released with 0.1.0)

Everything an independent developer needs to discover, install, generate, render and inspect an Engine block from public sources alone:

- The six packages are ready for npm, with a license, a README and checked dependency licenses in each tarball. `pnpm release` versions, snapshots and publishes them from a tag, and resumes a failed run ([ADR 0019](adr/0019-releases.md), [RELEASING.md](RELEASING.md)).
- Each release writes an immutable registry snapshot, and the CLI installs from the snapshot of the project's Engine version by default ([ADR 0020](adr/0020-registry-snapshots.md)).
- uiuxengine.com is a static site built from the definitions: guides, a page per component and block, the changelog, licensing, the registry and `llms.txt` ([ADR 0021](adr/0021-site.md)). It is an Engine project itself, and tests check its output and run it in a browser.
- `pnpm block:check --published <version>` repeats the outside-the-workspace check against npm and uiuxengine.com after a release.

## Next

1. **Interaction SDK and components.** Select, then the components a dense application shell needs. Introduce behavior primitives (focus, keyboard navigation, selection, collections) when a component needs them.
2. **Agent foundation.** Runtime state and data bindings, catalog discovery from `uiuxicons.json`, protocol adapters (AG-UI, A2UI) where they fit.
3. **Professional application experiences.** Data grids, trees, virtualized collections, resizable and dockable panels, command palettes, a reference application, and more blocks.
4. **Engine Pro.** A small number of high-value blocks with Figma counterparts, in the same format with `access: "pro"`, from a separate registry ([COMMERCIAL.md](COMMERCIAL.md)).
5. **Advanced agentic applications and Engine Cloud**, only when there is demand.

## Not now

Authentication, billing, licensing servers, private registries, deployment, bidirectional Figma sync, and changes to UI/UX Icons.
