# Commercial strategy

Status: **Planned.** The only commercial structure in this repository is the `access` field of registry items. No accounts, billing, licensing servers, private registries or commercial code exist here, and none belongs here.

Pro, Studio and Cloud are the names used within the UI/UX Engine ecosystem: on the site, in the docs and in the repository. UI/UX Engine Pro, UI/UX Engine Studio and UI/UX Engine Cloud are their full names, for standalone or external communication.

This document holds three kinds of statement, and says which is which:

- **Decisions** that accepted ADRs and the code already hold, such as access as metadata and one registry format.
- **Proposed policy,** in [ADR 0051](adr/0051-license-and-commercial-boundaries.md), which stays Proposed until the maintainer accepts it.
- **Hypotheses:** the terms of the Pro license, what Pro adds after its first release, Studio and Cloud. None is a commitment.

## Structure

Proposed policy, in [ADR 0051](adr/0051-license-and-commercial-boundaries.md). One open foundation, and one commercial product. Nothing in the Pro list exists yet.

**Free, under MIT, in this repository:**

- The six packages, the registry format, and the standard components and blocks.
- Customizing in code: token overrides, component entries and a project's own components.
- The documentation site and its workbench, with no account. Exporting `engine.tokens.json` is part of that.
- The official Figma library: the Engine's own components and variables.

**Pro, under a commercial license, planned:**

- **The planned first capability:** Figma sync of a project's own design system. Its precise boundary waits for an audit of the plugin.
- **Possible later:** advanced components and application blocks.
- **Future opportunities, not products today:** Studio and Cloud.

**Rules:**

- Released versions keep their license. What was published under MIT stays MIT.
- A capability's tier is a deliberate decision, made before its first release. Until the official launch of Pro it can change in a later version, and a stricter policy is set at the launch.
- Two things stay free whatever else changes: the official Figma library, and customizing in code with the workbench's token export.
- Pro may build on free capabilities and offer enhanced versions of them.
- A customer's application keeps working without a commercial service, a runtime license check or a renewed membership.
- The public Engine builds, tests and works with no private dependency.

The first commercial capability doesn't define the Engine, which is described by what it is for: interfaces across code, Figma and agents.

## Three tiers, one format

| Tier           | What                                               | How a project gets it                           | Access           |
| -------------- | -------------------------------------------------- | ----------------------------------------------- | ---------------- |
| npm components | Tokens, core, components, React, CLI and MCP       | `npm install @uiuxengine/*`                     | Open source      |
| Free blocks    | Definitions plus React source, such as Empty State | `engine add` from uiuxengine.com                | `access: "free"` |
| Pro blocks     | The same, for application experiences              | `engine add` from a registry that checks access | `access: "pro"`  |

All three use the same contracts, design definitions, tokens, density, UI/UX Icons, manifest, CSS, Figma sync and specs. A Pro block is a block ([ADR 0016](adr/0016-blocks.md)) whose registry item says `access: "pro"` ([ADR 0017](adr/0017-registry-items.md)), installed and upgraded by the same CLI with the same lockfile. There is no separate proprietary architecture.

## Access is metadata

- A definition's namespace says who publishes it. Whether it is free or paid is only on its registry item.
- Changing `access` changes no id, CSS class, manifest hash, item hash or Figma node id. `apps/figma-plugin/src/plan/access.test.ts` proves it, so a block can move between tiers without breaking a project or a Figma file.
- Nothing in the Engine reads `access` except to report it: the agent index and the MCP server show it, so an agent can say a block is Pro before suggesting it.
- Enforcing access is a Pro registry's job: it decides who may download an item. Downloaded files are source the customer owns, and work offline without runtime license checks.

## License, tier and the item hash

Proposed policy, in [ADR 0051](adr/0051-license-and-commercial-boundaries.md):

