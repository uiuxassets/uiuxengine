# Roadmap

The Engine aims to be an integrated foundation for sophisticated, high-density applications across code, agents and Figma, not a long catalogue of components. From Milestone 8, uiuxengine.com, its reference application ([ADR 0038](adr/0038-reference-application.md)), leads the work: what it needs and works around decides what comes next, through the [gap log](GAPS.md). Each milestone takes the smallest coherent set of capabilities that the next concrete application experience needs.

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

## Milestone 7: the reference workbench and the token loop (0.5.2, released)

uiuxengine.com becomes the Engine's reference application ([ADR 0038](adr/0038-reference-application.md)), and a project can change its theme and density in a file the Engine reads ([ADR 0039](adr/0039-project-token-overrides.md)). In two stages, with a gate between them:

1. **The workspace and the workbench, in the site only.** A three-column workspace on component, block and token pages. Every component and block page gets a workbench generated from its definitions: a preview with its own theme and density, controls for its props, slots and state, forced visual states, an event log, JSX and the spec from the same values, and the tokens each part uses with where their values come from and what else uses them. A token page lists every token. The gate: the site's tests pass and the [gap log](GAPS.md) is triaged.
2. **Token overrides through every environment.** The site edits theme and density tokens, including project colors and dimensions, previews them, and exports `engine.tokens.json`. `engine generate` applies it to the project's CSS and manifest, and the Figma plugin updates the variables in place. `pnpm block:check` proves the loop in a project outside the workspace.

If stage 2 meets an architecture problem it can't settle well, it becomes its own milestone and stage 1 ships alone.

Both stages are implemented, so they ship together. Every check passes, including `pnpm block:check` with the token loop in a clean project, and the gap log is triaged: the link token and the payload field descriptions it asked for are in. The Figma self-test, with its token override scenario, passed in Figma on 2 December 2026. Its first run found that nested instances kept a fixed size instead of their child's size variable, which 0.5.0 fixes.

## Milestone 8: the reference application shell (done, deployed with 0.5.2)

uiuxengine.com becomes a panelled application ([ADR 0044](adr/0044-application-shell.md)). It has a top bar, a rail, a sidebar, a center with the stage and a bottom panel, an inspector and a status bar. Each region scrolls on its own, and the layout adapts from a phone to a wide desktop. It's the site's own CSS on the Engine's tokens, with no Engine change, so it can deploy between releases (ADR 0038).

- **In scope:**
  - the regions and the adaptive tiers, with panels that collapse;
  - layout persistence, versioned and validated;
  - one store for the state the site's islands share;
  - the React output, the spec and the event log in the bottom panel;
  - the Welcome view and the status bar;
  - view transitions as an enhancement.
- **Not in scope:** resizing panels, Engine Tabs, search, and customization in the workbench. Each comes with the primitive or the milestone that brings it. Until Tabs land, the narrow tier stacks what the inspector and the bottom panel hold, or switches between them with a site-local stand-in.
- **The gate:**
  - ADR 0044's acceptance criteria pass in three engines. They cover landmarks, keyboard, focus, scroll regions, reduced motion, forced colors, zoom, no JavaScript, controls that work once they're visible, and persistence, including storage that is unavailable.
  - Manual screen reader passes cover the landmarks, the scroll regions and the parts placed with `display: contents`.
  - Every stand-in is in the gap log.

The shell is implemented, and every acceptance criterion but the screen reader pass has a browser test that passes in Chromium, Firefox and WebKit, with axe on every page. The gap log has the stand-ins: the bottom panel's switch and the narrow tier's stacking wait for Tabs, the rail's labels for Tooltip, and the fixed panel sizes for a Splitter. The maintainer accepted ADR 0044 and called the milestone done with the [screen reader pass](adr/0044-application-shell.md#screen-reader-pass) with VoiceOver and NVDA still owed, listed below.

## Milestone 9: application shell primitives (built, to release as 0.6.0)

The components the shell's stand-ins ask for, in four groups. Each primitive closes a gap-log entry, goes through React, CSS, Figma, specs and agent discovery unless its ADR says why not, and replaces its stand-in in the site. New designs bind to semantic tokens as today, since component customization adds no token layer ([ADR 0045](adr/0045-component-customization.md)).

