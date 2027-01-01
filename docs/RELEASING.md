# Releasing

The seven packages in `packages/` (all but `fixtures`) share one version and are released together ([ADR 0009](adr/0009-version-policy.md)). A release is a commit tagged `v<version>`. It publishes the packages to npm, adds the registry snapshot at `https://uiuxengine.com/r/v/<version>/` ([ADR 0020](adr/0020-registry-snapshots.md)) and deploys the site. The reasons are in [ADR 0019](adr/0019-releases.md).

## Between releases

Publishing takes a person's time, so a release carries a lot of work. That work collects on the `next` branch:

- A change to `packages/` or `registry/`, and any change to the site or the docs that goes with it, is a pull request into `next`. CI runs on it as on any other.
- A change to `apps/site`, `docs` or `scripts` that can't wait is a pull request into `main`, and the site deploys from there. Then rebase `next` on `main`.
- `pnpm site:preview` builds the site from `next`'s definitions, to review locally. It is never deployed.

## Every release

The release commit is the last one on `next`, and its pull request merges `next` into `main`. Pull requests are rebase-merged, which makes new commits, so after the release `next` starts again from `main`.


1. Add the changes under `## <version>` at the top of [CHANGELOG.md](../CHANGELOG.md).
2. Run `pnpm release version <version>`. It sets the version of the seven packages, runs `pnpm generate`, records the identity baseline ([ADR 0012](adr/0012-rename-identity.md)) and writes `registry/releases/<version>/`. It refuses a version that isn't after the last release, and one without a changelog entry. Until the tag exists, `pnpm test` fails if a later change makes the snapshot stale. Since nothing has released it yet, delete `registry/releases/<version>/` and run this step again.

   Then put the new version in the examples of the guides and [DISTRIBUTION.md](DISTRIBUTION.md). `pnpm test` names each one that is out of date.
3. Review the diff, run the checks in [CONTRIBUTING.md](../CONTRIBUTING.md), then commit on `next` and open a pull request into `main`:

   ```bash
   git add -A && git commit -m "Release <version>"
   git push origin next
   ```

4. Merge the pull request once CI passes, then wait for CI to pass on `main` for the merged commit. Tag that commit, and push only the tag:

   ```bash
   git switch main && git pull
   git tag v<version>
   git push origin v<version>
   ```

5. The tag starts [publish.yml](../.github/workflows/publish.yml). After a reviewer approves the `publish` environment:
   - `pnpm release gate` checks that a CI run from a push to `main` passed the required `check` and `visual` jobs on exactly the tagged commit, and waits while that run is still going. A pull request's run doesn't count, because merging can make a new commit.
   - It runs `pnpm generate:check` and `pnpm release publish`, which checks the packed packages. Lint, types and tests don't run again: the gate requires that they passed on this commit.
   - Its `verify` job checks the release from outside, as described under [After a release](#after-a-release).
6. Once the packages are on npm, a maintainer [deploys the site](#the-site). The `verify` job waits up to ten minutes for it. If the site was deployed later, run that job again.

The gate exists because 0.5.0 and 0.5.1 were tagged on commits CI had never run, and their tests failed on the release runner. 0.5.0's Figma identity test took longer than its timeout on Linux. 0.5.1's site tests failed in WebKit on Linux: the bottom panel docked over the stage at 1280 by 720, so axe's `target-size` rule failed on the Empty State's Button, and the token page scrolled sideways at 320 px.

When CI fails on `main` for the release commit, read the failure before anything else. A test that fails on one run and passes on the same code elsewhere is a defect in the test: rerun the failed jobs (`gh run rerun <run-id> --failed`), which the gate accepts since the commit is the same, and fix the test in its own pull request. Any other failure is fixed before tagging, and the fix needs a new release commit only when it changes the snapshot.

`pnpm release publish` refuses a dirty tree, a `HEAD` without the tag `v<version>`, stale generated files, a missing changelog entry and a snapshot that doesn't match the registry. It builds, packs the seven packages once, runs `pnpm pack:check` and `pnpm block:check` on those tarballs, and publishes the same tarballs in dependency order. Versions npm has already are skipped, so a failed run can simply run again. `--dry-run` does everything but publish.

## The first release

npm adds a trusted publisher only to a package that exists, so a person publishes the first version:

1. Sign in to npm with two-factor authentication as a member of the `uiuxengine` organization: `npm login`.
2. Make the release commit and the tag as above, without pushing.
3. Run `pnpm release publish --dry-run`, then `pnpm release publish`. npm asks for a one-time password.
4. Push `main` and the tag. The workflow finds every package on npm and publishes nothing. Then [deploy the site](#the-site).

npm drops a trusted publisher that hasn't published within two days, so add them on the day of the second release, for each package, under **Settings → Trusted publishing** on npmjs.com:

| Field       | Value          |
| ----------- | -------------- |
| Publisher   | GitHub Actions |
| Owner       | `uiuxassets`   |
| Repository  | `uiuxengine`   |
| Workflow    | `publish.yml`  |
| Environment | `publish`      |

Then set **Publishing access** to require two-factor authentication and disallow tokens. From then on, releases publish from the workflow with provenance, and nobody holds an npm token.

## A new package

A package published for the first time has no trusted publisher yet, so the workflow can't publish it. A person publishes its first version from the tag, before approving the `publish` environment:

1. Make the release commit and push the tag as in [every release](#every-release). Leave the workflow waiting for approval.
2. At the tag, signed in to npm as above: `pnpm release publish --only <name>`, for example `--only figma`. It runs every check and publishes that one package, and npm asks for a one-time password.
3. Add the package's trusted publisher with the values above, and set its publishing access.
4. Approve the `publish` environment. The workflow skips the package npm has, and publishes the others with provenance.

If the workflow runs before step 2, it stops before publishing anything and names the new package. Do steps 2 and 3, then run the failed job again.

## Repository settings

Set once, before the first push:

- Secret scanning with push protection, and Dependabot alerts.
- Actions: the default token is read-only and can't approve pull requests, and workflows from outside contributors wait for approval.
- A ruleset on `main` that blocks force pushes and deletion and requires CI, and one on `v*` tags that blocks updates and deletion.
- An environment `publish` with a required reviewer, limited to `v*` tags.
- Two-factor authentication required for the organization.

## The site

uiuxengine.com is deployed by a maintainer, from outside this repository, which holds no Cloudflare credential ([ADR 0054](adr/0054-site-on-cloudflare.md#the-deploy)). It is deployed from `main`:

- after each release, once its packages are on npm;
- between releases, for a change to `apps/site` or `docs`, only while `packages/` and `registry/` are as the latest release tag has them.

`pnpm site:live-check` passes before each deploy: no released snapshot or schema that uiuxengine.com serves would change.

## After a release

The `verify` job in `publish.yml` checks the release from outside the repository once the site has deployed. To run it again by hand, from the release's tag:

```bash
pnpm build
pnpm release verify <version>
```

It fails unless the version is the latest snapshot in `registry/releases/`. It retries for up to ten minutes while npm and the site catch up, then checks:

- npm has all seven packages at that version;
- the live check, `pnpm site:live-check --deployed`, passes: the site serves every snapshot at `/r/v/<version>/` and every schema at `/schema/`, unchanged, and `/r/` equals the latest snapshot;
- the published block check, `node scripts/block-check.ts --published <version>`, passes. It installs the packages from npm and the Empty State from `https://uiuxengine.com/r/v/<version>/` in a new project, then generates, renders and asks the MCP server, as `pnpm block:check` does.
