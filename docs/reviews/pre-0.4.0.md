# Review before 0.4.0

A historical assessment of the whole project, written after 0.3.0 and before the fixes it led to. It records what was found and what was done about it. It doesn't describe current behavior, which belongs in the docs. The decisions it led to are in ADRs [0030](../adr/0030-runtime-state-lifecycle.md), [0031](../adr/0031-action-provenance-and-binding.md) and [0036](../adr/0036-spec-eligibility.md).

## Scope and method

- **Scope.** Every package, the three apps, the registry, the scripts, the CI workflows, the docs and ADRs 0001 to 0035, on top of `v0.3.0` with the unreleased 0.3.1 fixes and the Menu, Input, Field and Dialog work in the tree.
- **Areas.** The core model and its validation, the spec runtime and actions, the React components and bindings, distribution (CLI, MCP, registry, releases), the Figma plugin, and the docs and tests. Each area was reviewed separately, and every finding below was checked against the code.
- **Baseline.** `pnpm lint`, `pnpm typecheck` and `pnpm test` passed: 1404 tests, one expected failure, in Chromium, Firefox and WebKit.
- **Breaking changes were allowed.** Nothing had been published since 0.3.0, so the review prefers the right shape over compatibility, and nothing below needs a migration.
- **Classes**, as in the [review of 0.3.0](0.3.0.md): a **defect** contradicts an accepted decision or the Engine's own rules; **undefined** behavior needs a decision; a **limitation** is intentional for now; **deferred** work waits for a second consumer, as [CONVENTIONS.md](../CONVENTIONS.md) asks.

## Release state

- **Defect.** The tree claimed a release that didn't exist. HEAD and npm were on 0.3.0. The packages said `0.3.1`, the changelog had a 0.3.1 section, README and DISTRIBUTION said 0.3.1 was published, and an untracked `registry/releases/0.3.1/` snapshot already differed from `registry/generated/`.
- **Done.** 0.3.1 is never released. The snapshot is deleted, the versions are back at 0.3.0, and its fixes are in the changelog's Unreleased section with everything else, for one 0.4.0.

## The spec runtime

### Defects

- **An agent's spec could cause any action.** Every spec event dispatched with `source: "human"`, and any registered action was bindable, so an agent that may not call an action could bind it to a Button and wait for a person to press it. The site's guide did exactly that. ADR 0031 decided the fix and wasn't implemented.
  - **Done.** ADR 0031: `author` on `SpecRenderer`, `describeRuntime` and `validateSpec`, `"agent"` by default. An agent's spec binds only `allowAgent` actions, the registry checks again at dispatch, and handlers receive `author`.
- **An optional event field satisfied a required action field.** `payloadFitProblem` checked that the event declared the field, not that it always reports it. This was the one `it.fails` test left.
  - **Done.** ADR 0030's stricter fit, with `SPEC_VERSION` 3.
- **Failed dispatches were silent.** The renderer discarded every dispatch result. ADR 0030 decided on `onActionOutcome`, which didn't exist.
  - **Done.** `onActionOutcome`, with a development error for a failure nobody observes.
- **The MCP server's `validate_spec` accepted any action.** Without an action list it treated every name as registered (`actions?.has(name) ?? true`), and it never checked payload fit. The agent index's example check did the same.
  - **Done.** One registry builder in core, `specRegistry`, used by the renderer, the MCP server, the agent index and the playground. Without an action list, the MCP server rejects every binding. `validate_spec` takes actions as objects with `allowAgent` and a payload, and an `author`, which ADR 0031 had said the MCP tools wouldn't need.
- **Spec eligibility lived outside the definitions.** `excludedFromSpecs` was a list of ids in `@uiuxengine/components`, filtered separately by the React registry, the agent index and the MCP server. A host that registered `engine.dialog` itself made it usable in specs.
  - **Done.** [ADR 0036](../adr/0036-spec-eligibility.md): a contract declares `specs: false`, the manifest carries it, and `validateSpec` rejects the component whatever registry it's given.
- **`describeRuntime` listed every action with its schema**, against ADR 0028. **Done** with ADR 0031.
- **Menu, MenuItem and Input waited on ADR 0031.** **Done.** With ADR 0031 implemented they are in specs, `describeRuntime`, the agent index, `llms.txt` and the site, with runtime tests for their events and for Field with an Input.

### Limitations, unchanged

- Held state is local to the renderer, and value bounds are checked at dispatch ([ADR 0030](../adr/0030-runtime-state-lifecycle.md)).
- A spec has no layout container and no way for one node to affect another ([ADR 0035](../adr/0035-reactive-runtime.md)).
- A collection item, an Option or a MenuItem, is accepted at a spec's top level, outside the Select or Menu that gives it meaning. It renders, but with no listbox or menu around it. A contract has no way yet to say that a component is only an item; that waits for the next component with items.

## The core model

### Defects

- **`validateDesign` silently did less.** Without a `component` lookup it skipped every owned instance and slot check, and the definition conformance suite didn't pass one. Only the manifest build checked them.
  - **Done.** The lookup is required, and the suite passes every definition.
- **Component knowledge in core.** `previewCases` checked `nativeElement === "dialog"` to show a dialog in previews, and `firstEnabled` and `lastEnabled` always used the listbox policy.
  - **Done.** A design names the states its previews hold on, `previewState: { open: true }` for Dialog. `firstEnabled` and `lastEnabled` are gone: `moveActive`'s `first` and `last` moves take the component's policy.