Before the first group:

- **The screen reader passes** listed below.
- **A release gate.** A tag publishes only when CI passed on a push to `main` for exactly the tagged commit, and a `verify` job checks the release from outside once the site is deployed ([RELEASING.md](RELEASING.md)).
- **Visual regression,** in Chromium on Linux, with references made on CI and changed only by an explicit command ([ADR 0046](adr/0046-visual-regression.md)).

The groups:

1. **Checkbox,** on a native `<input type="checkbox">`, for the workbench's boolean props, with Field integration. Switch, a toggle Button and the mixed state are deferred.
2. **Composite navigation:** navigation, focus, selection and activation policies in core, only as far as these components need them. Then a segmented control on native radios, for the theme and density switches; compound Tabs, for the bottom panel and the narrow tier, outside specs until Milestone 11's layout container; and Toolbar, for the stage bars.
3. **Panels:** a generic `number` state, and a Splitter that is only the separator, following the WAI-ARIA window splitter pattern, for resizing the shell's panels. The site adds a way to resize without dragging (WCAG 2.5.7).
4. **Links and hints:** Link, for the calls to action, including how a spec names a destination safely. Tooltip only if an audit of the site's controls finds the need; the `title` on "Reset tokens" is the one stand-in so far. The rail keeps its labels unless its own UX decision changes them.

Behavior hooks stay internal until an independently distributed component or block needs them ([ADR 0032](adr/0032-menu.md)).

The release gate, the verify job and visual regression are in place, and the four groups are built, each with its ADR, in React, CSS, Figma and agent discovery, and in specs where its ADR allows:

1. **Checkbox** ([ADR 0047](adr/0047-checkbox.md)), in specs. The workbench's boolean props use it.
2. **The segmented control, Tabs and Toolbar** ([ADR 0048](adr/0048-composite-navigation.md)), with the composite policies, host relations and `aria-orientation` in core, and slot indicators, which slide the checked segment and the selected tab's underline. The segmented control is in specs; Tabs and Toolbar aren't. The settings, the bottom panel, the narrow tier and the stage bars use them.
3. **Splitter** ([ADR 0049](adr/0049-splitter.md)), on a generic `number` state, outside specs. The shell's panels resize with it, and with a Sizes menu that needs no dragging.
4. **Link and LinkButton** ([ADR 0050](adr/0050-link.md)), with destinations a spec names and the host registers. Link is a text link, inline in a sentence or on its own, and LinkButton is a link with a Button's exact look. The home page's calls to action are LinkButtons. The audit found no need for Tooltip, which is deferred in the gap log with what would bring it back.

Every stand-in the shell listed is replaced, and every test passes in Chromium, Firefox and WebKit. The plan had each group release on its own. All four are built, so they release together, as 0.6.0. None of it is released yet. Each group's ADR is Proposed, and the maintainer still owes, for each group, the Figma self-test and the screen reader pass in its ADR, and then the one release through the gate ([RELEASING.md](RELEASING.md)). The plan had the screen reader passes for the earlier components, listed below, run before the first group. They weren't, and they're still owed.

## Milestone 10: the theme and component workbench

The workbench becomes the place to customize a component visually and take the result into a project and Figma. Its inspector separates four layers:

- **Context:** the stage's theme and density, and later its zoom. Density belongs to the context, never to a component's props.
- **Instance:** props, slots, state and forced visual states. They become the JSX and the spec: usage, not configuration.
- **Component:** the token each part binds to, by rule. The workbench shows it today, and will change it with component entries in the token override file ([ADR 0045](adr/0045-component-customization.md)).
- **Global:** theme and density tokens, in the token override file ([ADR 0039](adr/0039-project-token-overrides.md)).

