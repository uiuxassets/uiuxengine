# Architecture

Status markers: **Implemented**, **Planned**, **Experimental**.

## Data flow

```mermaid
flowchart TD
  Tokens["@uiuxengine/tokens"] --> Components["@uiuxengine/components"]
  Core["@uiuxengine/core"] --> Components
  Components -->|generates| Css["components.css"]
  Components -->|generates| Manifest["uiuxengine.manifest.json"]
  ReactPkg["@uiuxengine/react"] --> Components
  ReactPkg --> Icons["@uiuxicons/react"]
  Css --> ReactPkg
  Blocks["registry/blocks"] -->|generates| Items["registry items, agents.json, llms.txt"]
  Items -->|pnpm release version| Snapshots["registry/releases/version"]
  Snapshots --> Site["apps/site: uiuxengine.com and /r/"]
  Components --> Site
  Snapshots -->|uiuxengine add| Project["a project: Engine, installed blocks, own sets"]
  Components --> Project
  Cli["@uiuxengine/cli"] -->|uiuxengine generate| ProjectManifest["the project's manifest and CSS"]
  Project --> Cli
  TokenFile["uiuxengine.tokens.json"] -->|overrides| Cli
  Site -->|token editor exports| TokenFile
  Manifest --> Figma["@uiuxengine/figma"]
  ProjectManifest -->|uiuxengine figma| Figma
  Figma -->|plans for| Plugin["a Figma plugin"]
  ProjectManifest --> Mcp["@uiuxengine/mcp"]
  Items --> Mcp
  ReactPkg --> Runtime["spec renderer"]
```

The definitions are the source of truth. Generated artifacts (`generated/` folders) are committed so that every design change is visible in code review, and a test fails when they are out of date.

## Packages (Implemented)

| Package                  | Responsibility                                                                                                                | May depend on                                                               |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `@uiuxengine/tokens`     | Token sources (DTCG shape), color modes, the theme, densities, CSS and DTCG emitters, contrast pairs, project token overrides | nothing                                                                     |
| `@uiuxengine/core`       | Contract model, design model, CSS emitter, manifest, spec validation, icon references, behavior logic                         | `tokens` (types and data)                                                   |
| `@uiuxengine/components` | Component definitions (contract + design), generated CSS, platform CSS, the manifest build                                    | `core`, `tokens`                                                            |
| `@uiuxengine/react`      | React components and behavior bindings, icon resolution (UI/UX Icons by default), spec renderer, action registry              | `components`, `core`, `tokens`, `@uiuxicons/react`, `react`                 |
| `@uiuxengine/cli`        | `uiuxengine add`, `upgrade`, `generate` and `figma`; registry items, lockfile, agent index                                    | `components`, `core`, `tokens`, `@uiuxicons/core`                           |
| `@uiuxengine/mcp`        | Read-only MCP server over a project's definitions, lockfile and registry                                                      | `cli`, `components`, `core`, `@uiuxicons/core`, `@modelcontextprotocol/sdk` |

Published but unstable:

- `@uiuxengine/figma` (`packages/figma`): the Figma planner. It turns a manifest into the state a Figma file should have, compares it with a file's state, and holds the types a plugin reads a file into. It depends on `core` only and makes no Figma API call, and its API can change in any release. Its `/testing` entry point holds the fixtures as generated data, for a plugin's self-test ([ADR 0052](adr/0052-figma-planner-package.md)). **Implemented**

Private, not published:

- `@uiuxengine/fixtures` (`packages/fixtures`): test-only definitions that exercise the model through the conformance suites. They never ship. **Implemented**
- `@uiuxengine/registry` (`registry/`): blocks as source, the registry `pnpm generate` writes from them, and a snapshot of it per release in `registry/releases/`. Projects install its items with the CLI; it is never published as a package. **Implemented**
- `apps/site` (`@uiuxengine/site`): uiuxengine.com, static HTML built from the definitions, the guides and the snapshots ([ADR 0021](adr/0021-site.md)). It uses the packages through their public entry points and installs its blocks with the CLI, like any project. It is also the Engine's reference application ([ADR 0038](adr/0038-reference-application.md)): every component and block page has a workbench generated from the definitions, the token page has an editor that exports a project's token override file, and what it has to work around goes into the [gap log](GAPS.md). **Implemented**
- `apps/playground`: Vite app that shows every registered component in every axis combination and state. **Implemented**

## Component lists (Implemented)

`components` in `@uiuxengine/components` is the one list of definitions, and this table is the one inventory of it that other docs point to:

