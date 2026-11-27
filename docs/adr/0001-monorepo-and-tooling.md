# 0001: Monorepo and tooling

## Status

Accepted

## Context

Engine needs several small packages that evolve together, a playground and a Figma plugin. Tooling should be fast, strict and have few dependencies.

## Decision

- pnpm workspaces in one repository (`packages/*`, `apps/*`).
- TypeScript in strict mode with `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax` and `erasableSyntaxOnly`. ESM only.
- Source imports use `.ts` extensions and `rewriteRelativeImportExtensions`, so Node runs sources directly and `tsc` emits `.js`.
- A `@uiuxengine/source` export condition points each package at `src/`. TypeScript, Vite, Vitest and Node scripts use it, so development needs no build step.
- Plain `tsc` builds for libraries. A bundler is added only where one is required (the Figma plugin uses esbuild).
- Biome for formatting and linting, Vitest for unit tests, Vitest browser mode with Playwright and axe-core for components.

## Consequences

- One tool each for formatting and linting, tests and builds.
- Published packages must not expose the source condition. `publishConfig` will strip it before the first release.
- Node 22.18 or newer is required for native TypeScript execution in scripts.