This milestone is not Studio ([COMMERCIAL.md](COMMERCIAL.md#hypotheses)). It adds no saved projects, accounts or product surface, and its gate stays the round trip below.

Customizing works like this:

- **Provenance.** Every value says where it comes from: the Engine's default, a project override from an imported file, or an unsaved draft.
- **Reset.** A value can be reset on its own, for a component, for a layer, or all at once.
- **Export is Engine configuration only:** `engine.tokens.json`, with global overrides and component entries. Generated CSS is shown as derived output, because CSS alone never reaches the manifest, Figma or agents.
- The token editor moves into the workbench.
- This milestone decides whether a workbench's configuration goes into the URL, so it can be shared.
- A numeric field comes with it if the gap log still asks for one.

**Component customization is decided first, in its own ADR, before Milestone 9 starts.** [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md) adds component-level tokens only when a real customization need appears, and this is that need. Two options lead:

- **A component token layer**, such as `button.primary.bg` aliasing `color.action.primary.bg`. Every design binds to it, and Figma gets it as variables. It's the common pattern, and it multiplies tokens and Figma variables.
- **Component entries in the token override file**, which point one component's binding at another token or a project primitive. `engine generate` resolves them into the project's CSS and manifest, so Figma follows. It reuses ADR 0039's file and pipeline, and adds no layer.

The first would change every design, so it's decided before Milestone 9 adds more designs. It's a foundational model decision. Whichever option it takes, the ADR covers:

- how a design's token bindings are customized, and which value wins when the Engine's default, a global override and a component override meet;
- variants and states: whether a customization applies to a rule, a variant, a state or every case;
- theme and density: customizations per mode, as global overrides are;
- validation that fails closed, as ADR 0039's check does;
- stable identity, so that Figma variables and nodes survive renames;
- Figma synchronization, in place;
- discovery by agents, through the manifest, the agent index and the MCP server;
- definition sets from third parties: blocks, a project's own components and Pro.

It adds no component token for every CSS property. A customization point exists where a demonstrated need asks for it.

**The gate is a round trip,** extending `pnpm block:check`, which already proves the token override loop in a clean project:

1. Customize global and component values in the workbench.
2. Export the Engine configuration.
3. Apply it with `engine generate` to a consumer fixture outside the workspace.
4. The fixture's rendered components match the workbench's preview, value for value.
5. Importing the configuration back into the workbench gives the same effective values.
6. The Figma plan, the project manifest and the MCP server's answers show the same values.

Forced visual states and the stage context are preview-only. They never reach the JSX, the spec or the exported configuration, and a test proves it.

## Milestone 11: shared state, layout composition and functional specs

The first reactive capabilities ([ADR 0035](adr/0035-reactive-runtime.md)), in an ADR of their own. It covers state ownership, scope, typed references, event bindings, validation and predictable updates. It stays inside ADR 0035's boundaries: no code, no expressions and no templates, so specs never become a programming language.

- **A layout container in specs.** It needs content slots that accept any component, which means a new manifest version (ADR 0035's evidence).
- **State shared between nodes:** a spec's Button opens a Dialog, and a submit reads what an Input holds.
- **An agent playground.** The site's spec demo becomes a spec in the bottom panel, rendered on the stage, with its actions in the log.

The layout container and state shared between nodes come first, and the agent playground follows. The milestone stops there: catalog data, incremental updates and protocol adapters stay deferred until a consumer asks for them (ADR 0035).

Milestones 10 and 11 don't depend on each other. If layouts that agents build become more urgent than the workbench, Milestone 11 can come first.

## Milestone 12: navigation at scale and advanced application patterns

- **Tree,** for the token hierarchy and layers. The site's navigation stays lists of links.
- **A command palette,** built from Combobox and Dialog, and search.
- **Virtualization,** for long lists such as the token page.
- **Then, each when evidence asks:**
  - Data Grid;
  - an agent bridge that lets agents read and operate mounted components through their contracts' state and events, under the action rules of [ADR 0031](adr/0031-action-provenance-and-binding.md);
  - docking;
  - whether a workspace template becomes a free block or stays Pro's.

A simple filter in the sidebar doesn't have to wait for this milestone. It can come earlier, as site-local code, once the growing component list shows the need in the gap log.

Milestone 13 comes before this one in the order of work ([Next](#next)), and its gap log is evidence for the items above.

## Milestone 13: a data reference application

A second consumer of the Engine: a small, data-dense application with data and workflows of its own, tied to no industry or client. It uses the public entry points only, as the site does ([ADR 0038](adr/0038-reference-application.md)). The site is a documentation tool, so its gap log will never ask for a table. An application that explores data will.

- **It validates the Engine,** as a realistic application that is useful on its own. It is never weakened to give Pro a reason to exist ([COMMERCIAL.md](COMMERCIAL.md#the-reference-application-and-the-first-pro-product)).
- **Its primitives come through the gap log,** as the site's do, and none is listed in advance. A table comes as far as the application needs one, not as a data grid framework. Data Grid stays in Milestone 12, when evidence asks.
- **Its own ADR decides** where it lives, what it shows and its acceptance criteria.
- **Its number isn't its place in the order.** It follows Milestone 10 and Milestone 11's layout container, and comes before Milestone 12. It is numbered 13 because other records cite Milestones 10 to 12 by number.

When it's done, [the gate](COMMERCIAL.md#the-gate) for substantial Pro work is reviewed.

## Alongside the milestones

- **Commercial discovery.** Feedback from outside developers, demonstrations, conversations with possible customers and interest collected by email, with no forms, analytics or backend. Exploring Pro concepts is part of it. Substantial Pro work, commercial infrastructure and a release wait for [the gate](COMMERCIAL.md#the-gate).
- **Browser support.** Decide whether the browser policy, Baseline newly available with no polyfills ([ADR 0023](adr/0023-interaction-architecture.md)), holds for enterprise teams, before the Engine is offered to them.
- **Agents.**
  - Ship `llms.txt` and per-component Markdown inside `@uiuxengine/react`, so an agent finds them in `node_modules`.
  - Give the installation guide a snippet for a project's `AGENTS.md`.
  - Prompt text generated from `describeRuntime` waits for the gap log.
- **Figma.**
  - Component set descriptions carry the import and an example in JSX, taken from the agent index, so Figma's MCP server gives agents Engine code.
  - Variables already carry their CSS names as code syntax.
- **Before 1.0.**
  - Drop the token deprecation window: the CSS aliases generated from rename records ([ADR 0012](adr/0012-rename-identity.md)). Breaking changes need no migration before 1.0 ([ADR 0009](adr/0009-version-policy.md)).
  - Identity keys stay, because they keep Figma variables and instances through renames.

The [landscape review](reviews/landscape-2026-12.md) compares the Engine with the tools these ideas come from.

## Capabilities

The work after 0.3.0 is organized by what it lets people and agents do, not by component. A capability is done when it works in React, CSS, Figma, specs and agent discovery, or when its ADR says which of them it leaves out and why.

| Capability                           | What it covers                                                                                                                                                                               | Status                                                                                                                                                                                                                      |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trustworthy runtime state            | Every lifecycle transition of held state defined and tested ([ADR 0030](adr/0030-runtime-state-lifecycle.md))                                                                                | Released in 0.4.0, with the outcome observer and the stricter payload fit                                                                                                                                                   |
| Attributable actions                 | A spec has an author, and an agent's spec binds only what the agent may call ([ADR 0031](adr/0031-action-provenance-and-binding.md))                                                         | Released in 0.4.0                                                                                                                                                                                                           |
| Safe links in specs                  | Link and LinkButton, and specs that name a destination the host registers, never a URL ([ADR 0050](adr/0050-link.md))                                                                        | Built in Milestone 9, for 0.6.0                                                                                                                                                                                             |
| Composite navigation with real focus | Menu and MenuItem ([ADR 0032](adr/0032-menu.md)), then Tabs, Toolbar and submenus                                                                                                            | Menu released in 0.4.0, in specs. Tabs and Toolbar built in Milestone 9, for 0.6.0, outside specs. Submenus deferred                                                                                                        |
| Editable values and labelled fields  | Input and Field ([ADR 0033](adr/0033-input-and-field.md))                                                                                                                                    | Released in 0.4.0, in specs                                                                                                                                                                                                 |
| Modal interaction                    | Dialog ([ADR 0034](adr/0034-dialog.md))                                                                                                                                                      | Released in 0.4.0. Out of specs by its contract ([ADR 0036](adr/0036-spec-eligibility.md))                                                                                                                                  |
| Project themes                       | A token override file that changes theme and density for a project's CSS, manifest and Figma ([ADR 0039](adr/0039-project-token-overrides.md)), edited on uiuxengine.com                     | Released in 0.5.2. New modes deferred                                                                                                                                                                                       |
| Component customization              | Customizing a component and the theme visually, with provenance, reset and export as Engine configuration that reaches React, Figma and agents                                               | Milestone 10, after its ADR                                                                                                                                                                                                 |
| Reactive runtime                     | State shared between nodes, authoritative state, outcomes, catalog data, incremental updates, then protocol adapters (AG-UI, A2UI) where they fit ([ADR 0035](adr/0035-reactive-runtime.md)) | Boundaries proposed and reviewed at Checkpoint D. State shared between nodes and a layout container in Milestone 11, in its own ADR. Catalog data, incremental updates and protocol adapters deferred until a consumer asks |
| Shell components                     | Checkbox, a segmented control, Tabs, Toolbar, Splitter, Link and LinkButton, Tooltip if the site needs it, then Combobox                                                                     | Built in Milestone 9, for 0.6.0. Tooltip, Switch and a toggle Button deferred. Combobox with the command palette in Milestone 12                                                                                            |
| Density and scale                    | Virtualization, Tree, Data Grid, a command palette and dockable panels                                                                                                                       | Milestone 12, and what Milestone 13's application asks for through its gap log. Resizable panels came with Splitter in Milestone 9, and docking waits for evidence                                                          |
| Agent operation                      | Agents reading and operating mounted components through their contracts' state and events, under the same authorization as actions                                                           | Not started. Considered after Milestone 12                                                                                                                                                                                  |
| Pro                                  | A small number of high-value blocks with Figma counterparts, in the same format with `access: "pro"`, from a separate registry ([COMMERCIAL.md](COMMERCIAL.md))                              | Not started. Discovery and exploring concepts run alongside the milestones. Substantial work, commercial infrastructure and a release wait for [the gate](COMMERCIAL.md#the-gate). Cloud comes only when there is demand    |

Screen reader passes still owed: Select has passed with VoiceOver and Safari, but not NVDA. Menu, Input, Field, Dialog and the site's shell have automated accessibility checks in three engines, but no full pass with VoiceOver or NVDA yet. A spot check of the shell with VoiceOver and Safari found no defects. Each has a script and a results table in its ADR: [Menu](adr/0032-menu.md#screen-reader-pass), [Input and Field](adr/0033-input-and-field.md#screen-reader-pass) and [Dialog](adr/0034-dialog.md#screen-reader-pass), as does [the site's shell](adr/0044-application-shell.md#screen-reader-pass). So do Milestone 9's components, none of them tested yet: [Checkbox](adr/0047-checkbox.md#screen-reader-pass), [the segmented control, Tabs and Toolbar](adr/0048-composite-navigation.md#screen-reader-pass), [Splitter](adr/0049-splitter.md#screen-reader-pass) and [Link and LinkButton](adr/0050-link.md#screen-reader-pass). No component has been tested with a mobile screen reader.

## Next

1. **Releasing Milestone 9** as one version, 0.6.0, after each group's Figma self-test, through a pull request, CI, the tag and the verify job ([RELEASING.md](RELEASING.md)).
2. **The screen reader passes** listed above, with VoiceOver and NVDA, for Menu, Input, Field, Dialog, the shell and Milestone 9's components.
3. **Milestone 10,** which builds component customization as entries in the token override file ([ADR 0045](adr/0045-component-customization.md)), and **Milestone 11,** starting with its layout container, in either order.
4. **Milestone 13,** the data reference application, once Milestone 10 and the layout container are in, then a review of [the gate](COMMERCIAL.md#the-gate).
5. **Milestone 12,** each item when a gap log asks for it, the application's included.

Commercial discovery runs alongside all of them.

New components come from the gap log, not to fill out the catalogue ([ADR 0038](adr/0038-reference-application.md)).

A behavior hook becomes public when an independently distributed component or block needs it ([ADR 0032](adr/0032-menu.md)).

## Not now

Authentication, billing, licensing servers, private registries, deployment, bidirectional Figma sync, and changes to UI/UX Icons. For the site: a single-page app, docking, a general workspace abstraction and new packages, until the gap log shows the need.
