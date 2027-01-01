# Agent instructions

UI/UX Engine is a framework-independent interface SDK. One serializable definition per component drives React, Figma and declarative specs. Read the relevant doc before changing an area:

| Area                                     | Read                                                                                                                                                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Package boundaries and data flow         | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)                                                                                                                                                |
| Contracts, design definitions, renderers | [docs/COMPONENT-MODEL.md](docs/COMPONENT-MODEL.md)                                                                                                                                          |
| Tokens, color mode, theme, density       | [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md)                                                                                                                                              |
| Icons                                    | [docs/ICONOGRAPHY.md](docs/ICONOGRAPHY.md)                                                                                                                                                  |
| Blocks, registry, CLI, lockfile, MCP     | [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md)                                                                                                                                                |
| Free and Pro, public and private         | [docs/COMMERCIAL.md](docs/COMMERCIAL.md)                                                                                                                                                    |
| Releases, npm, registry snapshots        | [docs/RELEASING.md](docs/RELEASING.md)                                                                                                                                                      |
| uiuxengine.com (`apps/site`)             | [docs/adr/0021-site.md](docs/adr/0021-site.md), [0038](docs/adr/0038-reference-application.md), [0044](docs/adr/0044-application-shell.md), [0069](docs/adr/0069-site-as-an-application.md) |
| What to build next, and why              | [docs/GAPS.md](docs/GAPS.md)                                                                                                                                                                |
| Naming, code style, tests                | [docs/CONVENTIONS.md](docs/CONVENTIONS.md)                                                                                                                                                  |
| Why things are the way they are          | [docs/adr/](docs/adr/README.md)                                                                                                                                                             |

## Rules

- `@uiuxengine/core`, `@uiuxengine/tokens` and `@uiuxengine/components` must not depend on React, the DOM, Figma or any icon library.
- Contracts, design definitions and tokens are pure data. No functions, classes or non-JSON values.
- Ids are full `namespace.name` ids everywhere but specs, where Engine aliases are allowed. A new definition belongs to a definition set in its own namespace.
- A block is a definition plus React source in `registry/blocks/<name>/`. No package depends on `registry/`, and blocks, fixtures and the site import only public entry points.
- Never edit `registry/releases/` or a released schema in `registry/schema/`; a fix is a new release, and a new item format gets a new schema folder. Snapshots stay forever. A released schema that no snapshot and no current format names may be removed with a release, until 1.0.
- The site's guides are in `apps/site/content/`. Commands in docs run Engine tools by their scoped names: `npx @uiuxengine/cli …` and `npx @uiuxengine/mcp`.
- `access` is registry metadata only. Never let it reach a definition, the manifest, CSS or Figma, and keep commercial code, credentials and Pro files out of this repository. Public docs and ADRs say what Pro includes, never how its service is built, run or sold: a decision about how the service or Pro is built is recorded in the private repository ([docs/COMMERCIAL.md](docs/COMMERCIAL.md#public-and-private)).
- The MCP server only reads. Its tools never write files or install anything.
- Never hand-edit files in `generated/`. Change the source definition and run `pnpm generate`.
- Use UI/UX Icons through `@uiuxicons/*` packages only, with per-icon imports (`@uiuxicons/react/icons/<name>`). Never import the barrel, copy SVGs, or add another icon library.
- Icon ids must exist in `@uiuxicons/core/uiuxicons.json`. Don't guess names.
- Until 1.0, prefer the clean rule over compatibility: rename or remove what is wrong, with no aliases, fallbacks or migrations, and name the break in the changelog. Only what is published stays as it was: npm versions and registry snapshots. Figma files are recreated, not migrated. Docs and ADRs say what is true now, with no notes about earlier versions. This ends with 1.0 ([ADR 0009](docs/adr/0009-version-policy.md)).
- Don't add dependencies, packages or abstractions without a concrete need. Record significant decisions as an ADR.
- Never push, publish to npm, tag a release, change repository settings or deploy without explicit approval.
- Release seldom, and a lot at once. Work on the next release merges into the `next` branch, and `next` merges into `main` with the release. A change to `docs`, `apps/site` or `scripts` that can't wait merges into `main`, and `next` is rebased on it. Nothing under `packages/` or `registry/` reaches `main` before its release, because the site can't deploy while those folders differ from the latest tag ([docs/RELEASING.md](docs/RELEASING.md#between-releases)).
- End a task clean: the work is merged or in an open PR, nothing of yours is uncommitted, the checkout is back on an up-to-date `main`, and the worktrees and merged branches you made are removed. Never discard or commit changes you didn't make; report them.
- Before finishing: `pnpm lint && pnpm typecheck && pnpm test`. After changing the CLI, the MCP server, a block or what packages export, also `pnpm build && pnpm pack:check && pnpm block:check`.
