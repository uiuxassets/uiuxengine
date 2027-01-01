# Commercial strategy

The only commercial structure in this repository is the `access` field of registry items. No accounts, billing, licensing servers, private registries or commercial code exist here, and none belongs here.

This document holds three kinds of statement, and says which is which:

- **Decisions** that accepted ADRs and the code already hold, such as access as metadata and one registry format.
- **Policy** in [ADR 0051](adr/0051-license-and-commercial-boundaries.md), accepted for 0.7.0.
- **Hypotheses:** what Pro will add. None is a commitment.

## Structure

Policy, in [ADR 0051](adr/0051-license-and-commercial-boundaries.md). One open foundation, and one commercial product. [uiuxengine.com/pro/](https://uiuxengine.com/pro/) says what Pro includes today.

**Free, under MIT, in this repository:**

- The seven packages, the registry format, and the standard components and blocks.
- Customizing in code: token overrides, component entries and a project's own components.
- The documentation site and its workbench, with no account. Exporting `uiuxengine.tokens.json` is part of that.
- The Figma planner ([ADR 0052](adr/0052-figma-planner-package.md)), the manifest and Figma bundle formats, `uiuxengine figma`, and every planner-level Figma check.

**Pro, under a commercial license:** one product that adds what a project needs beyond the open foundation. It may include advanced components, application blocks, premium design resources, application templates, and enhanced tooling and automation across code, Figma and agents. Everything designers use in Figma is part of it:

- the official Figma plugin, UI/UX Engine, which syncs a project's definitions and an official library;
- the official Figma library, with the Engine's components, variables and styles;
- the UI/UX Icons Figma library, and the UI/UX Icons plugin, which keeps a team's copy of it current.

**Rules:**

- Released versions keep their license. What was published under MIT stays MIT.
- A capability's tier is a deliberate decision, made before its first release.
- Future versions may draw different commercial boundaries, provided that rights already granted are preserved, the necessary intellectual property rights are held, and each change is deliberate, recorded in a new ADR and in this document, and announced in the changelog of the release that makes it.
- Customizing in code, with the workbench's token export, stays free whatever else changes.
- Pro may build on free capabilities and offer enhanced versions of them.
- A part that any application needs is free, and a finished composition of parts may be Pro. A search field with its results is free ([ADR 0070](adr/0070-popover-and-search.md)); a command palette with commands, groups and recent items may become a Pro block.
- A customer's application keeps working without a commercial service, a runtime license check or a renewed membership.
- The public Engine builds, tests and works with no private dependency.

What Pro offers doesn't define the Engine, which is described by what it is for: interfaces across code, Figma and agents.

## Three tiers, one format

| Tier           | What                                               | How a project gets it                               | Access           |
| -------------- | -------------------------------------------------- | --------------------------------------------------- | ---------------- |
| npm components | Tokens, core, components, React, CLI and MCP       | `npm install @uiuxengine/*`                         | Open source      |
| Free blocks    | Definitions plus React source, such as Empty State | `uiuxengine add` from uiuxengine.com                | `access: "free"` |
| Pro blocks     | The same, for application experiences              | `uiuxengine add` from a registry that checks access | `access: "pro"`  |

All three use the same contracts, design definitions, tokens, density, UI/UX Icons, manifest, CSS, Figma sync and specs. A Pro block is a block ([ADR 0016](adr/0016-blocks.md)) whose registry item says `access: "pro"` ([ADR 0017](adr/0017-registry-items.md)), installed and upgraded by the same CLI with the same lockfile. There is no separate proprietary architecture.

## Access is metadata

- A definition's namespace says who publishes it. Whether it is free or paid is only on its registry item.
- Changing `access` changes no id, CSS class, manifest hash, item hash or Figma node id. `packages/figma/src/access.test.ts` proves it, so a block can move between tiers without breaking a project or a Figma file.
- Nothing in the Engine reads `access` except to report it: the agent index and the MCP server show it, so an agent can say a block is Pro before suggesting it.
- Enforcing access is a Pro registry's job: it decides who may download an item. Downloaded files are source the customer owns, and work offline without runtime license checks.

## License, tier and the item hash

Policy, in [ADR 0051](adr/0051-license-and-commercial-boundaries.md):

- **Four different things.** A license is the rights a recipient has to the files they received. Access is who may download an item. A tier is whether the product offers an item as free or as Pro. The item hash is release integrity.
- **A tier is decided before an item's first release,** by the rules under [Structure](#structure). Moving an item between tiers breaks nothing, as above. Released versions stay MIT, in snapshots that never change ([ADR 0020](adr/0020-registry-snapshots.md)).
- **The hash decides no rights.** `itemHash` covers `license` and leaves out `access`, so a changed license is a new hash and a new version, and a changed access alone isn't.

## Figma

Policy, in [ADR 0051](adr/0051-license-and-commercial-boundaries.md#figma). Each line states a license, not who owns a file:

- **The plugins** are Pro and live outside this repository. The planner they build on stays here, under MIT.
- **Engine-provided assets** that a plugin generates in a person's file from the open-source definitions, and the Figma counterparts of free blocks, are licensed under MIT, as the definitions are.
- **User-created content** is what a person designs in their own file. UI/UX Engine claims no ownership of it, and no additional rights over it, merely because it was made with the Engine or its tools. Existing intellectual property rights and third-party license obligations are unaffected.
- **Pro assets** are commercially licensed: Figma components generated from Pro definitions, complete application design files and Pro templates. Their terms come with their release. What a customer has generated stays usable after a membership ends.
- **The official libraries** come with Pro: the Engine's maintained Figma library, under Pro's license, and the UI/UX Icons Figma library, whose icons stay MIT under UI/UX Icons' notice. Their terms come with their release. Neither is published yet.
- **The definitions** stay MIT. Nothing here claims an exclusive right over them, or stops anyone from generating Figma files of their own from them, with the planner or with tools of their own.
- **A capability is done in Figma** when the planner maps it with parity to the resolved design, as the conformance tests check. Applying it in a file is verified where the plugin is maintained, and this repository's release doesn't wait for that.

## Public and private

The public repository says what Pro is. The private one says how it is built, run and sold.

| Public, in this repository                                      | Private, in `uiuxassets/uiuxengine-pro`                                 |
| --------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Every package, the registry format, the CLI, the MCP server     | Pro items, and the service with its sign-in, accounts and access        |
| Free blocks and their generated registry                        | Pro's roadmap, the architecture of its service, and its operations      |
| `access` as a field, and the tests that it changes nothing else | Prices, payment configuration, license keys, customer data, credentials |
| What is free and what is Pro, and the rules between them        | Research, providers and internal commercial decisions                   |

- **The test for a sentence in a public doc:** does someone need it to use the open Engine, or to know what Pro includes? A sentence about how the service is built, run or sold is private.
- **ADRs follow the same line.** A public ADR records what someone needs to understand, use, extend or contribute to the open Engine: public interfaces, formats, protocols and compatibility, licensing and contribution rules, and the commercial boundaries users can rely on. A decision that spans both repositories puts its public interface and guarantees in a public ADR, and its implementation in the private repository, without duplicating either. Public docs never link to private ones.
- **Decisions about this repository's own code stay public,** as ADRs written when that code is built. Signing in from the CLI is one: it changes public code, and gets a public ADR.
- **This is not a security measure.** Some of it becomes visible anyway, and the service is designed to be safe with its design known.
- Pro depends on `@uiuxengine/*` packages through their public entry points only: the ones listed in [scripts/api-surface.txt](../scripts/api-surface.txt), and those of the Figma planner ([ADR 0052](adr/0052-figma-planner-package.md)). The blocks and fixtures in this repository are held to the same rule by [scripts/boundaries.test.ts](../scripts/boundaries.test.ts), so nothing a Pro block needs is privileged.
- This repository never depends on Pro, and public builds never contain Pro files, commercial credentials or proprietary resources.
- UI/UX Icons stays open source and is never presented as a Pro asset.

## On uiuxengine.com

- **The site stays public and static,** built from this repository. Everything on it works signed out, and when Pro's service is down.
- **One catalogue.** Pro blocks appear in the same lists as free ones, with a Pro badge. Each has the same page as a free one, with a live preview and an inspector, and shows its source to a signed-in member ([ADR 0059](adr/0059-pro-items-on-the-site.md)).
- **A Pro block's contract is public, and its design and source are not.** Its props, slots, events, guidelines and one example are there for anyone to read. That grants no license to the block, which stays under the [Pro License Agreement](../apps/site/content/legal/pro-license.md).
- **An account is needed only for Pro:** seeing and installing Pro source, and using Pro's tooling. The workbench and its token export need none.
- **`/pro/` is the product page,** with what a membership includes, answers that link to the exact clause, and the prices. Its text is in [apps/site/content/pro.md](../apps/site/content/pro.md), and the prices come from outside this repository when the site is built.
- **The legal texts are pages of the site,** under [`/legal/`](https://uiuxengine.com/legal/), from [apps/site/content/legal/](../apps/site/content/legal/): the legal notice, the privacy policy, the Pro License Agreement and the Terms of Sale. Each has a version and a date.
- **Pro's sign-in and registry are a separate service,** built from the private repository. The free site doesn't depend on it, and a test checks that the site's output holds no Pro item, credential or source file.

## How Pro is delivered

Delivery uses the existing item model: a Pro block is installed and upgraded by the same CLI and lockfile as a free one, from a registry that checks access. The CLI signs in to such a registry with `uiuxengine login`, as it does to any that asks for it ([ADR 0055](adr/0055-registry-credentials.md)).

## The reference application and Pro

Milestone 13 builds a data-dense reference application ([ROADMAP.md](ROADMAP.md#milestone-13-a-data-reference-application)). A data explorer is a possible later Pro block. They relate like this:

- **The reference application validates the Engine.** It is a realistic application that is useful on its own, and it is never weakened to create a reason to buy.
- **A Pro block uses the same public capabilities.** What it adds is the installable form: blocks with definitions and Figma counterparts, installed and upgraded through the lockfile, with reusable workflows, configurations, application-level design resources and documentation.
- **Neither duplicates the other on purpose.** What the reference application needs from the Engine becomes an open-source primitive, and its own code stays application code, as the site's does ([ADR 0038](adr/0038-reference-application.md)).

## Pro is established first

Pro is established before Milestone 10 resumes, in the private repository, with its own roadmap ([ROADMAP.md](ROADMAP.md)). It becomes available when it is ready, not when it is announced. No outside validation or beta is a prerequisite. Until then, nothing in the open Engine changes: it needs no account and no service.

## Purchases

Pro is sold as a yearly membership, to businesses and independent professionals, through a merchant of record that handles payment and sales tax. The [Terms of Sale](../apps/site/content/legal/terms-of-sale.md) say who does what. No prices or rates appear in this repository.

## Hypotheses

- **What Pro adds:** advanced components and application blocks, a data explorer among them, application templates, premium design resources, and tooling across code, Figma and agents. What comes first, and in what order, isn't decided here.

## License terms

Decided:

- The Engine's packages, the Figma planner, the CLI, the MCP server, the site's code and free blocks: MIT ([LICENSE](../LICENSE)). The reasons, and what would reopen the choice, are in [ADR 0051](adr/0051-license-and-commercial-boundaries.md).
- The official Figma plugins and the official UI/UX Engine library: Pro's commercial license ([ADR 0051](adr/0051-license-and-commercial-boundaries.md#figma)). The UI/UX Icons Figma library comes with Pro, and its icons stay MIT.
- "UI/UX Engine" and "UI/UX Icons" are trademarks of Basic Atom. The MIT license covers the code, not the names: forks and derived products use their own names.

- **Pro's source:** the [Pro License Agreement](../apps/site/content/legal/pro-license.md). Each Pro block installs with a copy.
- **Two words.** The membership is what renews. The license is the text that says what a member may do with acquired source, and it doesn't end with the membership.
- **What a paid year acquires:** every version released during it, and each item's newest version when it started, downloaded or not. The member keeps those, to use, change and ship. A full refund undoes only its own year. New items, new versions and Pro's tooling need an active membership.

Open, until they are released: the terms of Pro's Figma assets, such as who may share or publish a library made from Pro definitions.

## Pricing

Prices are kept outside this repository, with the rest of the business planning. They never appear in code, docs or registry metadata.
