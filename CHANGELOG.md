# Changelog

The six published packages share one version ([ADR 0009](docs/adr/0009-version-policy.md)). Before 1.0, a minor version may break things and a patch doesn't. Each release has a registry snapshot at `https://uiuxengine.com/r/v/<version>/` that never changes ([ADR 0020](docs/adr/0020-registry-snapshots.md)).

## 0.2.0

The registry has its own format, item format 2, with JSON Schemas at `https://uiuxengine.com/schema/v2/`.

- Breaking: the CLI and the MCP server read item format 2 only, so they no longer read the 0.1.0 registry. In format 2 every field is at the top level, file paths are relative to the block's folder, and the content hash covers only what a project installs. The registry format guide at `https://uiuxengine.com/docs/registry/` specifies the fields, the hash and the validation.
- `@uiuxengine/cli` exports the schemas as `registryItemSchema` and `registryIndexSchema`, and the checks it runs on every item as `checkItem` and `checkIndex`.
- The Empty State is unchanged and stays 0.1.0. After updating the packages, `npx @uiuxengine/cli upgrade empty-state` records its new hash and leaves its files alone.

## 0.1.0

The first public preview. The architecture is proven with one component and one block. APIs may change in any minor version before 1.0.

- `@uiuxengine/tokens`: design tokens with light and dark themes and compact, standard and comfortable density, as CSS variables and DTCG files.
- `@uiuxengine/core`: serializable component contracts and design definitions, the manifest, spec validation, and CSS generated from designs.
- `@uiuxengine/components`: the Button, its generated CSS and the Engine's `engine.manifest.json`.
- `@uiuxengine/react`: the React Button with UI/UX Icons, and `SpecRenderer` for validated declarative specs.
- `@uiuxengine/cli`: `add` and `upgrade` blocks from a registry with a lockfile that keeps your edits, `generate` a project's CSS and manifest, and `figma` to sync a project into Figma.
- `@uiuxengine/mcp`: a read-only MCP server that shows coding agents a project's definitions and the registry's blocks, and validates specs.
- The registry at `https://uiuxengine.com/r/` with one block, the Empty State.
