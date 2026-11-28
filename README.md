# UI/UX Engine

The interface engine for humans and machines.

UI/UX Engine is an open-source, framework-independent interface SDK for professional, information-dense applications. Each component is described once, as serializable data, and that description drives every representation: React components for developers, native Figma components for designers, and validated declarative specs for agents.

> **Status: early foundation.** The architecture is proven with one component, the Button, and one block, the Empty State. Nothing is published to npm yet, and all APIs may change.

## What works today

| Capability                                                                           | Status      |
| ------------------------------------------------------------------------------------ | ----------- |
| Design tokens with light/dark themes and compact/standard/comfortable density        | Implemented |
| Framework-independent component contracts and design definitions                     | Implemented |
| Component CSS generated from design definitions                                      | Implemented |
| `engine.manifest.json`: one machine-readable description of tokens and components    | Implemented |
| React Button with UI/UX Icons                                                        | Implemented |
| Figma plugin that syncs variables and the Button component set                       | Implemented |
| Declarative spec validation and rendering                                            | Implemented |
| Composition, state dimensions, typography and shadow tokens, identity across renames | Implemented |
| Namespaced definition sets, so projects and packages add their own components        | Implemented |
| Blocks as owned source: the Empty State, a local registry and the `engine` CLI       | Implemented |
| Figma sync of any project, from a bundle file or localhost                           | Implemented |
| Agent index, `llms.txt` and a read-only MCP server                                   | Implemented |
| Published packages, hosted registry, docs site                                       | Planned     |

## Repository layout

```text
packages/
  tokens/       @uiuxengine/tokens      design tokens, themes, density, CSS variables
  core/         @uiuxengine/core        contract, design, manifest and spec models (no framework)
  components/   @uiuxengine/components  component definitions and generated CSS
  react/        @uiuxengine/react       React components and the spec renderer
  cli/          @uiuxengine/cli         engine add, upgrade, generate and figma
  mcp/          @uiuxengine/mcp         read-only MCP server for coding agents
  fixtures/     test-only components that prove the model in every projection (private)
registry/       blocks as source, and the registry generated from them (private)
apps/
  playground/   Vite playground for the React components
  figma-plugin/ Figma plugin that syncs the manifest into a Figma file
docs/           architecture, conventions and decision records
```

## Getting started

Requirements: Node 26 (see `.node-version`) and pnpm 12.

```bash
pnpm install
pnpm dev          # playground at http://localhost:5173
pnpm test         # unit and browser tests
pnpm generate     # regenerate CSS, DTCG tokens, the manifest and the registry from the definitions
```

To sync the Engine or a project into Figma, see [apps/figma-plugin/README.md](apps/figma-plugin/README.md). To install a block in a project, see [Distribution](docs/DISTRIBUTION.md).

## Documentation

- [Vision](docs/VISION.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Component model](docs/COMPONENT-MODEL.md)
- [Design system](docs/DESIGN-SYSTEM.md)
- [Iconography](docs/ICONOGRAPHY.md)
- [Distribution](docs/DISTRIBUTION.md)
- [Commercial strategy](docs/COMMERCIAL.md)
- [Roadmap](docs/ROADMAP.md)
- [Conventions](docs/CONVENTIONS.md)
- [Architecture decision records](docs/adr/README.md)

## Icons

UI/UX Engine uses [UI/UX Icons](https://uiuxicons.com) as its default icon library, consumed through the published `@uiuxicons/*` packages. The core stays icon-library agnostic, so any icon set can be plugged in.

## License

[MIT](LICENSE), for the packages, the CLI, the MCP server and free blocks. UI/UX Icons is licensed separately under its own MIT license.

"UI/UX Engine" and "UI/UX Icons" are trademarks of UI/UX Assets. The license covers the code, not the names: forks and derived products need their own names.
