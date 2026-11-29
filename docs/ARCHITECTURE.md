# Architecture

Status markers: **Implemented**, **Planned**, **Experimental**.

## Data flow

```mermaid
flowchart TD
  Tokens["@uiuxengine/tokens"] --> Components["@uiuxengine/components"]
  Core["@uiuxengine/core"] --> Components
  Components -->|generates| Css["components.css"]
  Components -->|generates| Manifest["engine.manifest.json"]
  ReactPkg["@uiuxengine/react"] --> Components
  ReactPkg --> Icons["@uiuxicons/react"]
  Css --> ReactPkg
  Blocks["registry/blocks"] -->|generates| Items["registry items, agents.json, llms.txt"]
  Items -->|pnpm release version| Snapshots["registry/releases/version"]
  Snapshots --> Site["apps/site: uiuxengine.com and /r/"]
  Components --> Site
  Snapshots -->|engine add| Project["a project: Engine, installed blocks, own sets"]
  Components --> Project
  Cli["@uiuxengine/cli"] -->|engine generate| ProjectManifest["the project's manifest and CSS"]
  Project --> Cli
  Manifest --> Figma["apps/figma-plugin"]
  ProjectManifest -->|engine figma| Figma
  ProjectManifest --> Mcp["@uiuxengine/mcp"]
  Items --> Mcp
  ReactPkg --> Runtime["spec renderer"]
```

The definitions are the source of truth. Generated artifacts (`generated/` folders) are committed so that every design change is visible in code review, and a test fails when they are out of date.

## Packages (Implemented)

| Package                  | Responsibility                                                                                                   | May depend on                                                 |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `@uiuxengine/tokens`     | Token sources (DTCG shape), themes, density modes, CSS and DTCG emitters                                         | nothing                                                       |
| `@uiuxengine/core`       | Contract model, design model, CSS emitter, manifest, spec validation, icon references, behavior logic            | `tokens` (types and data)                                     |
| `@uiuxengine/components` | Component definitions (contract + design), generated CSS, platform CSS, the manifest build                       | `core`, `tokens`                                              |
| `@uiuxengine/react`      | React components and behavior bindings, icon resolution (UI/UX Icons by default), spec renderer, action registry | `components`, `core`, `tokens`, `@uiuxicons/react`, `react`   |
| `@uiuxengine/cli`        | `engine add`, `upgrade`, `generate` and `figma`; registry items, lockfile, agent index                           | `components`, `core`, `tokens`, `@uiuxicons/core`             |
| `@uiuxengine/mcp`        | Read-only MCP server over a project's definitions, lockfile and registry                                         | `cli`, `core`, `@uiuxicons/core`, `@modelcontextprotocol/sdk` |

Private, not published:

- `@uiuxengine/fixtures` (`packages/fixtures`): test-only definitions that exercise the model through the conformance suites. They never ship. **Implemented**
- `@uiuxengine/registry` (`registry/`): blocks as source, the registry `pnpm generate` writes from them, and a snapshot of it per release in `registry/releases/`. Projects install its items with the CLI; it is never published as a package. **Implemented**
- `apps/site` (`@uiuxengine/site`): uiuxengine.com, static HTML built from the definitions, the guides and the snapshots ([ADR 0021](adr/0021-site.md)). It uses the packages through their public entry points and installs its blocks with the CLI, like any project. **Implemented**
- `apps/playground`: Vite app that shows every registered component in every axis combination and state. **Implemented**
- `apps/figma-plugin`: Figma plugin that syncs the manifest into a Figma file. **Implemented**

## Component lists (Implemented)

`components` in `@uiuxengine/components` is the one list of definitions: Button, Select and Option. The manifest, `components.css` (generated CSS plus platform CSS for every component) and the Figma sync are built from it. `reactComponents` in `@uiuxengine/react` pairs each contract with its React component; the spec renderer and `describeRuntime` read it, and a test fails when the two lists differ. `previewCases` (core) expands a definition into every axis combination and state, which the playground, the conformance suites and design tools share.

### Boundary rules

- `core`, `tokens` and `components` are pure TypeScript with no DOM, React, Figma or icon-library dependency. A test enforces this.
- Contracts, design definitions and tokens are pure data. They must survive `JSON.parse(JSON.stringify(x))` unchanged.
- Renderers (React today) interpret definitions. They never redefine props, variants or styles.
- `tokens`, `core`, `components` and `react` depend on neither the CLI nor the MCP server, and no package depends on the registry. Blocks, fixtures and the site import only public entry points, the ones in `scripts/api-surface.txt`, as a third party or Engine Pro would. Tests enforce all three.
- Packages are split only when a responsibility is clear. Separate `runtime`, `figma` and `agent` packages are **Planned**, not created.

## Interaction (Implemented)

State has three owners ([ADR 0023](adr/0023-interaction-architecture.md)). Application state, such as a Select's value, belongs to the host, which passes it as props and hears about changes through events. Behavioral state, such as whether the list is open and which option is active, belongs to the component, and `open` is controllable. Visual state, the design's `states`, follows the other two, and forcing it in a preview changes looks only.

The work is split in three layers. Pure behavior logic in core (collections, selection, navigation, typeahead and the keyboard contracts) runs without a DOM. React bindings in `@uiuxengine/react` connect it to elements and stay internal until a second shipped component uses them. The browser does the rest: the top layer, light dismissal, Escape and placement through the Popover API and CSS anchor positioning, `:focus-visible`, and button activation. A definition never names a platform feature; each projection chooses how to deliver its intent.

