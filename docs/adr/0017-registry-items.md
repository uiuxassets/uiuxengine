# 0017: Registry items, access as metadata

## Status

Accepted. `pnpm generate` writes the Empty State's item, and a test proves that changing its access changes no id, class, manifest hash or Figma node id. [ADR 0022](0022-native-registry-format.md) specifies the item format and its hash.

## Context

[ADR 0007](0007-npm-for-components-registry-for-compositions.md) decided that blocks ship as source through a registry, with one format for free and paid items. A block is a definition plus React source ([ADR 0016](0016-blocks.md)). Something has to describe what a project receives: which files, which packages they import, which Engine versions they work with, and enough identity for the CLI to tell an upgrade from an edit.

A paid tier is planned. If being paid were part of a definition, or of anything derived from it, then moving a block between tiers would change its CSS class, its manifest hash or its Figma node ids, and break projects and Figma files that use it.

## Decision

- **One JSON item per block.** `pnpm generate` writes `registry/generated/<name>.json` from the block's definition and its folder's files, tests excluded, and `registry/generated/registry.json` as the index, without file contents. `@uiuxengine/cli` builds items (`buildRegistryItem`), so a private registry builds its items with the same public code.
- **The Engine's own format.** An item has the definition's id, its version, a content hash, the Engine range, its license and access, the packages and items it needs, its icons and its files ([ADR 0022](0022-native-registry-format.md)).
- **Derived, not written.** The description comes from the contract, dependencies from the files' imports, icons from the design, and the Engine range from the Engine's version. Only the title, the license and access are written by hand, next to each block in `registry/index.ts`.
- **Access is data only.** Definitions, definition sets, the manifest, CSS and the Figma plan never see it, and the item hash leaves it out, so a block that changes tier is not an upgrade. `packages/figma/src/access.test.ts` builds the Empty State as free and as Pro and compares the item's id and hash, the component's class and hash, the whole manifest, and every Figma node id. Enforcing access is a registry server's job, out of scope here. Downloaded files work offline whatever their access.
- **Versions.** A block's contract version is its item version. A release that changes an item's hash raises its version, and the hash tells revisions apart between releases.
- **The Engine CLI installs items, and the lockfile protects edits.** `uiuxengine add` copies an item's files and records, in `uiuxengine.lock.json` (with its own `lockVersion`), the item's id, version, hash, source, the project's Engine version and a SHA-256 per file. `uiuxengine upgrade` compares the recorded hash, the file now and the new item, so it never overwrites an edit silently, and it records new hashes only for files it wrote. `uiuxengine generate` builds the project's manifest and CSS from the installed files, so a project's edits to a definition reach Figma.
- **The repo's registry also emits** `blocks.css` and `uiuxengine.manifest.json` for the Engine and every block, as a project with every block installed would have. Tools in this repo, such as the Figma plugin's dev server, read those.

## Consequences

- A registry is a folder of JSON files. The CLI reads it from a path or an HTTP URL, and a static host or a localhost server can serve it.
- Pro items later are the same files with `access: "pro"`, served by a registry that checks access. Definitions, the manifest and the lockfile treat them like any other item. The CLI signs in to such a registry ([ADR 0055](0055-registry-credentials.md)).
