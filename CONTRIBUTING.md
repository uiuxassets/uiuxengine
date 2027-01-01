# Contributing to UI/UX Engine

Thanks for helping. The Engine is an early preview, so the model still moves; for anything larger than a small fix, open an issue first so we can agree on the approach.

## Reporting a bug

Open an [issue](https://github.com/uiuxassets/uiuxengine/issues) with the package or area, its version, and steps to reproduce. Security issues go through [SECURITY.md](SECURITY.md), not public issues.

## Contributing code

Requirements: Node 26 (see `.node-version`) and pnpm 12.

1. Fork the repository and create a branch.
2. Read [AGENTS.md](AGENTS.md) and the doc for the area you change. Architectural changes need an [ADR](docs/adr/README.md).
3. Make your change. After changing a definition, run `pnpm generate` and commit the generated files; never edit `generated/` by hand.
4. Run the checks CI runs:

   ```sh
   pnpm lint && pnpm typecheck && pnpm generate:check && pnpm test
   pnpm build && pnpm pack:check && pnpm block:check
   ```

5. Open a pull request into `next`, which collects the work for the next release. A fix to the site or the docs that can't wait goes into `main` ([docs/RELEASING.md](docs/RELEASING.md#between-releases)). CI must pass before merge. Pull requests are rebase-merged, so each commit lands as it is.

Open pull requests as the work goes rather than all at once: CI's Linux runners and clean checkout catch what a local run can't, and a problem is easier to fix while the change is fresh. GitHub starts a workflow that only runs by hand (`workflow_dispatch`) only once its file is on `main`, so a new one goes in a pull request before any that needs what it makes.

New components and blocks follow [docs/CONVENTIONS.md](docs/CONVENTIONS.md). Icons come from UI/UX Icons through the `@uiuxicons/*` packages only; icon changes belong in [UI/UX Icons](https://github.com/uiuxassets/uiuxicons).

## Releases

Maintainers release with the steps in [docs/RELEASING.md](docs/RELEASING.md). A pushed `v*` tag publishes the packages, and a maintainer then deploys the site and registry.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE). The UI/UX Engine name and logo are not covered by that license; see [TRADEMARKS.md](TRADEMARKS.md).

- **Sign off your commits** with `git commit -s`. The `Signed-off-by` line certifies the [Developer Certificate of Origin 1.1](https://developercertificate.org/): that you wrote the contribution, or have the right to submit it under the project's license. The sign-off transfers no copyright, and grants no rights beyond that license. There is no contributor license agreement, and CI doesn't check the sign-off for now.
- **Code from another project.** Name its source and its license in the pull request. The license must be one the release check allows, `ALLOWED_LICENSES` in [scripts/pack-check.ts](scripts/pack-check.ts), and that alone isn't enough: meet the license's conditions too, such as keeping copyright notices, giving attribution and whatever else it asks of redistributed copies.
- **AI-assisted contributions** get the same review and the same provenance rules as any other. You are responsible for what you submit.

The reasons are in [ADR 0051](docs/adr/0051-license-and-commercial-boundaries.md), which is proposed.
