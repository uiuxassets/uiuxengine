# UI/UX Engine

The interface engine for humans and machines.

UI/UX Engine is an open-source, framework-independent interface SDK for professional, information-dense applications. Each component is described once, as serializable data, and that description drives every representation: React components for developers, native Figma components for designers, and validated declarative specs for agents.

> **Status: early foundation.** The first milestone validates the architecture with a single Button. Nothing is published to npm yet, and all APIs may change.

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
| CLI, registry, published packages, docs site                                         | Planned     |

## Repository layout

```text
packages/
  tokens/       @uiuxengine/tokens      design tokens, themes, density, CSS variables
  core/         @uiuxengine/core        contract, design, manifest and spec models (no framework)
  components/   @uiuxengine/components  component definitions and generated CSS
  react/        @uiuxengine/react       React components and the spec renderer
  fixtures/     test-only components that prove the model in every projection (private)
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
pnpm generate     # regenerate CSS, DTCG tokens and the manifest from the definitions
```

To sync the Button into Figma, see [apps/figma-plugin/README.md](apps/figma-plugin/README.md).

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

MIT (pending final confirmation before the first public release). UI/UX Icons is licensed separately under its own MIT license.
