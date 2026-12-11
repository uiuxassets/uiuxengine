# 0051: License and commercial boundaries

## Status

Proposed. It records policy, and changes no code, license file or package. It stays Proposed until the maintainer accepts it. The terms of the Pro license aren't decided here: [COMMERCIAL.md](../COMMERCIAL.md) lists what they have to cover, and they are subject to legal review.

Revised in December 2026, before acceptance. The text published with 0.6.0 made three promises that this revision withdraws:

- "No capability is held back" from the open-source Engine to give Pro something to sell.
- "An item released as free is not later offered as Pro."
- "There is no second plugin and no restricted sync."

They described a Pro that sells only large compositions. The revision describes one open foundation and one commercial product, whose planned first capability is Figma sync of a project's own design system. What 0.6.0 and earlier releases published under MIT stays MIT: the revision changes what later releases may offer, not the rights anyone already has.

## Context

The Engine is under the MIT license ([LICENSE](../../LICENSE)), its names are covered by a trademark policy ([TRADEMARKS.md](../../TRADEMARKS.md)), and a commercial product, Pro, is planned ([COMMERCIAL.md](../COMMERCIAL.md)). Five things were assumed and never written down:

- **Why MIT.** Tools at the same layer use Apache 2.0, UI SDK among them ([landscape review](../reviews/landscape-2026-12.md)). The choice is easiest to examine while the Engine is an early preview.
- **What is free and what is Pro.** The Engine has no outside users yet, so the line can still be drawn where it serves the product, as long as what was released keeps its license.
- **What a tier is.** A registry item carries a `license` and an `access` ([ADR 0017](0017-registry-items.md)), each release's registry is a snapshot that never changes ([ADR 0020](0020-registry-snapshots.md)), and the item hash covers one of the two fields and not the other ([ADR 0022](0022-native-registry-format.md)). Nothing says what these mean for an item that moves between free and Pro.
- **What covers Figma.** The plugin writes variables, styles and component sets into a person's file. The repository's license covers the plugin's code. Nothing states the license of what the plugin generates, or of a library file the project might publish.
- **Where contributions come from.** They are accepted under MIT ([CONTRIBUTING.md](../../CONTRIBUTING.md)), with no statement of origin.

## Decision

### One open foundation, one Pro

**Free, under MIT, in this repository:**

- the six packages, the registry format, and the standard components and blocks;
- customizing in code: token overrides, component entries and a project's own components;
- the documentation site and its workbench, with no account, exporting `engine.tokens.json` included;
- the official Figma library: the Engine's own components and variables.

**Pro, under a commercial license, one product:**

- **The planned first capability:** Figma sync of a project's own design system. Its precise boundary waits for an audit of the plugin.
- **Possible later:** advanced components and application blocks.
- **Future opportunities, not products today:** Studio and Cloud.

The first commercial capability doesn't define the Engine, which is described by what it is for: interfaces across code, Figma and agents.

### MIT stays

The packages, the CLI, the MCP server, the site's code, free blocks and the Figma plugin as released stay under MIT. Compared with Apache 2.0:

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

- **Released versions keep their license.** What was published under MIT stays MIT, and its snapshots stay public (ADR 0020).
- **A tier is a deliberate decision, made before a capability's first release.** Until the official launch of Pro, a later version can change it. A stricter policy is set at the launch.
- **Two things stay free whatever else changes:** the official Figma library, and customizing in code with the workbench's token export.
- **Pro may build on free capabilities,** as anyone may, and offer enhanced versions of them.
- **A customer's application keeps working** without a commercial service, a runtime license check or a renewed membership.
- **The public Engine builds, tests and works with no private dependency.**

### Figma

Each category below is stated as a license. None of them says who owns a file or the work in it.

- **The plugin** is MIT code in every version released so far, and syncs any project. Access never reaches the Figma plan, and `apps/figma-plugin/src/plan/access.test.ts` proves it (ADR 0017). How project-specific sync becomes part of Pro, and what stays MIT for good, is decided after an audit of the plugin. If that changes what stays MIT, this record says so.
- **Engine-provided assets** are licensed under MIT, as the definitions they come from are: the variables, styles and component sets the plugin generates from the open-source definitions, and the Figma counterparts of free blocks.
- **User-created content** is its author's own work: what a person designs in their own file, with or without those assets. The Engine's license grants nothing over it and takes nothing from it.
- **Pro assets** are commercially licensed: Figma components generated from Pro definitions, complete application design files and Pro templates. The terms for generating, sharing and distributing them are subject to legal review. What a customer has generated stays usable after a membership ends.

**An official library.** Any official core UI/UX Engine Figma library the project publishes, a Figma Community file included, is free, and its Engine-provided assets are MIT, which the file says itself. It covers every component the open-source Engine ships, and is never a deliberately limited version of Pro. No such file exists today: the plugin isn't in the Figma Community, and each person generates the components in their own file. This record creates no file and publishes no plugin.

**Icons are outside this commitment.** UI/UX Icons is a separate project with its own license, and the Engine never copies or republishes its icons ([ICONOGRAPHY.md](../ICONOGRAPHY.md)). The icons a sync places, as instances of the UI/UX Icons Figma library or as fallback components built from its published SVGs, are under that license. How an official library carries icons is decided when one is made.

### Contributions

Contributions come in under MIT, with a [Developer Certificate of Origin 1.1](https://developercertificate.org/) sign-off and no contributor license agreement. CI doesn't check the sign-off for now. [CONTRIBUTING.md](../../CONTRIBUTING.md) has the rules for code from other projects and for AI-assisted code.

## Consequences

- The license of what a sync writes into a Figma file is stated, not inferred from the repository's license.
- A capability's tier is decided before its first release, because what is released under MIT stays MIT for that version.
- Until the official launch, a user of the open Engine can rely on released versions, the official Figma library and customizing in code, not on every later version staying free.
- The Engine has no explicit patent grant to offer an adopter who asks for one, until this decision is revisited.
- The Pro license is still to be written, with counsel, including its terms for Figma assets.
- Nothing in the code changes. [LICENSE](../../LICENSE) and [TRADEMARKS.md](../../TRADEMARKS.md) stay as they are, and [the site's licensing page](../../apps/site/content/docs/licensing.md) says the same as this record.
