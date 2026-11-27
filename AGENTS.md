# Agent instructions

UI/UX Engine is a framework-independent interface SDK. One serializable definition per component drives React, Figma and declarative specs. Read the relevant doc before changing an area:

| Area                                     | Read                                               |
| ---------------------------------------- | -------------------------------------------------- |
| Package boundaries and data flow         | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)       |
| Contracts, design definitions, renderers | [docs/COMPONENT-MODEL.md](docs/COMPONENT-MODEL.md) |
| Tokens, themes, density                  | [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md)     |
| Icons                                    | [docs/ICONOGRAPHY.md](docs/ICONOGRAPHY.md)         |
| Naming, code style, tests                | [docs/CONVENTIONS.md](docs/CONVENTIONS.md)         |
| Why things are the way they are          | [docs/adr/](docs/adr/README.md)                    |

## Rules

- `@uiuxengine/core`, `@uiuxengine/tokens` and `@uiuxengine/components` must not depend on React, the DOM, Figma or any icon library.
- Contracts, design definitions and tokens are pure data. No functions, classes or non-JSON values.
- Never hand-edit files in `generated/`. Change the source definition and run `pnpm generate`.
- Use UI/UX Icons through `@uiuxicons/*` packages only, with per-icon imports (`@uiuxicons/react/icons/<name>`). Never import the barrel, copy SVGs, or add another icon library.
- Icon ids must exist in `@uiuxicons/core/uiuxicons.json`. Don't guess names.
- Don't add dependencies, packages or abstractions without a concrete need. Record significant decisions as an ADR.
- Before finishing: `pnpm lint && pnpm typecheck && pnpm test`.