- **Four different things.** A license is the rights a recipient has to the files they received. Access is who may download an item. A tier is whether the product offers an item as free or as Pro. The item hash is release integrity.
- **A tier is decided before an item's first release,** by the rules under [Structure](#structure). Moving an item between tiers breaks nothing, as above. Released versions stay MIT, in snapshots that never change ([ADR 0020](adr/0020-registry-snapshots.md)).
- **The hash decides no rights.** `itemHash` covers `license` and leaves out `access`, so a changed license is a new hash and a new version, and a changed access alone isn't.

## Figma

Proposed policy, in [ADR 0051](adr/0051-license-and-commercial-boundaries.md). Each line states a license, not who owns a file:

- **The plugin** is MIT code in every version released so far, and syncs any project. How project-specific sync becomes part of Pro, and what stays MIT for good, is decided after an audit of the plugin. If that changes what stays MIT, ADR 0051 and this document say so.
- **Engine-provided assets** are licensed under MIT: the variables, styles and component sets the plugin generates from the open-source definitions, and the Figma counterparts of free blocks.
- **User-created content,** what a person designs in their own file, is their own work. The Engine's license grants nothing over it and takes nothing from it.
- **Pro assets** are commercially licensed: Figma components generated from Pro definitions, complete application design files and Pro templates. Their terms are subject to legal review. What a customer has generated stays usable after a membership ends.
- **An official library.** Any official core Figma library the project publishes, a Figma Community file included, is free, and its Engine-provided assets are MIT. It covers every component the open-source Engine ships, and is never a deliberately limited version of Pro. None exists today.

## Public and private

The public repository says what Pro is. The private one says how it is built, run and sold.

| Public, in this repository                                      | Private, in `uiuxassets/uiuxengine-pro`                                 |
| --------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Every package, the registry format, the CLI, the MCP server     | Pro items, and the service with its sign-in, accounts and access        |
| Free blocks and their generated registry                        | Pro's roadmap, the architecture of its service, and its operations      |
| `access` as a field, and the tests that it changes nothing else | Prices, payment configuration, license keys, customer data, credentials |
| What is free and what is Pro, and the rules between them        | Research, providers and internal commercial decisions                   |

- **The test for a sentence in a public doc:** does someone need it to use the open Engine, or to know what Pro includes? A sentence about how the service is built, run or sold is private.
- **Decisions about this repository's own code stay public,** as ADRs written when that code is built. Signing in from the CLI is one: it changes public code, and gets a public ADR.
- **This is not a security measure.** Some of it becomes visible anyway, and the service is designed to be safe with its design known.
- Pro depends on published `@uiuxengine/*` packages through their public entry points only, the ones listed in [scripts/api-surface.txt](../scripts/api-surface.txt). The blocks and fixtures in this repository are held to the same rule by [scripts/boundaries.test.ts](../scripts/boundaries.test.ts), so nothing a Pro block needs is privileged.
- This repository never depends on Pro, and public builds never contain Pro files, commercial credentials or proprietary resources.
- UI/UX Icons stays open source and is never presented as a Pro asset.

## On uiuxengine.com

Today, **`/pro/`** is a static page that says what Pro will be. It has no prices, accounts, forms or checkout, and its text is in [apps/site/content/pro.md](../apps/site/content/pro.md).

Planned, for when Pro is available:

- **The site stays public and static,** built from this repository. Everything on it works signed out, and when Pro's service is down.
- **One catalogue.** Pro components and blocks appear in the same lists as free ones, with a Pro badge and a preview. Their source is shown to a signed-in member.
- **An account is needed only for Pro:** seeing and installing Pro source, and Figma sync. The workbench and its token export need none.
- **`/pro/` is the product page,** with the sizes, the prices and checkout once Pro is on sale.
- **Pro's sign-in and registry are a separate service,** built from the private repository. The free site doesn't depend on it, and a test checks that the site's output holds no Pro item, credential or source file.

## The first release

Planned. Each part gets its own decisions before it is built.