| Component        | Id                       | In specs                                                                                 |
| ---------------- | ------------------------ | ---------------------------------------------------------------------------------------- |
| Button           | `uiux.button`            | Yes                                                                                      |
| Input            | `uiux.input`             | Yes                                                                                      |
| MenuItem         | `uiux.menu-item`         | Yes                                                                                      |
| Menu             | `uiux.menu`              | Yes                                                                                      |
| Option           | `uiux.option`            | Yes                                                                                      |
| Select           | `uiux.select`            | Yes                                                                                      |
| Checkbox         | `uiux.checkbox`          | Yes                                                                                      |
| Segment          | `uiux.segment`           | Yes                                                                                      |
| SegmentedControl | `uiux.segmented-control` | Yes                                                                                      |
| Tab              | `uiux.tab`               | No: its contract sets `specs: false` ([ADR 0048](adr/0048-composite-navigation.md))      |
| TabList          | `uiux.tab-list`          | No: its contract sets `specs: false` ([ADR 0048](adr/0048-composite-navigation.md))      |
| Field            | `uiux.field`             | Yes                                                                                      |
| Toolbar          | `uiux.toolbar`           | Yes                                                                                      |
| TabPanel         | `uiux.tab-panel`         | No: its contract sets `specs: false` ([ADR 0048](adr/0048-composite-navigation.md))      |
| Dialog           | `uiux.dialog`            | Yes, opened by a person's action ([ADR 0063](adr/0063-shared-state.md#dialogs-in-specs)) |
| Splitter         | `uiux.splitter`          | No: its contract sets `specs: false` ([ADR 0049](adr/0049-splitter.md))                  |
| Link             | `uiux.link`              | Yes, with destinations the host registers ([ADR 0050](adr/0050-link.md))                 |
| LinkButton       | `uiux.link-button`       | Yes, with destinations the host registers ([ADR 0050](adr/0050-link.md))                 |
| Badge            | `uiux.badge`             | Yes                                                                                      |
| Heading          | `uiux.heading`           | Yes                                                                                      |
| Text             | `uiux.text`              | Yes                                                                                      |
| Stack            | `uiux.stack`             | Yes                                                                                      |
| Textarea         | `uiux.textarea`          | Yes                                                                                      |
| Disclosure       | `uiux.disclosure`        | Yes                                                                                      |
| CodeBlock        | `uiux.code-block`        | Yes                                                                                      |
| DocumentTab      | `uiux.document-tab`      | No: its contract sets `specs: false` ([ADR 0067](adr/0067-document-tabs.md))             |
| DocumentTabList  | `uiux.document-tab-list` | No: its contract sets `specs: false` ([ADR 0067](adr/0067-document-tabs.md))             |
| Nav              | `uiux.nav`               | Yes                                                                                      |
| NavGroup         | `uiux.nav-group`         | Yes                                                                                      |
| NavItem          | `uiux.nav-item`          | Yes, with destinations the host registers ([ADR 0068](adr/0068-application-parts.md))    |
| Panel            | `uiux.panel`             | Yes                                                                                      |
| Bar              | `uiux.bar`               | Yes                                                                                      |
| Tooltip          | `uiux.tooltip`           | No: a control in a spec states its own name ([ADR 0068](adr/0068-application-parts.md))  |
| Popover          | `uiux.popover`           | No: its contract sets `specs: false` ([ADR 0070](adr/0070-popover-and-search.md))        |
| SearchField      | `uiux.search-field`      | No: its contract sets `specs: false` ([ADR 0070](adr/0070-popover-and-search.md))        |
| SearchList       | `uiux.search-list`       | No: its contract sets `specs: false` ([ADR 0070](adr/0070-popover-and-search.md))        |
| SearchItem       | `uiux.search-item`       | No: its contract sets `specs: false` ([ADR 0070](adr/0070-popover-and-search.md))        |

The registry's one block, the Empty State (`uiux.empty-state`), is a definition set of its own and isn't in this list ([ADR 0016](adr/0016-blocks.md)).

A contract with `specs: false` is kept out of specs, and `inSpecs(contract)` in core is the one check every spec consumer uses. The manifest, `components.css` (generated CSS plus platform CSS for every component) and the Figma sync are built from it. `reactComponents` in `@uiuxengine/react` pairs each contract with its React component; the spec renderer and `describeRuntime` read it, and a test fails when the two lists differ. `previewCases` (core) expands a definition into every axis combination and state, which the playground, the conformance suites and design tools share.

### Boundary rules

- `core`, `tokens` and `components` are pure TypeScript with no DOM, React, Figma or icon-library dependency. A test enforces this.
- Contracts, design definitions and tokens are pure data. They must survive `JSON.parse(JSON.stringify(x))` unchanged.
- Renderers (React today) interpret definitions. They never redefine props, variants or styles.
- `tokens`, `core`, `components` and `react` depend on neither the CLI nor the MCP server, and no package depends on the registry. Blocks, fixtures and the site import only public entry points, the ones in `scripts/api-surface.txt`, as a third party or Pro would. Tests enforce all three.
- Packages are split only when a responsibility is clear. Separate `runtime` and `agent` packages are **Planned**, not created.