### Browser support

The Engine supports the browsers in which every feature it uses is Baseline newly available on the release date: the current Chrome, Edge, Firefox and Safari, on desktop and mobile. There are no polyfills and no fallback code paths. A browser outside the policy degrades through CSS only, as a Select's list opens centred without anchor positioning. Browser tests run in Chromium, Firefox and WebKit, and each release's changelog names the newest feature it relies on.

## Source and build

- ESM only. Strict TypeScript. Source files import each other with `.ts` extensions, which `tsc` rewrites to `.js`.
- Each package exports a `@uiuxengine/source` condition that points at `src/`. The workspace (TypeScript, Vite, Vitest and Node scripts) resolves that condition, so nothing needs to be built during development.
- `pnpm generate` writes generated artifacts, including `ENGINE_VERSION` from `package.json`. `pnpm build` compiles packages to `dist/`. `pnpm pack:check` proves the packed packages install and work in a project outside the workspace, and `pnpm block:check` proves the Empty State through the CLI, generation, rendering, MCP, the Figma bundle and an upgrade in one ([DISTRIBUTION.md](DISTRIBUTION.md#checked-outside-the-workspace)).
- All published packages share one version. See [ADR 0009](adr/0009-version-policy.md).

## The manifest (Implemented)

`packages/components/generated/engine.manifest.json` contains:

- token collections and modes, with aliases and literal values;
- icon defaults (style and weight) and the icons referenced by designs;
- each component's contract, design definition, JSON Schema and content hash.

The Figma plugin, the spec runtime and agents read this file. It contains no executable code.

## Figma sync (Implemented)

One-way sync from the manifest to a Figma file, triggered explicitly in a plugin. Every generated variable and node stores its Engine id and the state last applied to it. Sync compares three states: the manifest, the last applied state and what is in the file now. It updates nodes in place, preserves instances and overrides, and reports manual edits as conflicts instead of overwriting them. When a projection decision changes a set's shape, as the focus ring toggle did in 0.3.0 ([ADR 0029](adr/0029-figma-variant-budget.md)), the plugin migrates the set in place and lists the migration in the preview before applying it. The planner is pure and unit-tested; only a thin layer touches the Figma API. See [COMPONENT-MODEL.md](COMPONENT-MODEL.md#figma-mapping) and [apps/figma-plugin/README.md](../apps/figma-plugin/README.md).

## Runtime (Implemented)

- `validateSpec` (core) checks a declarative spec against an approved registry of components, icons and actions, and fails closed. `toSpecSchema` exports the same rules as JSON Schema. A spec counts every node toward `maxNodes`, 500 by default, options included.
- `SpecRenderer` (`@uiuxengine/react/runtime`) renders only validated specs, with the same production components.
- A spec node has an identity: its parent's, its slot, and its `key` or else its position. The runtime holds each node's controllable state, such as a Select's value, from the node's `state`. Held state survives spec replacement while the identity and the component stay the same, is replaced only when a new spec gives a different value, and is disposed when the node goes ([ADR 0028](adr/0028-runtime-state-and-actions.md)).
- `createActionRegistry` holds the host's actions, each with an optional payload schema. Human interactions and agent dispatches reach the same handler. Authorization is checked first: agents can call only actions marked `allowAgent`, and a valid payload grants nothing. Every payload is then validated against the action's schema, whatever its source, and an action without a schema takes none. `validateSpec` checks that an event's payload fits the action it's bound to.
- `describeRuntime` tells an agent what it may use: components with their schemas, events with their payloads and controllable state, actions with their payloads, icons and the spec schema.

## Blocks and the CLI (Implemented)

A block is a definition plus React source that a project copies and owns ([ADR 0016](adr/0016-blocks.md)). `pnpm generate` writes a registry item per block, with its files, dependencies, Engine range, content hash, license and access ([ADR 0017](adr/0017-registry-items.md)). The CLI installs items, records them in `engine.lock.json`, upgrades them three ways, and generates the project's manifest and CSS from the Engine, the installed blocks and the project's own definition sets. The Figma plugin syncs that manifest, from a bundle file or a localhost server. See [DISTRIBUTION.md](DISTRIBUTION.md).

## Releases and the site (Implemented)

A release is a commit tagged `v<version>` ([ADR 0019](adr/0019-releases.md), [RELEASING.md](RELEASING.md)). `pnpm release version` sets the version, regenerates, records the identity baseline and writes the registry snapshot ([ADR 0020](adr/0020-registry-snapshots.md)). The tag runs every check, publishes the six packages from tarballs that `pack:check` and `block:check` have just proven, and deploys uiuxengine.com, which serves each snapshot at `/r/v/<version>/` and the latest at `/r/`. The CLI reads the snapshot of the project's Engine version by default. Between releases, `main` deploys the site only while `packages/` and `registry/` match the latest release tag.

## Agents (Implemented)

The agent index and `llms.txt` are derived from the manifest and registry items: ids, schemas, events and their payloads, controllable state, guidelines, example specs and install commands, and uiuxengine.com serves them with each snapshot. `@uiuxengine/mcp` serves the same over stdio, read-only, and tells installed definitions from those only the registry has. See [ADR 0018](adr/0018-agent-access.md).
