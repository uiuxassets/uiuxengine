# 0008: One serializable manifest

## Status

Accepted

## Context

The Figma plugin, the spec runtime and agents all need the same knowledge: tokens, component contracts, designs and icon references. If each reads TypeScript sources or keeps its own copy, they drift. The Figma plugin sandbox can't import workspace packages at sync time.

## Decision

- Contracts, design definitions and tokens are pure data.
- `pnpm generate` writes `uiuxengine.manifest.json` with token collections, icon defaults and referenced icons, and per component the contract, design, JSON Schema, version and content hash. The output is deterministic, with no timestamps.
- The manifest is committed, and `pnpm generate:check` fails if it is out of date.
- The Figma plugin loads the manifest from a local dev server or a file. Agents and tools read it directly.

## Consequences

- One artifact describes the system, and its diff shows exactly what changed.
- Content hashes let consumers detect changes cheaply.
- The manifest format has a version, `manifestVersion`, under the rules of [ADR 0009](0009-version-policy.md).
