# Security policy

## Supported versions

Only the latest published version of the `@uiuxengine/*` packages receives security fixes. Before 1.0, fixes ship in a new patch or minor release; please upgrade.

## Reporting a vulnerability

Please do **not** open a public issue for a security vulnerability. Report it privately:

- GitHub: [private vulnerability reporting](https://github.com/uiuxassets/uiuxengine/security/advisories/new)
- Email: [hello@uiuxengine.com](mailto:hello@uiuxengine.com) with the subject "SECURITY"

Include a description, steps to reproduce, and the affected package, command or page.

## What to expect

- An acknowledgement within 7 days.
- A fix or mitigation plan for confirmed issues, released as soon as practical, with credit to the reporter unless you prefer otherwise.

## Scope

- The npm packages `@uiuxengine/tokens`, `core`, `components`, `react`, `cli` and `mcp`.
- The public registry at `uiuxengine.com/r/` and the blocks in it.
- The Figma planner in `packages/figma/`.
- The [uiuxengine.com](https://uiuxengine.com) site and this repository's build and release workflows.

## What the tools trust

- **Blocks are source code.** `uiuxengine add` copies a block's files into your project, and your build runs them. Install from registries you trust, as you would npm packages. The CLI validates every item, keeps its files inside your blocks folder, checks the item's hash, and runs nothing itself.
- **The MCP server runs your project's code.** It loads `uiuxengine.config.ts` and your block definitions to know what is installed. It never writes files, installs anything or opens a network connection unless your project configures a registry.
- **The localhost Figma server** (`uiuxengine figma --serve`) listens on localhost only and answers only requests that carry its secret path, which the plugin is given once.
