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
| Component id    | `{namespace}.{name}`, `engine` for the Engine | `engine.button`, `acme.data-grid`    |
| Part id         | kebab-case, stable forever                    | `leading-icon`                       |
| Token path      | dot-separated, kebab-case segments            | `color.action.primary.bg-hover`      |
| CSS variable    | `--ue-` plus the token path with dashes       | `--ue-color-action-primary-bg-hover` |
| CSS class       | `ue-{name}`, or `ue-{namespace}_{name}`       | `ue-button`, `ue-acme_data-grid`     |
| Data attributes | `data-{prop}`, `data-part`, `data-has-{prop}` | `data-variant="primary"`             |
| Icon id         | the UI/UX Icons name                          | `chevron-down`                       |
| Action id       | dot-separated, host-defined                   | `analysis.run`                       |

Part ids, component ids and token paths are identities for Figma sync and agents. Renaming one is a breaking change. A component's full id is its identity everywhere; specs may call an `engine` component by its short name, which is only an alias ([ADR 0015](adr/0015-canonical-identity.md)).

## Definitions

- Contracts, designs and tokens are plain data built with helpers (`prop.enum`, `token`, `px`). Never put functions in them.
- A component folder contains `{name}.contract.ts`, `{name}.design.ts`, `{name}.platform.css` and tests. Platform CSS holds what the design model can't express, such as cursors, transitions and forced-colors styles, and is part of `components.css`.
- After changing a definition, run `pnpm generate` and commit the generated files.

## Adding a component

1. Create `packages/components/src/{name}/` with the contract, the design and the platform CSS. Bind only semantic tokens, and give every text and slot part a placeholder.
2. Add the definition to `components` in `packages/components/src/index.ts`. The manifest, `components.css`, the JSON Schema and the Figma sync read this list.
3. Write `packages/react/src/{name}.tsx` with `useComponent` and `renderParts`. Spread the remaining props on the root element so the attributes that force pointer and focus states in previews, such as `data-pointer="hover"`, reach it. Export it from `src/index.ts` and add it to `reactComponents` in `src/registry.ts`. TypeScript checks that it accepts every prop, slot and event handler a spec can contain.
4. Run `pnpm generate` and commit the generated files.
5. Write tests for what is specific to the component: contract constraints, keyboard behavior, accessible names. The conformance suites already check every definition and component in every axis combination and state (see [Tests](#tests)).
6. Check it in the playground, which shows every registered component, then sync it into Figma.

## Tests

- Unit tests live next to the code as `*.test.ts`. React tests run in a real browser (Vitest browser mode with Playwright) and include axe-core checks.
- Conformance suites run the same checks over every shipped definition and over the test-only definitions in `@uiuxengine/fixtures`:
  - definitions: valid contract and design, plain data, placeholders for every part, tokens that resolve in every mode, deterministic CSS (`packages/components/src/conformance.test.ts`);
  - React: every preview case renders the designed parts, classes and data attributes, gives every part its designed fill or color, and makes parts that fill span their parent, in both themes, with no axe violations or console errors (`packages/react/src/conformance.test.tsx`);
  - Figma planner: one variant per axis combination and state, unique node ids, no variant root that fills, only icons UI/UX Icons publishes in the placed style and weight, nothing to do right after an apply, and for fixtures nothing reported as unsupported (`apps/figma-plugin/src/plan/conformance.test.ts`).
- The committed files in `generated/` are the golden output. `pnpm generate:check` fails when they are out of date, and review shows exactly what changed, so there are no snapshots of them.
- Use a fixture, not a shipped component, to test a model capability that no shipped component uses yet.
- `scripts/api-surface.txt` lists every name each package entry point exports. A test fails when the code differs; review the change against [ADR 0009](adr/0009-version-policy.md), then update the file with `pnpm test -u`.
- `pnpm pack:check` (in CI, after `pnpm build`) packs the published packages, installs them in a new project outside the workspace, checks that every export and source map points at a shipped file, and typechecks, bundles and renders an app that uses them. Packages ship their `src` without tests, so editors go to the source.
- Test behavior and contracts, not implementation details.

## Documentation

- Mark capabilities as Implemented, Planned or Experimental.
- Record architectural decisions as ADRs in `docs/adr/`.
- Keep docs short and aligned with the code.
