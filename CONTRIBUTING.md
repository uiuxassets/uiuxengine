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

5. Open a pull request. CI must pass before merge.

New components and blocks follow [docs/CONVENTIONS.md](docs/CONVENTIONS.md). Icons come from UI/UX Icons through the `@uiuxicons/*` packages only; icon changes belong in [UI/UX Icons](https://github.com/uiuxassets/uiuxicons).

## Releases

Maintainers release with the steps in [docs/RELEASING.md](docs/RELEASING.md). A pushed `v*` tag publishes the packages and deploys the site and registry.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE). The UI/UX Engine name and logo are not covered by that license; see [TRADEMARKS.md](TRADEMARKS.md).
