# Distribution

Status: **Planned.** Nothing is published yet. Publishing requires explicit approval.

## Two channels

| Channel               | Contents                                              | Why                                                                                                                                      |
| --------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| npm (`@uiuxengine/*`) | Tokens, core, component definitions, React components | Foundational components must stay identical to their contract and Figma representation. Customization happens through tokens and themes. |
| Source registry       | Blocks, workspaces, templates, examples               | Compositions are meant to be owned and edited. They import the npm components.                                                           |

Copying foundational components into projects (`add button`) would break contract and Figma parity, so it is not the default. An explicit "eject" may be offered later. See [ADR 0007](adr/0007-npm-for-components-registry-for-compositions.md).

## Registry (Planned)

- Free and premium resources share one item format and one install workflow.
- Items declare: id, version, npm dependencies (installed) versus files (copied), destinations, Engine and framework compatibility, icon dependencies, metadata for agents, access requirements and license.
- The format should be compatible with the shadcn registry item schema where practical, so existing tooling can install free items.
- Installation never overwrites customer changes silently.
- Premium access is enforced by the registry server, not the CLI. Downloaded code works without an active connection.

## Versioning (Planned)

- Packages follow semver and are released together while pre-1.0.
- Contracts carry their own `version`. Figma components store the version and hash they were synced from.
- Registry items declare the Engine version range they support.
- UI/UX Icons keeps its own release cycle. Engine declares a compatible range of `@uiuxicons/*`.
