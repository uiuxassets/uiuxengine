# 0009: Version policy

## Status

Accepted.

## Context

Seven packages are published: `tokens`, `core`, `components`, `react`, `cli`, `mcp` and `figma`. Besides their package versions, other numbers describe what outlives a release: the format of each file, such as `manifestVersion` in `uiuxengine.manifest.json`, `SPEC_VERSION` for declarative specs, and each contract's `version`. Without rules, these drift or change for the wrong reasons, and consumers can't tell what a release breaks.

## Decision

- **One version for all published packages.** They are released together at the same version, and depend on each other at that exact version. A test fails when their versions differ. Private packages (`fixtures`, the apps) are not versioned.
- **`@uiuxengine/figma` is released with the others, but unstable.** Its API can change in any release, and a change to it isn't a breaking change of the Engine until a record declares its API stable ([ADR 0052](0052-figma-planner-package.md)).
- **`ENGINE_VERSION` comes from `package.json`.** `pnpm generate` writes it from `packages/components/package.json` into `src/generated/version.ts`, and the manifest records it as `engineVersion`. `pnpm generate:check` fails when it is stale.
- **Package versions follow semver.** Before 1.0, a minor release may break and a patch release may not. A change is breaking when it removes or renames anything in `scripts/api-surface.txt` or in a package's `exports`, or a component id, part id, prop, prop value, slot, event, token path or CSS variable. It is also breaking when it changes a default or adds a required prop, or bumps `manifestVersion` or `SPEC_VERSION`.
- **`manifestVersion` is an integer.** It goes up when a reader of the previous format would misread the new one: a field is removed, renamed, retyped or changes meaning. New optional fields don't change it. Readers reject versions they don't know, as the Figma plugin does. The changelog names each increase.
- **Every file has a format number under the same rule,** named after the file ([ADR 0057](0057-uiux-namespace.md)): `lockVersion`, `tokenOverridesVersion`, `agentIndexVersion`, `figmaBundleVersion`, and `itemFormat` for registry items.
- **Files are closed or open.** Specs, contracts, token override files, registry items and the lockfile are closed: a reader refuses a field it doesn't know, so a mistake is an error and a new field raises the number. The manifest and the agent index are open, because other tools read them: a new optional field doesn't raise theirs.
- **`SPEC_VERSION` is an integer.** It goes up when a spec that was valid could become invalid or mean something else. New components, props and values don't change it, since `describeRuntime` lists what exists.
- **A contract's `version` is semver for that component's API.** A major change is one that makes a valid set of props invalid or changes its meaning: removing or renaming a prop, value, slot or event, changing a default, or adding a required prop. Adding props, values, slots or events is minor. Changes to descriptions and guidelines are patch changes. Design changes don't touch the contract version; the content hash in the manifest covers them.
- The public API is recorded in `scripts/api-surface.txt`, which a test compares with every entry point, so each change to it is visible in review.
- **Until 1.0, a release may break anything it names.** A name, id, format or schema that is wrong is renamed or removed, with no alias, compatibility reader or migration tool, and identities may be reset ([ADR 0012](0012-rename-identity.md)). Such a change ships in a minor release, and the changelog names it.
- **Published releases never change, even then.** npm versions and registry snapshots stay as released, because each published CLI installs blocks from its own version's snapshot ([ADR 0020](0020-registry-snapshots.md)).
- **A schema's life depends on what names it.** A released schema is never edited.
  - Named by a snapshot: kept forever.
  - Named only by published packages: it may be removed with a release until 1.0, and is kept forever after that.
  - Never released: free to change.
- **Compatibility starts with 1.0,** not with the first outside users. The fundamentals are still being settled, and the site and the docs say that APIs may change in any minor version before 1.0. Who uses the Engine before then, Pro customers among them, can stay on a released version, which keeps working and installing. From 1.0 on, a rename has a record and a deprecation window, and a format change comes with an upgrade path.
- Releases follow [ADR 0019](0019-releases.md). With one version for everything, no Changesets-style tooling is needed.

## Consequences

- Consumers install one version of everything and never mix incompatible packages.
- A version bump is one edit to the package versions plus `pnpm generate`. Nothing else is hand-kept.
- Format numbers move rarely and only for real incompatibilities, so tools can rely on them.
- A single version means a fix in one package releases all seven. At this size that is cheaper than tracking compatibility between them.