## Interaction (Implemented)

State has three owners ([ADR 0023](adr/0023-interaction-architecture.md)). Application state, such as a Select's value, belongs to the host, which passes it as props and hears about changes through events. Behavioral state, such as whether the list is open and which option is active, belongs to the component, and `open` is controllable. Visual state, the design's `states`, follows the other two, and forcing it in a preview changes looks only.

The work is split in three layers. Pure behavior logic in core (collections, selection, navigation, typeahead and the keyboard contracts) runs without a DOM. React bindings in `@uiuxengine/react` connect it to elements and stay internal until an independently distributed component or block needs them ([ADR 0032](adr/0032-menu.md)). The browser does the rest: the top layer, light dismissal, Escape and placement through the Popover API and CSS anchor positioning, `:focus-visible`, and button activation. A definition never names a platform feature; each projection chooses how to deliver its intent.

Composites and panels use the same layers ([ADR 0048](adr/0048-composite-navigation.md), [ADR 0049](adr/0049-splitter.md)). In core, a composite policy combines navigation, focus, selection and activation, so Tabs and Toolbar share their keyboard logic. A contract relates an element to one its host owns with `semantics.host`, as a Tab controls its TabPanel, names the prop that is its `aria-orientation`, and gives a `number` state its ARIA values with `semantics.range`. A number state has no bounds of its own: the Splitter clamps and steps its value with core's helpers.

### Browser support

The Engine supports the browsers in which every feature it uses is Baseline newly available on the release date: the current Chrome, Edge, Firefox and Safari, on desktop and mobile. There are no polyfills and no fallback code paths. A browser outside the policy degrades through CSS only, as a Select's list opens centred without anchor positioning. Browser tests run in Chromium, Firefox and WebKit, and each release's changelog names the newest feature it relies on.

## Source and build

- ESM only. Strict TypeScript. Source files import each other with `.ts` extensions, which `tsc` rewrites to `.js`.
- Each package exports a `@uiuxengine/source` condition that points at `src/`. The workspace (TypeScript, Vite, Vitest and Node scripts) resolves that condition, so nothing needs to be built during development.
- `pnpm generate` writes generated artifacts, including `ENGINE_VERSION` from `package.json`, then the site's CSS and manifest with `uiuxengine generate`, as a project would. `pnpm build` compiles packages to `dist/`. `pnpm pack:check` proves the packed packages install and work in a project outside the workspace, and `pnpm block:check` proves the Empty State through the CLI, generation, rendering, MCP, the Figma bundle and an upgrade, and a token override file through generation and a Figma plan, in one ([DISTRIBUTION.md](DISTRIBUTION.md#checked-outside-the-workspace)).
- All published packages share one version. See [ADR 0009](adr/0009-version-policy.md).

## The manifest (Implemented)

`packages/components/generated/uiuxengine.manifest.json` contains:

- token collections and modes, with aliases and literal values;
- icon defaults (variant and weight) and the icons referenced by designs;
- each component's contract, design definition, JSON Schema and content hash.

The Figma planner, the spec runtime and agents read this file. It contains no executable code.

A project's manifest, which `uiuxengine generate` writes, adds its blocks and own sets, and applies its token override file ([ADR 0039](adr/0039-project-token-overrides.md)): overridden tokens carry the project's values, with the Engine's in `defaults`, and the project's primitives are a collection of their own. `manifestVersion` is 5: contracts can hold `requires` constraints, which a reader has to know to plan the right variants ([ADR 0040](adr/0040-absence-in-figma.md)).

## Figma sync (Implemented)