- **The first capability is project-specific Figma sync.** Its precise boundary waits for the audit of the plugin, and the decision that follows it.
- **The first Pro block is the multi-panel workspace,** which the released components can build today. It is the reference for commercial distribution and the first thing a membership includes: a real block that stays in the catalogue. It comes with no Pro component unless the block needs one.
- **Delivery uses the existing item model.** A Pro block is installed and upgraded by the same CLI and lockfile as a free one, from a registry that checks access. What the CLI needs for that, such as signing in, is decided in a public ADR when it is built.

## The reference application and Pro

Milestone 13 builds a data-dense reference application ([ROADMAP.md](ROADMAP.md#milestone-13-a-data-reference-application)). A data explorer is a possible later Pro block. They relate like this:

- **The reference application validates the Engine.** It is a realistic application that is useful on its own, and it is never weakened to create a reason to buy.
- **A Pro block uses the same public capabilities.** What it adds is the installable form: blocks with definitions and Figma counterparts, installed and upgraded through the lockfile, with reusable workflows, configurations, application-level design resources and documentation.
- **Neither duplicates the other on purpose.** What the reference application needs from the Engine becomes an open-source primitive, and its own code stays application code, as the site's does ([ADR 0038](adr/0038-reference-application.md)).

## Pro is established first

Pro is established before Milestone 10 resumes, in the private repository, with its own roadmap ([ROADMAP.md](ROADMAP.md)). It becomes available when it is ready, not when it is announced. No outside validation or beta is a prerequisite. Until then, nothing in the open Engine changes: it needs no account and no service.

## Purchases

Planned. Pro is sold as a membership, through a merchant of record that handles payment and sales tax. The provider is named when checkout exists. No prices or rates appear in this repository.

## Hypotheses

- **Who Pro is for.** Teams with designers and a design system, who would value their own components in Figma, and solo developers, who would value a finished starting point.
- **What Pro adds later:** advanced components and application blocks, a data explorer among them, application templates and premium design resources.
- **Studio.** The site's workbench and token editor could grow into professional tooling. It can start local-first: theme editing, component customization, density, saved local projects, import and export need no backend. Hosted persistence, sync across devices, collaboration and governance may justify one later. What a local-first Studio would charge for is open, since the site's code is MIT and static. Milestone 10 is not Studio ([ROADMAP.md](ROADMAP.md#milestone-10-the-theme-and-component-workbench)).
- **Cloud.** Hosted registries, sync and governance.

Studio and Cloud are future opportunities, not products, and nothing in the Engine depends on them.

## License terms

Decided:

- The Engine's packages, the CLI, the MCP server, the Figma plugin as released, the site's code and free blocks: MIT ([LICENSE](../LICENSE)). The reasons, and what would reopen the choice, are in [ADR 0051](adr/0051-license-and-commercial-boundaries.md).
- "UI/UX Engine" and "UI/UX Icons" are trademarks of UI/UX Assets. The MIT license covers the code, not the names: forks and derived products use their own names.

Hypotheses, not decisions, and subject to legal review before anything is sold:

- **The membership.** Annual, renewing automatically, in two sizes, Solo and Team, chosen by the buyer with no seat management.
- **Two words.** The membership is what renews. The license is the text that says what a member may do with acquired source, and it doesn't end.
- **When a membership ends,** the customer keeps the acquired source, to use, change and ship, and the Figma assets already generated. New Pro items, new versions and commercial automation such as sync need an active membership.
- **What the Pro license has to cover:** commercial use, changing the source, redistribution, sharing with collaborators, use by one person or by an organization, refunds and disputes, and what lasts after a membership ends. Redistributing Pro source as a block library or template is not expected to be allowed.
- **Pro Figma assets:** who may generate Figma components from a Pro definition, and who may share or publish the resulting library, is open.

## Pricing

Prices are kept outside this repository, with the rest of the business planning. They never appear in code, docs or registry metadata.