- **Behavior and resolution internals were public.** Core's single entry point exported pattern-specific keyboard tables, navigation and typeahead next to the definition model, and helpers that nothing outside core used, such as `ruleMatches`, `orderByDependency`, `forcedStateAttributes` and `payloadFitProblem`.
  - **Done.** Behavior moves to `@uiuxengine/core/behavior`, and the unused helpers are no longer exported.

### Checked, not defects

- The `combobox` and `listbox` labelling rule in `validateContract` is ARIA's rule for elements named by their value, not a component special case.
- A root's or a part's `describedBy` names design parts, which may have no semantics, such as Dialog's description. `validateDesign` checks them, and it now always runs with the contracts it needs.
- `activeDescendant` names the part that holds the collection, and the renderer gives the active item's id. COMPONENT-MODEL now says so.

## React

### Defects

- **Menu's focus effect ran after every render.** It had no dependency array. It only focused the active item when focus wasn't already there, so no test could make it misbehave, but it depended on that guard.
  - **Done.** It runs when the menu opens or the active item changes, and a test re-renders an open menu's parent.
- **A disabled fieldset didn't reach Button or Menu.** Select and Input looked and behaved disabled in a disabled fieldset (ADR 0030). A Button didn't look disabled, and a Menu could still open with `defaultOpen`.
  - **Done.** Button and Menu follow the same rule.
- **Button's `onPress` passed the browser's click event**, though the contract's `press` event has no payload.
  - **Done.** `onPress` takes nothing. `onClick` still receives the event.
- **Field labelled only Input and Select**, from a map in `field.tsx`, though its contract says any component that declares `semantics.labelable`.
  - **Done.** Field labels any Engine component that its `control` slot accepts and whose contract declares `semantics.labelable`, read from the React registry.

### Checked, not defects

- Setting state during render, in the collection, overlay and Dialog bindings and in `SpecRenderer`, is React's documented pattern for adjusting state when a prop changes.
- Dialog's `onClose` reads `returnFocus` from the render that attached it, which is always the latest.
- `PartBinding.props` takes a `ref` already.

## Distribution

### Defects

- **Project paths weren't confined to the project.** `engine.config.ts`'s `blocks` and `output`, and `engine figma --icon-keys`, could name a folder outside the project, which `add`, `upgrade` and `generate` then wrote to or read from.
  - **Done.** They must be inside the project.
- **`upgrade` didn't check `requires`**, which `add` does.
  - **Done.**
- **Package discovery missed imports.** A block's `dependencies` came from double-quoted static imports only.
  - **Done.** Single quotes, side-effect imports and `import()` count too.

### Checked, not defects

- The Figma bundle version is declared in the CLI and in the plugin, and a test reads the CLI's bundle with the plugin.
- Item metadata that the hash doesn't cover, such as `access`, is by design ([ADR 0017](../adr/0017-registry-items.md)).

### Limitations

- The MCP server depends on the whole CLI. It is read-only either way, and a smaller dependency waits until someone installs it without the CLI.
- The published packages declare Node 22.18, and CI runs Node 26.

## The Figma plugin

### Defects

- **One failure stopped a sync halfway.** The applier throws on many Figma failures, and nothing caught them, so a sync could stop after writing some sets and not others.
  - **Done.** Each set is applied on its own, and the report lists each failure.
- **The manifest wasn't checked.** `parseManifest` checked the version and cast the rest.
  - **Done.** It checks the manifest's shape, then each component's contract and design with core, against the manifest's own tokens and components, before planning.
- **Overlay flipping was ignored silently.** COMPONENT-MODEL says Figma doesn't flip an overlay, but the sync report didn't say so.
  - **Done.** It's reported as a limitation. The report now lists limitations, what Figma can't express, apart from warnings, what a definition could change, such as a set over the variant budget.
- **Nothing checked the planner against core's resolution** except per-feature tests.
  - **Done.** A conformance test resolves every variant of every definition with `resolveDesign` and compares fills, strokes, spacing, radii, text styles and icon colors with the plan.

### Removed

- **The focus ring migration** (ADR 0029), with its legacy fixture and self-test scenario. It ran once, on the only file with a 0.2.0 Button set. A file still synced by 0.2.0 needs one sync with a 0.3.0 plugin first.
- **Not yet run in Figma.** The self-test lost its migration steps and the applier now catches per set. The unit tests pass, and the self-test should be run in Figma before the release.

## Docs

- **Defects, done.**
  - ADRs 0030 to 0034 were Proposed with their implementation in the tree.
  - README said the Engine has three components.
  - ADR 0026 named `validateComposition`, which doesn't exist.
  - The site's agent guide bound an action agents may not call in an agent's spec.
- **Accepted with this review.** ADRs 0030 to 0034 and 0036. ADR 0028 is amended by 0031, and ADR 0035 decides boundaries only.

## Deferred, with their triggers

| Work                                                                     | When                                        |
| ------------------------------------------------------------------------ | ------------------------------------------- |
| A binding shared by Select and Menu for the overlay, collection and keys | Combobox, the third consumer                |
| Derived text other than `selectedText`, and overlays without an anchor   | Combobox and Tooltip                        |
| Collections with hierarchy or two dimensions                             | Tree and Data Grid                          |
| Keyboard tables named by pattern, with orientation                       | Tabs                                        |
| Variant budget rules beyond the focus ring                               | The first set over 64 variants after Button |
| Splitting the plugin's applier, reader and self-test                     | The next change to the applier              |
| A separate package for what the MCP server uses of the CLI               | A request to install it alone               |
| A versioned envelope around a spec                                       | ADR 0035's first capability                 |
