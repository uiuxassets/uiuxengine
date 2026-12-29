# 0051: License and commercial boundaries

## Status

Accepted, for 0.7.0, the first release without the Figma plugin. It changes no license file or package license. The terms of the Pro license aren't decided here: [COMMERCIAL.md](../COMMERCIAL.md) lists what they have to cover, and they are subject to legal review.

## Context

The Engine is under the MIT license ([LICENSE](../../LICENSE)), its names are covered by a trademark policy ([TRADEMARKS.md](../../TRADEMARKS.md)), and a commercial product, Pro, is planned ([COMMERCIAL.md](../COMMERCIAL.md)). Five things were assumed and never written down:

- **Why MIT.** Tools at the same layer use Apache 2.0, UI SDK among them ([landscape review](../reviews/landscape-2026-12.md)). The choice is easiest to examine while the Engine is an early preview.
- **What is free and what is Pro.** The Engine has no outside users yet, so the line can still be drawn where it serves the product, as long as what was released keeps its license.
- **What a tier is.** A registry item carries a `license` and an `access` ([ADR 0017](0017-registry-items.md)), each release's registry is a snapshot that never changes ([ADR 0020](0020-registry-snapshots.md)), and the item hash covers one of the two fields and not the other ([ADR 0022](0022-native-registry-format.md)). Nothing says what these mean for an item that moves between free and Pro.
- **What covers Figma.** A plugin writes variables, styles and component sets into a person's file. Nothing states the license of what it generates, or of an official library file.
- **Where contributions come from.** They are accepted under MIT ([CONTRIBUTING.md](../../CONTRIBUTING.md)), with no statement of origin.

## Decision

### One open foundation, one Pro

**Free, under MIT, in this repository:**

- the published packages, the registry format, and the standard components and blocks;
- customizing in code: token overrides, component entries and a project's own components;
- the documentation site and its workbench, with no account, exporting `uiuxengine.tokens.json` included;
- the Figma planner, which maps definitions to Figma.

