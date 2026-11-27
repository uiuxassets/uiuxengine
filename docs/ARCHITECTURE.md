# Architecture

Status markers: **Implemented**, **Planned**, **Experimental**.

## Data flow

```mermaid
flowchart TD
  Tokens["@uiuxengine/tokens"] --> Components["@uiuxengine/components"]
  Core["@uiuxengine/core"] --> Components
  Components -->|generates| Css["button.css"]
  Components -->|generates| Manifest["engine.manifest.json"]
  ReactPkg["@uiuxengine/react"] --> Components
  ReactPkg --> Icons["@uiuxicons/react"]
  Css --> ReactPkg
  Manifest --> Figma["apps/figma-plugin"]
  Manifest --> Agents["agents and tools"]
  ReactPkg --> Runtime["spec renderer"]
```

The definitions are the source of truth. Generated artifacts (`generated/` folders) are committed so that every design change is visible in code review, and a test fails when they are out of date.

## Packages (Implemented)

| Package                  | Responsibility                                                                             | May depend on                                               |
| ------------------------ | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| `@uiuxengine/tokens`     | Token sources (DTCG shape), themes, density modes, CSS and DTCG emitters                   | nothing                                                     |
| `@uiuxengine/core`       | Contract model, design model, CSS emitter, manifest, spec validation, icon references      | `tokens` (types and data)                                   |
| `@uiuxengine/components` | Component definitions (contract + design), generated CSS, platform CSS, the manifest build | `core`, `tokens`                                            |
| `@uiuxengine/react`      | React components, icon resolution (UI/UX Icons by default), spec renderer, action registry | `components`, `core`, `tokens`, `@uiuxicons/react`, `react` |

Apps (private, not published):

- `apps/playground`: Vite app for developing and testing components. **Implemented**
- `apps/figma-plugin`: Figma plugin that syncs the manifest into a Figma file. **Implemented**

### Boundary rules

- `core`, `tokens` and `components` are pure TypeScript with no DOM, React, Figma or icon-library dependency. A test enforces this.
- Contracts, design definitions and tokens are pure data. They must survive `JSON.parse(JSON.stringify(x))` unchanged.
- Renderers (React today) interpret definitions. They never redefine props, variants or styles.
- Packages are split only when a responsibility is clear. `runtime`, `figma`, `agent`, `registry` and `cli` packages are **Planned**, not created.

## Source and build

- ESM only. Strict TypeScript. Source files import each other with `.ts` extensions, which `tsc` rewrites to `.js`.
- Each package exports a `@uiuxengine/source` condition that points at `src/`. The workspace (TypeScript, Vite, Vitest and Node scripts) resolves that condition, so nothing needs to be built during development.
- `pnpm generate` writes generated artifacts. `pnpm build` compiles packages to `dist/`.

## The manifest (Implemented)

`packages/components/generated/engine.manifest.json` contains:

- token collections and modes, with aliases and literal values;
- icon defaults (style and weight) and the icons referenced by designs;
- each component's contract, design definition, JSON Schema and content hash.

The Figma plugin, the spec runtime and agents read this file. It contains no executable code.

## Figma sync (Implemented)

One-way sync from the manifest to a Figma file, triggered explicitly in a plugin. Every generated variable and node stores its Engine id and the state last applied to it. Sync compares three states: the manifest, the last applied state and what is in the file now. It updates nodes in place, preserves instances and overrides, and reports manual edits as conflicts instead of overwriting them. The planner is pure and unit-tested; only a thin layer touches the Figma API. See [COMPONENT-MODEL.md](COMPONENT-MODEL.md#figma-mapping) and [apps/figma-plugin/README.md](../apps/figma-plugin/README.md).

## Runtime (Implemented, minimal)

- `validateSpec` (core) checks a declarative spec against an approved registry of components, icons and actions, and fails closed. `toSpecSchema` exports the same rules as JSON Schema.
- `SpecRenderer` (`@uiuxengine/react/runtime`) renders only validated specs, with the same production components.
- `createActionRegistry` holds the host's actions. Human clicks and agent dispatches reach the same handler, and agents can call only actions marked `allowAgent`.
- `describeRuntime` tells an agent what it may use: components with their schemas, actions, icons and the spec schema.