One-way sync from the manifest to a Figma file, triggered explicitly in a plugin. Every generated variable and node stores its Engine id and the state last applied to it. Sync compares three states: the manifest, the last applied state and what is in the file now. It updates nodes in place, preserves instances and overrides, and reports manual edits as conflicts instead of overwriting them. The plugin has no migrations: a change to how sets are built shows as updates, additions and obsolete objects in the preview, as the focus ring toggle would now ([ADR 0029](adr/0029-figma-variant-budget.md)). A project's token overrides update the Engine's variables in place, by Engine id, and its primitives become a collection hidden from publishing, as the Engine's are. Removing an override is an update back to the Engine's value, and a removed primitive is reported obsolete. The planner, `@uiuxengine/figma`, is pure and unit-tested here. The layer that applies a plan through the Figma API is part of the official plugin, which comes with Pro ([ADR 0051](adr/0051-license-and-commercial-boundaries.md#figma)). See [COMPONENT-MODEL.md](COMPONENT-MODEL.md#figma-mapping).

## Runtime (Implemented)

- `validateSpec` (core) checks a declarative spec against an approved registry of components, icons and actions, and fails closed. `toSpecSchema` exports the same rules as JSON Schema. A spec counts every node toward `maxNodes`, 500 by default, options included.
- `SpecRenderer` (`@uiuxengine/react/runtime`) renders only validated specs, with the same production components.
- A spec node has an identity: its parent's, its slot, and its `key` or else its position. The runtime holds each node's controllable state, such as a Select's value, from the node's `state`. Held state survives spec replacement while the identity and the component stay the same, is replaced only when a new spec gives a different value, and is disposed when the node goes ([ADR 0028](adr/0028-runtime-state-and-actions.md)). A spec that fails validation changes no held state. Held state lives as long as the mounted renderer, so a host that changes user or workspace remounts it with a new `key` ([ADR 0030](adr/0030-runtime-state-lifecycle.md)).
- `createActionRegistry` holds the host's actions, each with an optional payload schema. Human interactions and agent dispatches reach the same handler. Authorization is checked first: agents can call only actions marked `allowAgent`, and a valid payload grants nothing. Every payload is then validated against the action's schema, whatever its source, and an action without a schema takes none. `validateSpec` checks that an event's payload fits the action it's bound to. Value bounds, such as a number's `min` and `max` or a text's `maxLength`, are checked only at dispatch. An action receives only the fields its event declares, never fields of a DOM or React event.
- A spec has an author, `"agent"` unless the host passes `author="host"` to `SpecRenderer` ([ADR 0031](adr/0031-action-provenance-and-binding.md)). An agent's spec can bind only `allowAgent` actions, and a forbidden action is reported as unknown, the same as a missing one. `specRegistry` (core) builds the registry `validateSpec` reads from components, icons, actions and the author, the same way for the renderer, the MCP server and tests.
- `createDestinationRegistry` holds the places a spec's links may go, by name, each with an `href` and `allowAgent` ([ADR 0050](adr/0050-link.md)). A spec names a destination and never gives a URL; an agent's names only `allowAgent` ones, and a forbidden one is reported as unknown. `SpecRenderer` resolves the name again at render, and leaves out an `href` whose destination is gone. `describeRuntime` lists the author's destinations without their URLs.
- `onActionOutcome` on `SpecRenderer` hears how every dispatch it makes settles, numbered in dispatch order and with the node that caused it. Without it, a failed dispatch is logged in development ([ADR 0030](adr/0030-runtime-state-lifecycle.md)).
- `markNodes` on `SpecRenderer` puts each keyed node's `key` on its root element as `data-uiux-node`, so a host can find what a node rendered ([ADR 0071](adr/0071-node-markers.md)).
- `describeRuntime` tells an agent what it may use: components with their schemas, events with their payloads and controllable state, the actions its author may bind with their payloads, the destinations it may name, icons and the spec schema.

## Blocks and the CLI (Implemented)

A block is a definition plus React source that a project copies and owns ([ADR 0016](adr/0016-blocks.md)). `pnpm generate` writes a registry item per block, with its files, dependencies, Engine range, content hash, license and access ([ADR 0017](adr/0017-registry-items.md)). The CLI installs items, records them in `uiuxengine.lock.json`, upgrades them three ways, and generates the project's manifest and CSS from the Engine, the installed blocks and the project's own definition sets. The Figma plugin syncs that manifest, from a bundle file or a localhost server. See [DISTRIBUTION.md](DISTRIBUTION.md).

## Releases and the site (Implemented)

A release is a commit tagged `v<version>` ([ADR 0019](adr/0019-releases.md), [RELEASING.md](RELEASING.md)). `pnpm release version` sets the version, regenerates, records the identity baseline and writes the registry snapshot ([ADR 0020](adr/0020-registry-snapshots.md)). The tag runs every check, publishes the seven packages from tarballs that `pack:check` and `block:check` have just proven. A maintainer then deploys uiuxengine.com ([ADR 0054](adr/0054-site-on-cloudflare.md)), which serves each snapshot at `/r/v/<version>/` and the latest at `/r/`. The CLI reads the snapshot of the project's Engine version by default. Between releases, the site is deployed from `main` only while `packages/` and `registry/` match the latest release tag.

## Agents (Implemented)

The agent index and `llms.txt` are derived from the manifest and registry items: ids, schemas, events and their payloads, controllable state, guidelines, example specs and install commands. `llms.txt` and the MCP server add the guide for whole screens, which is data in `@uiuxengine/components` ([ADR 0072](adr/0072-screen-guide.md)). uiuxengine.com serves the index with each snapshot. `@uiuxengine/mcp` serves the same over stdio, read-only, and tells installed definitions from those only the registry has. See [ADR 0018](adr/0018-agent-access.md).
