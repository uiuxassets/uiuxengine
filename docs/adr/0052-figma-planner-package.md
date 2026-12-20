# 0052: The Figma planner package

## Status

Accepted, for 0.7.0. Published from 0.7.1, which amends [ADR 0009](0009-version-policy.md) and adds the fixtures to `./testing`.

## Context

[ADR 0051](0051-license-and-commercial-boundaries.md#figma) makes the official Figma plugin Pro, outside this repository, and keeps the planner here under MIT. Two things need it:

- **This repository's Figma checks:** conformance, identity, overrides, bundles and access, and `pnpm block:check`'s Figma plan. They run on every pull request and release.
- **Any plugin that applies a plan in a Figma file,** the official one among them. A plugin outside this repository can only depend on what the repository publishes.

That is three decisions: where the code lives, how a plugin gets it, and what it promises.

## Decision

### A package of its own

- **`packages/figma`, as `@uiuxengine/figma`, under MIT.** It is laid out like the other packages: TypeScript sources in `src`, the `@uiuxengine/source` condition, and ES2022 output in `dist`.
- **Two entry points:**
  - `.`: the planner, the diff and its summary, the plan and snapshot types an applier reads a file into, the icon key types, and `readImportedFile` for Figma bundles;
  - `./testing`: `appliedSnapshot`, a snapshot of a file in which a plan was applied, and the fixtures a plugin's self-test syncs: `fixtureRevisions`, `fixtureTokenFile`, the paths it overrides, and the fixture namespace and scratch collection.
- **The fixtures in `./testing` are generated data.** `pnpm generate` writes them from `@uiuxengine/fixtures` into `src/generated/fixtures.ts`, so they reach a plugin through npm while `@uiuxengine/fixtures` stays private and the package still imports nothing but core.
- **It depends on `@uiuxengine/core` only.** It makes no Figma API call and uses no Figma or DOM type, so it runs in Node, in tests and in a plugin alike.
- **The Figma checks are its tests,** and keep running with `pnpm test`. Like every package, it never depends on the registry: its tests may use blocks, its code doesn't.

### Distribution

- **npm, released with the other packages at the same version,** from 0.7.1.
- **ADR 0009 is amended:** seven published packages, not six, and a change to `@uiuxengine/figma` isn't a breaking change of the Engine until a record declares its API stable. `pnpm pack:check` covers it like the others, and plans a sync of the shipped fixtures.
- **Its first version is published by a person,** with `pnpm release publish --only figma`, since npm adds a trusted publisher only to a package that exists ([RELEASING.md](../RELEASING.md#a-new-package)).

### Unstable

- **Its API can change in any release.** A consumer depends on the exact version, never a range.
- **Its exports are listed in `scripts/api-surface.txt`, under their own heading,** so every change shows in review.
- **No guide documents it.** The site and the agent docs don't present it as an API. Its README says what it is for and that it is unstable.
- **A plugin's bundler lowers the ES2022 output** to what Figma's plugin runtime runs.

## Consequences

- The planner is a contract between this repository and any plugin, reviewed as one (ADR 0051), without the stability promise of the other packages.
- An independent plugin needs only a Figma layer of its own, on top of the published package.
- A model change and its Figma mapping still land together, with the planner's tests. What a plugin needs to apply it may follow.
- [ARCHITECTURE.md](../ARCHITECTURE.md) lists the package, and the site's Figma guide doesn't.
