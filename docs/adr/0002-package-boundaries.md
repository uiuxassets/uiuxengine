# 0002: Package boundaries

## Status

Accepted. The four packages here are still the definition layer and its first renderer. Later ADRs added `@uiuxengine/cli`, `@uiuxengine/mcp`, `@uiuxengine/fixtures` and the registry; [ARCHITECTURE.md](../ARCHITECTURE.md) lists the current packages and what each may depend on.

## Context

The brief suggests starting with `core`, `tokens` and `react`. Component definitions must be readable by Figma and the runtime, which must not depend on React. They also don't belong in `core`, which is the meta-model customers and Pro use to define their own components.

## Decision

Four packages:

- `@uiuxengine/tokens`: token data and emitters. No dependencies.
- `@uiuxengine/core`: contract, design, CSS, manifest and spec models. Depends only on `tokens`.
- `@uiuxengine/components`: Engine's own component definitions, generated CSS and the manifest. Depends on `core` and `tokens`.
- `@uiuxengine/react`: React renderers, icon resolution, spec renderer and action registry. The only package that depends on React and UI/UX Icons.

Runtime, Figma, agent, registry and CLI code lives inside these packages or apps until its responsibility justifies a package.

## Consequences

- A test asserts that `tokens`, `core` and `components` have no React, DOM or icon-library dependency.
- Future renderers (Vue, Web Components) depend on `components` and reuse the generated CSS.
- Moving code into new packages later is cheap until there are outside users ([ADR 0009](0009-version-policy.md)).
