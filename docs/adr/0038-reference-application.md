# 0038: The documentation site is the reference application

## Status

Accepted for 0.5.0. It extends [ADR 0021](0021-site.md), which stays: the site is still static HTML built from the definitions, with islands, deployed with releases. Its layout is amended by [ADR 0044](0044-application-shell.md), proposed for Milestone 8, which turns the workspace into an application shell.

## Context

uiuxengine.com documents the Engine with the Engine. Its pages are built from the contracts and designs, and it uses the packages through their public entry points like any project ([ADR 0021](0021-site.md)). It reads like a documentation website, though: a header, an article and a footer, a matrix of every variant, tables of props, and a spec editor.

Professional tools are dense, inspectable and live. A person who wants to know whether the Engine suits one should be able to browse components, change their props and states, see which tokens draw each part, change those tokens, and take the result into their own project and Figma file. That is an application, and building it with the Engine tests the Engine the way an outside project would.

Two risks pull in opposite directions. Building many components before the foundation settles means revisiting each one when it changes. Building abstractions before anything needs them means guessing. A real application that consumes the Engine gives evidence for both: it shows which components are missing and which parts of the model don't fit.

## Decision

### The site is a consumer

- It uses `@uiuxengine/*` through the public entry points in `scripts/api-surface.txt` only, as [scripts/boundaries.test.ts](../../scripts/boundaries.test.ts) already enforces. It has no private API, undocumented styling hook or workaround inside the Engine because it lives in the same repository.
- What the site builds on top is application code in `apps/site`. An outside developer could write the same code against the same packages.
- Code the site writes that another consumer later needs, such as an MCP tool or the CLI, moves into a package then, not before. Code the CLI and the site both need from the start goes into a package from the start.

### Evidence, triage and the gap log

- Every capability the site needs is triaged into one of four outcomes:
  - **existing**: a public API already does it;
  - **primitive**: a reusable Engine capability, a component or a change to the model, with an ADR when it's architectural;
  - **block**: a composition distributed through the registry;
  - **application**: code that belongs to the site alone.
- When the site works around a missing capability, the workaround goes into [the gap log](../GAPS.md) with its source and its triage. The site isn't the only source: an external project, an agent use case, an accessibility finding or community feedback count the same.
- A component is built because the gap log asks for it, never to fill out the catalogue. An Engine change the site asks for must pass the test "would an outside project need this?", and is tested in its package, not only through the site.
- Contracts and designs get no field that only the documentation reads. A field is added when agents, Figma or JSON Schema benefit too, and the rest is derived.

### The workspace and the workbench

- **Layout.** Component, block and token pages are a three-column workspace: a sidebar `nav`, then `main` with a content column and an inspector column. Guides are two columns. It's the site's own CSS on the Engine's tokens. Resizable panels and a reusable shell aren't part of it: they wait for the Engine to need them, and a complete workspace template is Engine Pro's ([COMMERCIAL.md](../COMMERCIAL.md)). Amended by [ADR 0044](0044-application-shell.md): every page is laid out as an application shell, with regions that scroll on their own, adapt to the window and keep their state. It's still application code. Panels resize once the Engine has a Splitter, and whether a workspace template is a free block or Engine Pro's is decided once the shell has settled.
- **One workbench island per page.** Islands are separate React roots, so a page's stage, inspector, code and tokens are one island. Its wrapper uses `display: contents` so its parts are the columns of `main`'s grid, while the reference sections stay static HTML outside it. `main` itself never uses `display: contents`, which some browsers drop from the accessibility tree.
- **Generated controls.** The inspector's controls come from the contract and the design: axes, state dimensions, text and number props, icon and content slots, controllable state and constraints. There is no inspector written for one component.
- **Scenarios.** A preview may use declarative scenarios: a container an item needs, sample content, or a curated example. They are spec-shaped data in the site, and a test validates each one against the contracts. A sample that would help Figma and agents too belongs in the design's placeholders instead.
- **Plain React.** The workbench is a host written in React, not a spec. It uses Engine components where they exist and native HTML where they don't, and each native stand-in goes in the gap log.

### Releases and stages

- `main` deploys the site only while `packages/` and `registry/` match the latest release ([ADR 0019](0019-releases.md)). Work that changes only `apps/site` and `docs` can deploy between releases. Work that needs an Engine change ships with the release that brings it.
- Large site milestones come in stages, each with a gate, and the first stage avoids Engine changes where it can. When a later stage meets an architecture problem it can't settle well, it becomes its own milestone; the earlier stage stands on its own.

## Consequences

- The Engine has a second real consumer in the repository, held to the rules a third party or Engine Pro follows. A change that breaks projects breaks the site's build and tests too.
- Which components come next is decided by recorded evidence, and each entry says where it came from.
- Every component and block gets its workbench with no site changes. A component the generator can't describe exposes a gap in the model or the generator, not a page to write by hand.
- The site gets more JavaScript on its component pages. The reference sections stay static, so pages still read without it and search engines still index them.
