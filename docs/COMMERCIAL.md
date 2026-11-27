# Commercial strategy

Status: **Planned.** No commercial code, accounts, billing or licensing infrastructure exists, and none belongs in this repository.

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

## Boundaries

- Engine Pro lives in the private `uiuxassets/uiuxengine-pro` repository and depends on public `@uiuxengine/*` packages. This repository never depends on it.
- Pro resources use the same contracts, tokens, density and UI/UX Icons. There is no separate proprietary component architecture.
- Purchased source code works offline, without runtime license checks.
- UI/UX Icons stays open source and is never presented as a Pro asset.
- Engine Cloud is considered only after validated demand for hosted services.

## Pricing

Prices are kept outside this repository, with the rest of the business planning. They never appear in code, docs or registry metadata.
