# 0051: License and commercial boundaries

## Status

Proposed. It records policy, and changes no code, license file or package. It stays Proposed until the maintainer accepts it. The terms of the Pro license aren't decided here: they are hypotheses in [COMMERCIAL.md](../COMMERCIAL.md), subject to legal review.

## Context

The Engine is under the MIT license ([LICENSE](../../LICENSE)), its names are covered by a trademark policy ([TRADEMARKS.md](../../TRADEMARKS.md)), and a paid tier, Pro, is planned ([COMMERCIAL.md](../COMMERCIAL.md)). Four things were assumed and never written down:

- **Why MIT.** Tools at the same layer use Apache 2.0, UI SDK among them ([landscape review](../reviews/landscape-2026-12.md)). The choice is easiest to examine while the Engine is an early preview.
- **What a tier is.** A registry item carries a `license` and an `access` ([ADR 0017](0017-registry-items.md)), each release's registry is a snapshot that never changes ([ADR 0020](0020-registry-snapshots.md)), and the item hash covers one of the two fields and not the other ([ADR 0022](0022-native-registry-format.md)). Nothing says what these mean for a block that moves between free and Pro.
- **What covers Figma.** The plugin writes variables, styles and component sets into a person's file. The repository's license covers the plugin's code. Nothing states the license of what the plugin generates, or of a library file the project might publish.
- **Where contributions come from.** They are accepted under MIT ([CONTRIBUTING.md](../../CONTRIBUTING.md)), with no statement of origin.

## Decision

### MIT stays

The packages, the CLI, the MCP server, the Figma plugin, the site's code and free blocks stay under MIT. Compared with Apache 2.0:

- **Simplicity.** MIT is one short notice with one condition: the notice stays with copies.
- **Source distribution.** Blocks are copied into projects as source and edited there ([ADR 0016](0016-blocks.md)). Apache 2.0 adds conditions on redistribution: a copy of the license, a notice in each modified file, and the attributions of any NOTICE file. Blocks exist to be modified, so those conditions would follow most installed blocks a project redistributes.
- **Adoption friction.** A team deciding whether to copy the Engine's source into a proprietary product reviews one short license.
- **Patents.** Apache 2.0 has an explicit patent license from each contributor, which ends for a licensee who sues over the work. MIT has no patent clause. That is the real cost of this choice, and it is accepted for now.

The decision is revisited when a patent concern arises, or when an enterprise adopter asks for an explicit patent grant. A later change would apply to later releases: versions released under MIT keep it.

### License, access, tier and the item hash

Four things that are easy to confuse:

- **License:** the rights a recipient has to the files they received. A version released under MIT keeps those rights, and nothing later withdraws them.
- **Access:** who may download an item from a registry, `free` or `pro`. It is metadata only: a registry enforces it, and nothing derived from a definition sees it (ADR 0017).
- **Tier:** whether the product offers an item as free or as part of Pro. It is product policy, which an item's `license` and `access` express.
- **Item hash:** release integrity. `itemHash` covers what a project installs, `license` included, and leaves out `access` (ADR 0022). So a changed license is new content, with a new hash and a new version, and a changed access alone is not. The hash tells the CLI what changed. It decides no rights.

### Tier policy

An item released as free is not later offered as Pro. This is a commitment to the Engine's users, not a legal restriction:

- Versions already released under MIT stay MIT, and their snapshots stay public (ADR 0020).
- Later work that is developed independently can be licensed differently. A Pro product may build on a free block, as anyone may.

### Figma

Each category below is stated as a license. None of them says who owns a file or the work in it.

- **The plugin** is MIT code. One plugin syncs free and Pro definitions: access never reaches the Figma plan, and `apps/figma-plugin/src/plan/access.test.ts` proves it (ADR 0017). There is no second plugin and no restricted sync.
- **Engine-provided assets** are licensed under MIT, as the definitions they come from are: the variables, styles and component sets the plugin generates from the open-source definitions, and the Figma counterparts of free blocks.
- **User-created content** is its author's own work: what a person designs in their own file, with or without those assets. The Engine's license grants nothing over it and takes nothing from it.
- **Pro assets** are commercially licensed: Figma components generated from Pro definitions, complete application design files and Pro templates. The terms for generating, sharing and distributing them are subject to legal review.

**An official library.** Any official core UI/UX Engine Figma library the project publishes, a Figma Community file included, is free, and its Engine-provided assets are MIT, which the file says itself. It covers every component the open-source Engine ships, and is never a deliberately limited version of Pro. No such file exists today: the plugin isn't in the Figma Community, and each person generates the components in their own file. This record creates no file and publishes no plugin.

**Icons are outside this commitment.** UI/UX Icons is a separate project with its own license, and the Engine never copies or republishes its icons ([ICONOGRAPHY.md](../ICONOGRAPHY.md)). The icons a sync places, as instances of the UI/UX Icons Figma library or as fallback components built from its published SVGs, are under that license. How an official library carries icons is decided when one is made.

### Contributions

Contributions come in under MIT, with a [Developer Certificate of Origin 1.1](https://developercertificate.org/) sign-off and no contributor license agreement. CI doesn't check the sign-off for now. [CONTRIBUTING.md](../../CONTRIBUTING.md) has the rules for code from other projects and for AI-assisted code.

## Consequences

- The license of what a sync writes into a Figma file is stated, not inferred from the repository's license.
- A block's tier is decided before its first release, because releasing it as free is permanent for that item.
- The Engine has no explicit patent grant to offer an adopter who asks for one, until this decision is revisited.
- The Pro license is still to be written, with counsel, including its terms for Figma assets.
- Nothing in the code changes. [LICENSE](../../LICENSE) and [TRADEMARKS.md](../../TRADEMARKS.md) stay as they are, and [the site's licensing page](../../apps/site/content/docs/licensing.md) says the same as this record.
