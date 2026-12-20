# 0020: Immutable registry snapshots for each release

## Status

Accepted. `scripts/release.ts version` writes `registry/releases/<version>/`, tests compare each snapshot with its hashes file and its release tag, and the CLI reads the snapshot of the project's Engine version unless a registry is named.

## Context

The Engine's registry is published on uiuxengine.com ([ADR 0021](0021-site.md)). Registry items are source that projects copy and later upgrade by three-way merge ([ADR 0016](0016-blocks.md)), so the version a project installed has to stay readable: an upgrade compares the project's files with the hashes it recorded, and a reinstall of the same version has to give the same files.

A registry that always serves the newest items breaks both. A project on Engine 0.1 that runs `add` after 0.2 is released would get an item that needs 0.2, and the CLI would refuse it ([ADR 0017](0017-registry-items.md)). Fixing a block in place would change an installed version under the projects that use it.

## Decision

- **Each release writes a snapshot.** `registry/releases/<version>/` holds the release's `registry.json`, every item, `agents.json` and `llms.txt`, as `pnpm generate` wrote them at the release commit, and `hashes.json` with the SHA-256 of each. It is committed in the release commit, so the tag `v<version>` points at it.
- **Snapshots never change.** Writing one refuses a version that exists. Tests check that every file matches `hashes.json`, that nothing was added or removed, and that the files equal those at the tag `v<version>` when the tag is present. CI fetches tags, so only the release being made may be untagged there. The site deploy also compares the hashes it would serve with the ones uiuxengine.com serves for every version already released, and stops on a difference. A fix to a released block is a new version.
- **The site serves every snapshot.** `/r/v/<version>/` serves that release's snapshot and `/r/` the latest. `/r/` is for browsing and for tools that want the newest items; it changes with every release.
- **The CLI reads the snapshot of the project's Engine.** Without `--registry` or `registry` in `uiuxengine.config.ts`, `add` reads `https://uiuxengine.com/r/v/<version>`, where `<version>` is the installed `@uiuxengine/core`. `upgrade` does the same for items installed from uiuxengine.com, so updating the Engine packages and then running `upgrade` moves a block to the version made for the new Engine. Items from another registry or path keep their recorded source.
- **Compatibility is checked twice.** Items declare `itemFormat` and the Engine range they need, the CLI checks both before writing anything ([ADR 0017](0017-registry-items.md)), and the snapshot a project reads by default is the one made for its Engine. A change to the item format raises `itemFormat` and is a new release ([ADR 0009](0009-version-policy.md)).
- **The MCP server stays offline unless the project names a registry.** It reads project files and the registry in `uiuxengine.config.ts` or `--registry`, never uiuxengine.com by default, so an agent's tools don't reach the network without the project asking ([ADR 0018](0018-agent-access.md)).

## Consequences

- Installs are reproducible: a version is the same files on every machine, at any later time.
- The repository grows by one small folder per release. Snapshots are kept; removing one breaks projects that installed from it.
- Projects on an Engine version that was never released, such as a local build, have no snapshot and need `--registry`.
- Pro items are served from their own registry ([COMMERCIAL](../COMMERCIAL.md)); snapshots hold free items only, which a test checks.