**Pro, under a commercial license, one product.** It adds what a project needs beyond the open foundation: the official Figma plugins and libraries ([Figma](#figma)), and it may include advanced components, application blocks, premium design resources, application templates, and enhanced tooling and automation across code, Figma and agents. Nothing in it is released yet.

What Pro offers doesn't define the Engine, which is described by what it is for: interfaces across code, Figma and agents.

### MIT stays

The packages, the CLI, the MCP server, the site's code, free blocks and the Figma planner stay under MIT. Compared with Apache 2.0:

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
- **A tier is a deliberate decision, made before a capability's first release.**
- **Future versions may draw different commercial boundaries,** provided that rights already granted are preserved, the necessary intellectual property rights are held, and each change is deliberate, recorded in a new ADR and in [COMMERCIAL.md](../COMMERCIAL.md), and announced in the changelog of the release that makes it.
- **Customizing in code stays free whatever else changes,** with the workbench's token export.
- **Pro may build on free capabilities,** as anyone may, and offer enhanced versions of them.
- **A customer's application keeps working** without a commercial service, a runtime license check or a renewed membership.
- **The public Engine builds, tests and works with no private dependency.**

### Figma

The official Figma plugins and libraries are a product of their own, not a by-product of the code:

- **Figma's own constraints.** A library can't be shared across organizations, and an imported file has no connection to the file it came from. An official library is something each team imports or syncs and then publishes itself, again with each release.
- **Where the work is.** Mapping a definition to Figma is pure and tested here, in the planner. Applying it through Figma's API, keeping instances and overrides through updates, and checking the result in Figma desktop is most of the cost, and none of it runs in CI.
- **Who it serves.** A designer wants a maintained library and a plugin that keeps it current, without a terminal.

Each category below is stated as a license. None of them says who owns a file or the work in it.

**Pro, under Pro's commercial license,** with terms subject to legal review:

- **The UI/UX Engine plugin:** the code that reads and writes a Figma file through Figma's API, its self-test, and the plugin itself. It syncs a project's own definitions and installed blocks, and an official library.
- **The official UI/UX Engine Figma library:** the maintained design-system file, with the Engine's components, variables and styles, its application templates as separate files, and each release's updates. It is delivered both as a file to import and through the plugin.
- **The UI/UX Icons Figma library:** every icon in every style and weight, delivered with the official library as a library of its own. The official library's components are instances of its icons. The icons in it stay MIT, as **Icons** below says.
- **The UI/UX Icons plugin:** it keeps a team's copy of the UI/UX Icons Figma library current with each UI/UX Icons release, updating the icons in place so that published instances follow.
- **Pro assets:** Figma components generated from Pro definitions, complete application design files and Pro templates.

**MIT, in this repository:**

- **The planner:** the code that turns a manifest into the desired Figma state, compares it with a file's state and summarizes the difference, and the types it shares with an applier. It is the package `@uiuxengine/figma` ([ADR 0052](0052-figma-planner-package.md)).
- **The manifest and the Figma bundle:** their formats, `uiuxengine figma` and `--serve`.
- **Every planner-level Figma check:** conformance, identity, overrides, bundles and access, and `pnpm block:check`'s Figma plan. They run on every pull request and release. Access never reaches the Figma plan (ADR 0017).
- **Engine-provided assets:** the variables, styles and component sets a plugin generates from the open-source definitions, and the Figma counterparts of free blocks, are licensed under MIT, as the definitions they come from are.
- **The definitions.** This record claims no exclusive right over a definition released under MIT, and doesn't prevent anyone from generating Figma representations of open-source components, with the planner or with tools of their own.

**Whoever uses them:**

- **User-created content** is what a person designs in their own file, with or without those assets. UI/UX Engine claims no ownership of it, and no additional rights over it, merely because it was made with the Engine or its tools. Existing intellectual property rights and third-party license obligations are unaffected.
- **Assets already generated** stay usable after a membership ends, as do files, libraries a team has published and files it downloaded. Pro needs no online check to open, edit or publish them, and the plugin processes a project locally.

**Icons** are UI/UX Icons', a separate project with its own license, and the Engine never copies or republishes them ([ICONOGRAPHY.md](../ICONOGRAPHY.md)). They stay free and MIT through the `@uiuxicons/*` packages, and the icons a sync places, as library instances or as fallback components built from the published SVGs, are under that license. What Pro includes is their Figma library and the plugin that keeps it current, both with UI/UX Icons' notice.

**Figma stays a target:**

- A capability is done in Figma when the planner maps it with parity to the resolved design, with no warnings and only the documented limitations, as the conformance tests check. Each component's record keeps its Figma mapping.
- Applying it in a file is verified where the plugin is maintained. This repository's release doesn't wait for that verification.
- The manifest has a `manifestVersion`, so a plugin can refuse one it can't read. Its `engineVersion` records which Engine produced it, for people to see.

### Contributions

Contributions come in under MIT, with a [Developer Certificate of Origin 1.1](https://developercertificate.org/) sign-off and no contributor license agreement. CI doesn't check the sign-off for now. [CONTRIBUTING.md](../../CONTRIBUTING.md) has the rules for code from other projects and for AI-assisted code.

- **The sign-off certifies where a contribution comes from.** It doesn't transfer copyright, and grants no additional or exclusive rights.
- **Pro may include and distribute MIT code commercially,** under MIT's terms, which means keeping its notice. Anyone may. That permission isn't ownership of a contribution, and gives no right to license it exclusively.
- **Moving a capability into Pro doesn't extinguish existing MIT rights.**
- **Commercial licensing respects** contributors' rights, third-party licenses and who owns the intellectual property.

This record draws no conclusion about who owns what. The policy is subject to legal review, as the Pro license is.

## Consequences

- The license of what a sync writes into a Figma file is stated, not inferred from the repository's license.
- A capability's tier is decided before its first release, because what is released under MIT stays MIT for that version.
- A user of the open Engine can rely on released versions and customizing in code, and on any later change of boundary being deliberate, recorded and announced. Not on every later version staying free.
- The free Engine has no maintained Figma plugin. Anyone may build one on the planner.
- The planner is a public contract between this repository and the plugin. A change to its types is reviewed as one.
- A model change and its Figma mapping land together in one public change. What the plugin needs to apply it may follow.
- Pro includes open-source code, a contributor's included, only under MIT's terms, so its license has to carry the MIT notices of what it includes.
- The Engine has no explicit patent grant to offer an adopter who asks for one, until this decision is revisited.
- The Pro license is still to be written, with counsel, including its terms for Figma assets.
- [LICENSE](../../LICENSE) and [TRADEMARKS.md](../../TRADEMARKS.md) stay as they are. [COMMERCIAL.md](../COMMERCIAL.md) and the site's [licensing](../../apps/site/content/docs/licensing.md), [Pro](../../apps/site/content/pro.md) and [Figma](../../apps/site/content/docs/figma.md) pages say the same as this record.
