# UI/UX Engine

The interface engine for humans and machines.

UI/UX Engine is a framework-independent interface SDK for professional, information-dense applications. Its foundation is open source under the MIT license. Each component is described once, as serializable data, and that description drives every representation: React components for developers, native Figma components for designers, and validated declarative specs for agents.

> **Status: early preview.** The architecture is proven with the components listed in [ARCHITECTURE.md](docs/ARCHITECTURE.md#component-lists-implemented) and one block, the Empty State. The packages are published on npm, the docs and registry are on [uiuxengine.com](https://uiuxengine.com), and all APIs may change before 1.0.

To use the Engine in a project, start with the [docs](https://uiuxengine.com/docs/).

## What works today

| Capability                                                                                       | Status      |
| ------------------------------------------------------------------------------------------------ | ----------- |
| Design tokens with light and dark color modes and three densities                                | Implemented |
| Framework-independent component contracts and design definitions                                 | Implemented |
| Component CSS generated from design definitions                                                  | Implemented |
| `uiuxengine.manifest.json`: one machine-readable description of tokens and components            | Implemented |
| React components with UI/UX Icons ([the list](docs/ARCHITECTURE.md#component-lists-implemented)) | Implemented |
| Figma planner for variables and component sets                                                   | Implemented |
| Declarative spec validation and rendering                                                        | Implemented |
| Composition, state dimensions, typography and shadow tokens, identity across renames             | Implemented |
| Namespaced definition sets, so projects and packages add their own components                    | Implemented |
| Blocks as owned source: the Empty State, a local registry and the `uiuxengine` CLI               | Implemented |
| Figma sync of any project, from a bundle file or localhost                                       | Implemented |
| Agent index, `llms.txt` and a read-only MCP server                                               | Implemented |
| Release tooling, immutable registry snapshots, the uiuxengine.com site                           | Implemented |
| Packages on npm, the registry and docs live on uiuxengine.com                                    | Published   |

## Repository layout

```text
packages/
  tokens/       @uiuxengine/tokens      design tokens, color modes, density, CSS variables
  core/         @uiuxengine/core        contract, design, manifest and spec models (no framework)
  components/   @uiuxengine/components  component definitions and generated CSS
  react/        @uiuxengine/react       React components and the spec renderer
  cli/          @uiuxengine/cli         the uiuxengine command: add, upgrade, generate and figma
  mcp/          @uiuxengine/mcp         read-only MCP server for coding agents
  figma/        @uiuxengine/figma       the Figma planner: manifest to Figma plan and diff (unstable)
  fixtures/     test-only components that prove the model in every projection (private)
registry/       blocks as source, the registry generated from them, and a snapshot per release
apps/
  site/         uiuxengine.com, a static site built from the definitions
  playground/   Vite playground for the React components
docs/           architecture, conventions and decision records
```

## Developing the Engine

Requirements: Node 26 (see `.node-version`) and pnpm 12.

```bash
pnpm install
pnpm dev            # playground at http://localhost:5173
pnpm test           # unit, browser and site tests
pnpm generate       # regenerate CSS, DTCG tokens, the manifests, the registry and the site's Engine files
pnpm site:preview   # build uiuxengine.com into apps/site/dist from the current definitions
pnpm site:serve     # serve apps/site/dist at http://localhost:4173; run site:preview again and refresh
```

Open the site through `site:serve`, not from the files: its links are relative folder links, which a browser only resolves to pages over HTTP.

`SITE_ACCOUNTS=on` builds the site with its "Sign in" link, which is off by default, and `SITE_SERVICE=http://localhost:8787 pnpm site:serve` sends `/api/` and `/account/` to an account service on that address ([ADR 0056](docs/adr/0056-sign-in-on-the-site.md)). `SITE_CATALOGUE=<folder>` lists the Pro items of a catalogue, which this repository doesn't have ([ADR 0059](docs/adr/0059-pro-items-on-the-site.md)).

To sync a project into Figma, see [Figma](apps/site/content/docs/figma.md). To install a block in a project, see [Distribution](docs/DISTRIBUTION.md). To make a release, see [Releasing](docs/RELEASING.md). Contributions: [CONTRIBUTING.md](CONTRIBUTING.md).

## Documentation

Guides for using the Engine are on [uiuxengine.com/docs](https://uiuxengine.com/docs/), from [apps/site/content](apps/site/content). The design of the Engine itself:

- [Vision](docs/VISION.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Component model](docs/COMPONENT-MODEL.md)
- [Design system](docs/DESIGN-SYSTEM.md)
- [Iconography](docs/ICONOGRAPHY.md)
- [Distribution](docs/DISTRIBUTION.md)
- [Commercial strategy](docs/COMMERCIAL.md)
- [Roadmap](docs/ROADMAP.md)
- [Releasing](docs/RELEASING.md)
- [Conventions](docs/CONVENTIONS.md)
- [Architecture decision records](docs/adr/README.md)

## Icons

UI/UX Engine uses [UI/UX Icons](https://uiuxicons.com) as its default icon library, consumed through the published `@uiuxicons/*` packages. The core stays icon-library agnostic, so any icon set can be plugged in.

## License

[MIT](LICENSE), for the packages, the CLI, the MCP server and free blocks. Pro, planned, will be commercially licensed ([COMMERCIAL.md](docs/COMMERCIAL.md)). UI/UX Icons is licensed separately under its own MIT license.

"UI/UX Engine" and "UI/UX Icons" are trademarks of UI/UX Assets. The license covers the code, not the names: forks and derived products need their own names.
