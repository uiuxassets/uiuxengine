# Commercial strategy

Status: **Planned.** The only commercial structure in this repository is the `access` field of registry items. No accounts, billing, licensing servers, private registries or commercial code exist here, and none belongs here.

## Principle

Free capabilities, paid solutions. The open-source framework is complete and useful on its own. Engine Pro sells sophisticated application experiences built with the same public APIs.

| Open source          | Engine Pro                           |
| -------------------- | ------------------------------------ |
| Data grid primitives | Complete data explorer               |
| Selection behaviors  | Spreadsheet editor                   |
| Panel resizing       | Multi-panel workspace                |
| Chart primitives     | Analytics application                |
| Agent action model   | Agent management console             |
| Generative rendering | Generative workspaces                |
| Figma sync           | Code and Figma application templates |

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

## Public and private

| Public, in this repository                                      | Private, elsewhere                                                |
| --------------------------------------------------------------- | ----------------------------------------------------------------- |
| Every package, the registry format, the CLI, the MCP server     | Pro blocks, in the private `uiuxassets/uiuxengine-pro` repository |
| Free blocks and their generated registry                        | The Pro registry, its accounts and its access checks              |
| `access` as a field, and the tests that it changes nothing else | Prices, license keys, customer data and credentials               |

- Pro depends on published `@uiuxengine/*` packages through their public entry points only, the ones listed in [scripts/api-surface.txt](../scripts/api-surface.txt). The blocks and fixtures in this repository are held to the same rule by [scripts/boundaries.test.ts](../scripts/boundaries.test.ts), so nothing a Pro block needs is privileged.
- This repository never depends on Pro, and public builds never contain Pro files, commercial credentials or proprietary resources.
- UI/UX Icons stays open source and is never presented as a Pro asset.
- Engine Cloud is considered only after validated demand for hosted services.

## On uiuxengine.com

- **`/pro/`** is a static page that says what Engine Pro will be. It has no prices, accounts, forms or checkout, and its text is in [apps/site/content/pro.md](../apps/site/content/pro.md).
- **The Pro registry** will be its own service on `pro.uiuxengine.com`, built from the private repository. GitHub Pages serves only open-source docs and distribution, and a test checks that the site's output holds no Pro item, credential or source file.
- The private repository and the Pro registry don't exist yet. Creating them is a separate step.

## License terms (hypotheses, not decisions)

- The Engine's packages, the CLI, the MCP server and free blocks: MIT.
- Pro blocks: a commercial license per developer or team, for use in any number of end products, with the source owned and editable after download and no runtime checks. Redistributing Pro source as a block library or template is not allowed.
- "UI/UX Engine" and "UI/UX Icons" are trademarks of UI/UX Assets. The MIT license covers the code, not the names: forks and derived products use their own names.

## Pricing

Prices are kept outside this repository, with the rest of the business planning. They never appear in code, docs or registry metadata.
