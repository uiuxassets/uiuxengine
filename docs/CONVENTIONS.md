# Conventions

## Code

- TypeScript strict mode, with `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax` and `erasableSyntaxOnly` (no enums, namespaces or parameter properties).
- ESM only. Relative imports use the `.ts` extension.
- Named exports only. Each package has an explicit public API in `src/index.ts`.
- Biome formats and lints. Run `pnpm lint` and `pnpm format`.
- No new runtime dependency without a reason recorded in the pull request, or an ADR when it is architectural.

## Naming

| Thing           | Convention                                    | Example                              |
| --------------- | --------------------------------------------- | ------------------------------------ |
| Component id    | `engine.{name}`                               | `engine.button`                      |
| Part id         | kebab-case, stable forever                    | `leading-icon`                       |
| Token path      | dot-separated, kebab-case segments            | `color.action.primary.bg-hover`      |
| CSS variable    | `--ue-` plus the token path with dashes       | `--ue-color-action-primary-bg-hover` |
| CSS class       | `ue-{name}`                                   | `ue-button`                          |
| Data attributes | `data-{prop}`, `data-part`, `data-has-{prop}` | `data-variant="primary"`             |
| Icon id         | the UI/UX Icons name                          | `chevron-down`                       |
| Action id       | dot-separated, host-defined                   | `analysis.run`                       |

Part ids, component ids and token paths are identities for Figma sync and agents. Renaming one is a breaking change.

## Definitions

- Contracts, designs and tokens are plain data built with helpers (`prop.enum`, `token`, `px`). Never put functions in them.
- A component folder contains `{name}.contract.ts`, `{name}.design.ts`, `{name}.platform.css` when needed, and tests. Don't add files a simple component doesn't need.
- After changing a definition, run `pnpm generate` and commit the generated files.

## Tests

- Unit tests live next to the code as `*.test.ts`. React tests run in a real browser (Vitest browser mode with Playwright) and include axe-core checks.
- Snapshot tests cover the manifest and generated CSS, so review shows exactly what changed.
- Test behavior and contracts, not implementation details.

## Documentation

- Mark capabilities as Implemented, Planned or Experimental.
- Record architectural decisions as ADRs in `docs/adr/`.
- Keep docs short and aligned with the code.
