# Releasing

The six packages in `packages/` (all but `fixtures`) share one version and are released together ([ADR 0009](adr/0009-version-policy.md)). A release is a commit tagged `v<version>`. It publishes the packages to npm, adds the registry snapshot at `https://uiuxengine.com/r/v/<version>/` ([ADR 0020](adr/0020-registry-snapshots.md)) and deploys the site. The reasons are in [ADR 0019](adr/0019-releases.md).

## Every release

1. Add the changes under `## <version>` at the top of [CHANGELOG.md](../CHANGELOG.md).
2. Run `pnpm release version <version>`. It sets the version of the six packages, runs `pnpm generate`, records the identity baseline ([ADR 0012](adr/0012-rename-identity.md)) and writes `registry/releases/<version>/`. It refuses a version that isn't after the last release, and one without a changelog entry. Until the tag exists, `pnpm test` fails if a later change makes the snapshot stale. Since nothing has released it yet, delete `registry/releases/<version>/` and run this step again.
3. Review the diff, run the checks in [CONTRIBUTING.md](../CONTRIBUTING.md), then commit and tag:

   ```bash
   git add -A && git commit -m "Release <version>"
   git tag v<version>
   git push origin main v<version>
   ```

4. The tag starts [publish.yml](../.github/workflows/publish.yml). After a reviewer approves the `publish` environment, it runs every check, then `pnpm release publish`, then deploys the site with [pages.yml](../.github/workflows/pages.yml).

`pnpm release publish` refuses a dirty tree, a `HEAD` without the tag `v<version>`, stale generated files, a missing changelog entry and a snapshot that doesn't match the registry. It builds, packs the six packages once, runs `pnpm pack:check` and `pnpm block:check` on those tarballs, and publishes the same tarballs in dependency order. Versions npm has already are skipped, so a failed run can simply run again. `--dry-run` does everything but publish.

## The first release

npm adds a trusted publisher only to a package that exists, so a person publishes the first version:

1. Sign in to npm with two-factor authentication as a member of the `uiuxengine` organization: `npm login`.
2. Make the release commit and the tag as above, without pushing.
3. Run `pnpm release publish --dry-run`, then `pnpm release publish`. npm asks for a one-time password.
4. Push `main` and the tag. The workflow finds every package on npm, publishes nothing and deploys the site.

npm drops a trusted publisher that hasn't published within two days, so add them on the day of the second release, for each of the six packages, under **Settings → Trusted publishing** on npmjs.com:

| Field       | Value          |
| ----------- | -------------- |
| Publisher   | GitHub Actions |
| Owner       | `uiuxassets`   |
| Repository  | `uiuxengine`   |
| Workflow    | `publish.yml`  |
| Environment | `publish`      |

Then set **Publishing access** to require two-factor authentication and disallow tokens. From then on, releases publish from the workflow with provenance, and nobody holds an npm token.

## Repository settings

Set once, before the first push:

- Secret scanning with push protection, and Dependabot alerts.
- Actions: the default token is read-only and can't approve pull requests, and workflows from outside contributors wait for approval.
- A ruleset on `main` that blocks force pushes and deletion and requires CI, and one on `v*` tags that blocks updates and deletion.
- An environment `publish` with a required reviewer, limited to `v*` tags.
- The `github-pages` environment allows `main` and `v*` tags, since releases deploy from their tag.
- Two-factor authentication required for the organization.

## After a release

Check the release from outside the repository:

```bash
pnpm site:live-check --deployed
node scripts/block-check.ts --published <version>
```

The live check needs the site to serve every snapshot at `/r/v/<version>/` and every schema at `/schema/`, unchanged, and `/r/` equal to the latest snapshot. The block check installs the packages from npm and the Empty State from `https://uiuxengine.com/r/v/<version>/` in a new project, then generates, renders and asks the MCP server as `pnpm block:check` does.
