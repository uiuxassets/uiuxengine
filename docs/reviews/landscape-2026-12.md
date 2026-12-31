# Landscape, December 2026

A comparison of the Engine with tools that work at the same layers, written while planning the reference application shell ([ADR 0044](../adr/0044-application-shell.md)) and Milestones 8 to 12 in the [roadmap](../ROADMAP.md). It records what each tool does and what the Engine takes from it. It doesn't describe current behavior, which belongs in the docs, and the tools will have changed by the time it's read.

## Scope and method

- **Tools.** UI SDK, shadcn/ui, json-render and A2UI, and Figma's MCP server with Code Connect, as documented on their sites on 6 December 2026. OpenUI, ReUI and MUI, and what changed in the others, on 31 December 2026.
- **The Engine's position.** One serializable definition per component, styled with tokens, synced to Figma as native components and variables, and rendered from specs that are validated against contracts, icons and authorized actions. None of the tools below covers all four.
- **Outcomes.** Each finding is **adopt** (on the roadmap), **consider** (waits for evidence in the [gap log](../GAPS.md)) or **skip**.

## UI SDK

[UI SDK](https://ui-sdk.dev) (Vercel, `vercel-labs/ui`, 0.1.0 beta, Apache 2.0) is a library of more than 50 behaviors, such as popups, selection, typeahead, roving focus, resizing, reordering and virtualization. A primitive combines behaviors with state and parts, and adapters render it in React, Vue, Svelte, Solid, Angular and Web Components. More than 50 unstyled components are built from the same behaviors, Resizable among them. Agents are the intended author: a skill and Markdown docs ship inside the packages. `createAgent` lets an agent read mounted components' state and call their actions, without screenshots, and exposes `snapshot`, `act` and `query` to a browser's agent through WebMCP. Changes an agent makes carry `source: "agent"`, and the app can refuse them.

- **Adopt:** agent docs inside the packages, so an agent finds them in `node_modules`, and an `AGENTS.md` snippet in the installation guide.
- **Adopt:** roving focus and orientation as behaviors in core (Milestone 9, composite navigation), and a Splitter with keyboard resizing, minimum sizes and nesting (Milestone 9, panels). Their Resizable is a useful reference for the contract.
- **Consider:** an agent bridge. The Engine's contracts already declare each component's controllable state and its events, and actions already distinguish human and agent sources and authorize agents ([ADR 0031](../adr/0031-action-provenance-and-binding.md)). Listed after Milestone 12 as agent operation.
- **Skip:** adapters for other frameworks, and unstyled components. The Engine's value is that one definition is styled by tokens and reaches Figma.

## shadcn/ui

Source components and blocks distributed through registries, with a CLI and an MCP server that lists, searches, views and installs registry items, and returns install commands and examples. In 2026 it added registries served from GitHub repositories, server-side search and AI Elements, components for agentic interfaces. Sidebars and complete application shells are free blocks.

- **Already equivalent:** the Engine's registry, CLI, lockfile and read-only MCP server ([ADR 0016](../adr/0016-blocks.md), [ADR 0018](../adr/0018-agent-access.md)).
- **Consider:** search in the MCP server, when the registry is large enough to need it.
- **Informs:** whether a workspace template becomes a free block or stays Pro, which is decided once the site's shell has settled (Milestone 12).

## json-render and A2UI

[json-render](https://json-render.dev) (Vercel) defines a catalog of components and actions with Zod schemas, generates a system prompt from it (`catalog.prompt()`), validates generated specs and exports JSON Schema. Renderers exist for React, React Native, email and video, with streaming and patches. [A2UI](https://a2ui.org) defines catalogs as JSON Schema files, shared by agent and client under a `catalogId`, with data-model bindings. Its basic catalog starts with layout widgets: `Column`, `Row`, `Text` and `Button`.

- **Already equivalent:** validated specs from an approved registry, JSON Schema export and `describeRuntime`, with authorship and action authorization that neither has in the same form ([ADR 0028](../adr/0028-runtime-state-and-actions.md), [ADR 0031](../adr/0031-action-provenance-and-binding.md)).
- **Adopt:** a layout container in specs, which both treat as basic (Milestone 11).
- **Consider:** prompt text generated from `describeRuntime`, and protocol adapters, which [ADR 0035](../adr/0035-reactive-runtime.md) already lists.

## Figma's MCP server and Code Connect

Figma's MCP server gives agents the design context of a selection. For a component connected with Code Connect, it includes the import, a snippet that maps Figma properties to code props, and instructions. Code Connect needs a paid plan with a Dev or Full seat. Variables can carry code syntax, such as `var(--color-bg-primary)` for the web, which Dev Mode and the MCP server show.

- **Already done:** the plugin sets each variable's code syntax to its CSS variable.
- **Adopt:** each component set's description carries the import and an example in JSX, taken from the agent index, so an agent reading a Figma file writes Engine code on any plan.
- **Consider:** generating Code Connect files from the definitions, when a team on a paid plan asks for it.

**Since then:** the server also writes to the canvas, with `use_figma`, and manages a file's guidelines in bulk since 16 December 2026. Code Connect 2.2.0 came out on 9 December.

- **Consider:** what our own plugin adds once any agent can draw in a file. The answer is exactness: the planner gives the same nodes, variables and ids from the same definition each time, and a second sync changes only what changed. An agent that draws from a description gives neither.
- **Consider:** a component's guidelines in Figma's own format, from the contract, when a team that uses them asks.

## OpenUI

[OpenUI](https://www.openui.com) (Thesys) is a language for interfaces that a model writes, OpenUI Lang, with a renderer that draws it line by line as it streams. It works with a project's own components as well as its own. Its benchmark, over 46 interfaces, reports 1,362 output tokens on average, 58% fewer than json-render and 52% fewer than A2UI. These are its own figures, and nobody here has repeated them. A paid cloud adds a gateway, automatic repair and review.

- **Adopt:** measuring. Once specs can lay out several components, the same screens are written as our specs, A2UI and OpenUI Lang, and their tokens counted (Milestone 11). The result decides whether exporting contracts to either format is worth an ADR.
- **Consider:** drawing a spec while it streams. A spec is validated as a whole today, which is what makes it safe to act on.
- **Skip:** a language of our own. A spec is JSON that any tool can check against a schema, and the contracts, not the syntax, are what the Engine adds.

## ReUI

[ReUI](https://reui.io) builds on shadcn/ui: 1,265 free components and patterns, 27 primitives of its own, and 726 Pro blocks in 83 categories. Each comes on a choice of base, Base UI, Radix or UI SDK. It has a free MCP server, skills and a free Figma kit. A Pro block has the same live preview as a free one, for everyone, with only its source and install locked. A category page carries a brief for agents, Markdown and the query to use over MCP.

- **Adopt:** the same page for free and Pro, with only the source locked ([ADR 0059](../adr/0059-pro-items-on-the-site.md)).
- **Consider:** a brief for agents on each list page, once there are enough blocks to choose between. `llms.txt` has each block's guidelines today.
- **Skip:** competing on the number of blocks. One of ours is a definition that also reaches Figma and specs, which costs more to make and is worth more to keep.

## MUI

[MUI](https://mui.com) released version 9 in April 2026. Its paid components, such as the Data Grid's Pro and Premium versions, have public documentation and API pages, and run in public demos. Its MCP server has tools to read the docs, and one that generates React code with an API key.

- **Adopt:** public documentation of what is paid, which MUI has had for years. A contract is a block's API page.
- **Informs:** Milestone 13. The Data Grid's free, Pro and Premium features are a tested list of what people expect of a data table, and in what order.
- **Skip:** a server that generates code. Ours only reads, and the agent writes.

## What changed in the others

- **UI SDK** has behaviors for the same six frameworks, and ReUI now offers it as a base, beside Base UI and Radix. That makes it a layer others build on, not a competitor of the Engine's definitions.
- **A2UI** has renderers for React, Lit, Angular, Flutter, SwiftUI and Compose. It is the closest to a common format for interfaces that agents send.
- **json-render** binds state in its specs and exports code.
- **shadcn/ui** added registries from private GitHub repositories in August 2026, and components for agentic interfaces, such as Trace and Code Block, in October.

## What this leaves the Engine to do best

The tools above each make one part easier: behaviors, blocks, generated interfaces or drawing in Figma. None holds one definition that design, code and agents all follow. The largest gap on the Engine's side is that a spec has one root component, so an agent can fill in a component and not yet compose a screen.


- Customization that reaches every channel: a component and a theme changed once, visually, and exported as configuration that reaches React, the manifest, Figma and agents (Milestone 10).
- Dense, accessible application patterns built on one foundation, demonstrated by the site's shell (Milestones 8, 9 and 12).
- Interfaces agents build that stay safe: validated, authored specs with layout and shared state, and no code (Milestone 11).
