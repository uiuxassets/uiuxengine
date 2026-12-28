# 0019: Releases from tags, a person's first publish, then trusted publishing

## Status

Accepted. `pnpm release version` and `pnpm release publish` make and publish releases, and [publish.yml](../../.github/workflows/publish.yml) runs on release tags. The steps are in [RELEASING.md](../RELEASING.md).

## Context

The published packages share one version ([ADR 0009](0009-version-policy.md)) and depend on each other by exact version once packed, so a release that publishes some of them and stops leaves npm with a set that doesn't install. What is published has to be exactly what was checked: the checks so far pack the packages themselves, and a later pack of a different tree would ship something unchecked.

npm's rules, read from its documentation on 28 November 2026: a trusted publisher can be added only to a package that exists, so a package's first version needs a person. A new trusted publisher that hasn't published within two days is dropped. Trusted publishing needs npm 11.5.1 or later, and adds provenance for public repositories by itself. Once trusted publishing works, the package can refuse tokens altogether.

## Decision

- **A release is a tagged commit.** `pnpm release version <x.y.z>` sets the packages' version, regenerates, records the identity baseline and writes the registry snapshot ([ADR 0020](0020-registry-snapshots.md)). It refuses a version without a changelog entry and one that isn't after the last release. The commit is tagged `v<x.y.z>`.
- **Publishing checks the tag first.** `pnpm release publish` refuses a dirty tree, a `HEAD` the tag doesn't point at, versions that differ from the tag, stale generated files, a missing changelog entry and a snapshot that doesn't match the registry.
- **What is checked is what is published.** It packs the packages once, runs `pack:check` and `block:check` against those tarballs, and publishes the same files, in dependency order.
- **Publishing skips what npm has.** Each package version on npm already is skipped. A partial failure is fixed by running again, and a tag pushed after a person published the version publishes nothing.
- **The first version is published by a person** with two-factor authentication, from the tagged commit. Trusted publishers are added on the day of the second release, so they don't expire unused, and the packages then refuse tokens.
- **The workflow needs approval.** `publish.yml` runs on `v*` tags in the `publish` environment, which needs a reviewer. Only its publish job can mint an OIDC token, and a test checks every workflow for pinned actions, read-only defaults and that rule.
- **The site deploys with the release** ([ADR 0021](0021-site.md)), by a maintainer once the packages are on npm ([ADR 0054](0054-site-on-cloudflare.md)), so the docs and the registry describe what can be installed.
- **`CHANGELOG.md` has one entry per version**, for all the packages. The site shows it.

## Consequences

- A release is reproducible from its tag: the packages, the registry snapshot and the site all come from that commit.
- Releasing 0.1.0 needs a person at a terminal. Later releases need only an approval in GitHub.
- No long-lived npm token exists anywhere once trusted publishing is set.
- Provenance needs a public repository. If the repository ever becomes private, releases publish without it.
