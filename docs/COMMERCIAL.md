# Commercial strategy

Status: **Planned.** The only commercial structure in this repository is the `access` field of registry items. No accounts, billing, licensing servers, private registries or commercial code exist here, and none belongs here.

Pro, Studio and Cloud are the names used within the UI/UX Engine ecosystem: on the site, in the docs and in the repository. UI/UX Engine Pro, UI/UX Engine Studio and UI/UX Engine Cloud are their full names, for standalone or external communication.

This document holds three kinds of statement, and says which is which:

- **Decisions** that accepted ADRs and the code already hold, such as access as metadata and one registry format.
- **Proposed policy,** in [ADR 0051](adr/0051-license-and-commercial-boundaries.md), which stays Proposed until the maintainer accepts it.
- **Hypotheses:** the buyer, the first Pro product, Studio and Cloud. They are tested before they are built, and none is a commitment.

## Principle

Free capabilities, paid solutions. The open-source Engine is useful on its own, and no capability is held back from it to give Pro something to sell. Pro sells sophisticated application experiences built with the same public APIs.

The Engine is an early preview, so the table says what exists. Nothing in the Pro column exists yet.

| Open source          | Status                                                                                                                                                                                                     | Pro, planned                         |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Data grid primitives | Planned. A table comes with the data reference application, as far as it needs one ([Milestone 13](ROADMAP.md#milestone-13-a-data-reference-application)), and Data Grid when evidence asks (Milestone 12) | Complete data explorer               |
| Selection behaviors  | Implemented, in core ([ADR 0025](adr/0025-collections-and-selection.md))                                                                                                                                   | Spreadsheet editor                   |
| Panel resizing       | Built, for 0.6.0: Splitter ([ADR 0049](adr/0049-splitter.md))                                                                                                                                              | Multi-panel workspace                |
| Chart primitives     | Not on the roadmap                                                                                                                                                                                         | Analytics application                |
| Agent action model   | Implemented ([ADR 0031](adr/0031-action-provenance-and-binding.md))                                                                                                                                        | Agent management console             |
| Generative rendering | Implemented for a spec with one root. A layout container is planned (Milestone 11)                                                                                                                         | Generative workspaces                |
| Figma sync           | Implemented                                                                                                                                                                                                | Code and Figma application templates |

## Three tiers, one format

| Tier           | What                                               | How a project gets it                           | Access           |
| -------------- | -------------------------------------------------- | ----------------------------------------------- | ---------------- |
| npm components | Tokens, core, components, React, CLI and MCP       | `npm install @uiuxengine/*`                     | Open source      |
| Free blocks    | Definitions plus React source, such as Empty State | `engine add` from uiuxengine.com                | `access: "free"` |
| Pro blocks     | The same, for complete application experiences     | `engine add` from a registry that checks access | `access: "pro"`  |

All three use the same contracts, design definitions, tokens, density, UI/UX Icons, manifest, CSS, Figma sync and specs. A Pro block is a block ([ADR 0016](adr/0016-blocks.md)) whose registry item says `access: "pro"` ([ADR 0017](adr/0017-registry-items.md)), installed and upgraded by the same CLI with the same lockfile. There is no separate proprietary architecture.

## Access is metadata

- A definition's namespace says who publishes it. Whether it is free or paid is only on its registry item.
- Changing `access` changes no id, CSS class, manifest hash, item hash or Figma node id. `apps/figma-plugin/src/plan/access.test.ts` proves it, so a block can move between tiers without breaking a project or a Figma file.
- Nothing in the Engine reads `access` except to report it: the agent index and the MCP server show it, so an agent can say a block is Pro before suggesting it.
- Enforcing access is a Pro registry's job: it decides who may download an item. Downloaded files are source the customer owns, and work offline without runtime license checks.

## License, tier and the item hash

Proposed policy, in [ADR 0051](adr/0051-license-and-commercial-boundaries.md):

- **Four different things.** A license is the rights a recipient has to the files they received. Access is who may download an item. A tier is whether the product offers an item as free or as Pro. The item hash is release integrity.
- **A block released as free is not later offered as Pro.** Moving a block between tiers breaks nothing, as above, so this is a commitment to users and not a technical or legal limit. Released versions stay MIT, in snapshots that never change ([ADR 0020](adr/0020-registry-snapshots.md)), and later work that is developed independently can be licensed differently.
- **The hash decides no rights.** `itemHash` covers `license` and leaves out `access`, so a changed license is a new hash and a new version, and a changed access alone isn't.
- **A block's tier is decided before its first release.**

## Figma

Proposed policy, in [ADR 0051](adr/0051-license-and-commercial-boundaries.md). Each line states a license, not who owns a file:

- **The plugin** is MIT code, and one plugin syncs free and Pro definitions. There is no second plugin and no restricted sync.
- **Engine-provided assets** are licensed under MIT: the variables, styles and component sets the plugin generates from the open-source definitions, and the Figma counterparts of free blocks.
- **User-created content,** what a person designs in their own file, is their own work. The Engine's license grants nothing over it and takes nothing from it.
- **Pro assets** are commercially licensed: Figma components generated from Pro definitions, complete application design files and Pro templates. Their terms are subject to legal review.
- **An official library.** Any official core Figma library the project publishes, a Figma Community file included, is free, and its Engine-provided assets are MIT. It covers every component the open-source Engine ships, and is never a deliberately limited version of Pro. None exists today.

## Public and private

| Public, in this repository                                      | Private, elsewhere                                                |
| --------------------------------------------------------------- | ----------------------------------------------------------------- |
| Every package, the registry format, the CLI, the MCP server     | Pro blocks, in the private `uiuxassets/uiuxengine-pro` repository |
| Free blocks and their generated registry                        | The Pro registry, its accounts and its access checks              |
| `access` as a field, and the tests that it changes nothing else | Prices, license keys, customer data and credentials               |

- Pro depends on published `@uiuxengine/*` packages through their public entry points only, the ones listed in [scripts/api-surface.txt](../scripts/api-surface.txt). The blocks and fixtures in this repository are held to the same rule by [scripts/boundaries.test.ts](../scripts/boundaries.test.ts), so nothing a Pro block needs is privileged.
- This repository never depends on Pro, and public builds never contain Pro files, commercial credentials or proprietary resources.
- UI/UX Icons stays open source and is never presented as a Pro asset.
- Cloud is considered only after validated demand for hosted services.

## On uiuxengine.com

- **`/pro/`** is a static page that says what Pro will be. It has no prices, accounts, forms or checkout, and its text is in [apps/site/content/pro.md](../apps/site/content/pro.md). Interest in Pro is collected by email, at the address on the page.
- **A Pro registry,** if Pro needs a hosted one ([First release](#first-release-hypothesis)), will be its own service on `pro.uiuxengine.com`, built from the private repository. GitHub Pages serves only open-source docs and distribution, and a test checks that the site's output holds no Pro item, credential or source file.
- The private repository and the Pro registry don't exist yet. A registry is commercial infrastructure, which waits for [the gate](#the-gate).

## The reference application and the first Pro product

Milestone 13 builds a data-dense reference application ([ROADMAP.md](ROADMAP.md#milestone-13-a-data-reference-application)), and the first Pro product is expected to be a data explorer. They relate like this:

- **The reference application validates the Engine.** It is a realistic application that is useful on its own, and it is never weakened to create a reason to buy.
- **The Pro data explorer uses the same public capabilities.** What it adds is the installable form: blocks with definitions and Figma counterparts, installed and upgraded through the lockfile, with reusable workflows, configurations, application-level design resources and documentation.
- **Neither duplicates the other on purpose.** What the reference application needs from the Engine becomes an open-source primitive, and its own code stays application code, as the site's does ([ADR 0038](adr/0038-reference-application.md)).
- **Scope.** Each one's exact scope belongs to its own milestone and ADR.
- **An open risk.** A good free reference application can reduce demand for a paid data explorer. The difference above is untested, and discovery asks about it.

## First release (hypothesis)

One Pro data explorer with its Figma counterpart, delivered as a registry item file. `engine add <path>` installs an item file today, with no registry server, and `engine upgrade` reads the item's recorded source again.

[ADR 0007](adr/0007-npm-for-components-registry-for-compositions.md) and the tiers above have Pro items come from a registry that checks access. That stays the plan for a hosted service, and the first release may not need one.

To verify while exploring the product. None of these is a prerequisite:

- **Whether a complete product installs through the existing item model.** An item is one block with one definition. `requires` names other items, and `add` refuses an item whose required items aren't installed, but `buildRegistryItem` writes an empty list today, so no item has used it. A new item kind is considered only if this doesn't work.
- **Whether a hosted registry is needed at all.** If it is, the CLI needs a way to send credentials: registry requests carry none (`readText` in [packages/cli/src/source.ts](../packages/cli/src/source.ts)), and the lockfile records an item's source as given, so a token in a URL would be committed.
- **Whether a Pro block needs the React behavior bindings,** which stay internal until an independently distributed component or block needs them ([ADR 0032](adr/0032-menu.md)). Making them public is a stability commitment.

[ADR 0017](adr/0017-registry-items.md) says nothing in the Engine changes for Pro items. That holds for the item format, the hash and everything derived from a definition. What delivery needs from the CLI is what this list verifies.

## The gate

Commercial discovery runs alongside the Engine's milestones ([ROADMAP.md](ROADMAP.md#alongside-the-milestones)). A gate governs the investment:

- **Not gated:** conversations with possible customers, demonstrations, interest collected by email, and exploring Pro concepts, including a prototype built on the public APIs.
- **Gated:** substantial Pro implementation, commercial infrastructure, such as accounts, billing or an authenticated registry, and a public release.
- **It opens on two kinds of evidence together:**
  - _A qualifying outside project:_ an independently developed, nontrivial interface on the published packages, by someone other than the maintainer. It doesn't have to be a production application.
  - _Commercial interest:_ credible evidence that someone would pay for a specific solution. General praise for the Engine isn't that evidence, and neither is adoption alone.
- **It is reviewed** when Milestone 13 is done, and at each milestone after it. If it hasn't opened, the review reassesses positioning, onboarding, product scope and demand. Slow adoption isn't answered with more foundation work.

## Hypotheses

- **The buyer.** Teams with designers and a design system, who would value Figma parity and customization that reaches every channel, or solo developers, who would value a finished starting point. The first product follows from the answer.
- **The first product** is the data explorer above.
- **Studio.** The site's workbench and token editor could grow into professional tooling. It can start local-first: theme editing, component customization, density, saved local projects, import and export need no backend. Hosted persistence, sync across devices, collaboration and governance may justify one later. What a local-first Studio would charge for is open, since the site's code is MIT and static. Milestone 10 is not Studio ([ROADMAP.md](ROADMAP.md#milestone-10-the-theme-and-component-workbench)).
- **Cloud.** Hosted registries, sync and governance, considered only after validated demand.

Studio and Cloud are exploratory, not committed products, and nothing in the Engine depends on them.

## License terms

Decided:

- The Engine's packages, the CLI, the MCP server, the Figma plugin, the site's code and free blocks: MIT ([LICENSE](../LICENSE)). The reasons, and what would reopen the choice, are in [ADR 0051](adr/0051-license-and-commercial-boundaries.md).
- "UI/UX Engine" and "UI/UX Icons" are trademarks of UI/UX Assets. The MIT license covers the code, not the names: forks and derived products use their own names.

Hypotheses, not decisions, and subject to legal review before anything is sold:

- Pro blocks: a commercial license per developer or team, for use in any number of end products, with the source owned and editable after download and no runtime checks. Redistributing Pro source as a block library or template is not allowed.
- Pro Figma assets: who may generate Figma components from a Pro definition, and who may share or publish the resulting library, is open.

## Pricing

Prices are kept outside this repository, with the rest of the business planning, and so are the gate's counts and targets. They never appear in code, docs or registry metadata.
