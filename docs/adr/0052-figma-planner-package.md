# 0052: The Figma planner package

## Status

Accepted, for the next release. The package is built and tested in this repository from that release, and published from a later one, when [ADR 0009](0009-version-policy.md) is amended.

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
  - `./testing`: `appliedSnapshot`, a snapshot of a file in which a plan was applied.
- **It depends on `@uiuxengine/core` only.** It makes no Figma API call and uses no Figma or DOM type, so it runs in Node, in tests and in a plugin alike.
- **The Figma checks are its tests,** and keep running with `pnpm test`. Like every package, it never depends on the registry: its tests may use blocks, its code doesn't.

### Distribution

- **npm, released with the other packages at the same version,** from the release that publishes it. Until then it is a private workspace package, like `@uiuxengine/fixtures`.
- **When it is published, ADR 0009 is amended:** seven published packages, not six, and a change to `@uiuxengine/figma` isn't a breaking change of the Engine until a record declares its API stable. `pnpm pack:check` covers it like the others.

### Unstable

- **Its API can change in any release.** A consumer depends on the exact version, never a range.
- **Its exports are listed in `scripts/api-surface.txt`, under their own heading,** once it is published, so every change shows in review.
- **No guide documents it.** The site and the agent docs don't present it as an API. Its README says what it is for and that it is unstable.
- **A plugin's bundler lowers the ES2022 output** to what Figma's plugin runtime runs.

## Consequences

- The planner is a contract between this repository and any plugin, reviewed as one (ADR 0051), without the stability promise of the other packages.
- An independent plugin needs only a Figma layer of its own, on top of the published package.
- A model change and its Figma mapping still land together, with the planner's tests. What a plugin needs to apply it may follow.
- [ARCHITECTURE.md](../ARCHITECTURE.md) lists the package, and the site's Figma guide doesn't.
