# Landscape, December 2026

A comparison of the Engine with tools that work at the same layers, written while planning the reference application shell ([ADR 0044](../adr/0044-application-shell.md)) and Milestones 8 to 12 in the [roadmap](../ROADMAP.md). It records what each tool does and what the Engine takes from it. It doesn't describe current behavior, which belongs in the docs, and the tools will have changed by the time it's read.

## Scope and method

- **Tools.** UI SDK, shadcn/ui, json-render and A2UI, and Figma's MCP server with Code Connect, as documented on their sites on 6 December 2026.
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
- **Informs:** whether a workspace template becomes a free block or stays Engine Pro, which is decided once the site's shell has settled (Milestone 12).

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

## What this leaves the Engine to do best

- Customization that reaches every channel: a component and a theme changed once, visually, and exported as configuration that reaches React, the manifest, Figma and agents (Milestone 10).
- Dense, accessible application patterns built on one foundation, demonstrated by the site's shell (Milestones 8, 9 and 12).
- Interfaces agents build that stay safe: validated, authored specs with layout and shared state, and no code (Milestone 11).
