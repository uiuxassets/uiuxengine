# Changelog

The six published packages share one version ([ADR 0009](docs/adr/0009-version-policy.md)). Before 1.0, a minor version may break things and a patch doesn't. Each release has a registry snapshot at `https://uiuxengine.com/r/v/<version>/` that never changes ([ADR 0020](docs/adr/0020-registry-snapshots.md)).

## 0.1.0

The first public preview. The architecture is proven with one component and one block. APIs may change in any minor version before 1.0.

- `@uiuxengine/tokens`: design tokens with light and dark themes and compact, standard and comfortable density, as CSS variables and DTCG files.
- `@uiuxengine/core`: serializable component contracts and design definitions, the manifest, spec validation, and CSS generated from designs.
- `@uiuxengine/components`: the Button, its generated CSS and the Engine's `engine.manifest.json`.
- `@uiuxengine/react`: the React Button with UI/UX Icons, and `SpecRenderer` for validated declarative specs.
- `@uiuxengine/cli`: `add` and `upgrade` blocks from a registry with a lockfile that keeps your edits, `generate` a project's CSS and manifest, and `figma` to sync a project into Figma.
- `@uiuxengine/mcp`: a read-only MCP server that shows coding agents a project's definitions and the registry's blocks, and validates specs.
- The registry at `https://uiuxengine.com/r/` with one block, the Empty State.
