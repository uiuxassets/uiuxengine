# 0054: uiuxengine.com on Cloudflare Workers

## Status

Accepted. It decides, for the site of [ADR 0021](0021-site.md), the host, its response headers, the paths it leaves to other deployments and its deploy.

## Context

[ADR 0021](0021-site.md) builds uiuxengine.com into static files, which it deployed to GitHub Pages. GitHub Pages can't do three things the site needs:

- **Set response headers.** A content security policy, HSTS and per-path caching need headers, and GitHub Pages sets none of its own choosing.
- **Share the hostname.** Accounts for Pro ([ADR 0051](0051-license-and-commercial-boundaries.md)) are served on the same origin, by a deployment that isn't built here. GitHub Pages serves one site per hostname.
- **Commerce.** GitHub Pages' terms exclude a site primarily directed at commercial transactions, and the site will link to a paid product.

Cloudflare Workers serve a folder of static assets with a `_headers` file, and a route on the same hostname can send some paths to another Worker ([routes](https://developers.cloudflare.com/workers/configuration/routing/routes/), [static assets](https://developers.cloudflare.com/workers/static-assets/)).

## Decision

### The host

- **A Worker with static assets and no code,** named `uiuxengine-site`, configured in `apps/site/wrangler.jsonc`. Its assets are `apps/site/dist`, unchanged: the same build, pages and registry snapshots.
- **Not-found requests get the site's 404 page,** and a folder's `index.html` answers its path with a trailing slash, so every URL stays as it was.
- **`uiuxengine.com` is the Worker's custom domain,** and `www.uiuxengine.com` redirects to it, keeping the path.

### Headers

The build writes `_headers` into `dist/`:

- **A content security policy** that allows scripts, styles, images and fonts from the site's own origin only, and no framing. The build adds a hash for each inline script it writes, such as the one that applies the color mode before the first paint, so no inline script runs unless the build wrote it.
- **Styles added at runtime are constructed stylesheets,** such as saved token overrides, which the policy doesn't restrict. No `<style>` element runs unless it is a file of the site. The only inline styles allowed are `style` attributes (`style-src-attr 'unsafe-inline'`), which the swatches and the workbench's stage use.
- **`Strict-Transport-Security`** for a year, without `preload`.
- **`X-Content-Type-Options: nosniff`** and **`Referrer-Policy: strict-origin-when-cross-origin`.**
- **Caching:** each file with a content hash in its name for a year and `immutable`, by its exact path. Everything else for 5 minutes, snapshots under `/r/v/` included.
- **No long cache for a path pattern.** Cloudflare applies a rule to its 404 page too, and while a deploy rolls out, some requests for a new file still reach the previous version. A long cache on `/assets/*` or `/r/v/*` would let a browser keep that 404 for a year. Snapshots never change ([ADR 0020](0020-registry-snapshots.md)), but a rule for each one would reach Cloudflare's limit of 100 rules, and the CLI keeps no HTTP cache.

### Security contact

- **`/.well-known/security.txt`** says where to report a vulnerability, as [SECURITY.md](../../SECURITY.md) does. It expires 10 to 11 months after the build, so the site is built at least that often.

### Reserved paths

- **`/api/` and `/account/` belong to other deployments on the same hostname.** The site never has a file under either, and a build test fails if it does. A request to them never reaches the site's assets, so the site's 404 page doesn't answer there either.

### The deploy

- **A maintainer deploys the site, from outside this repository.** The hostname is shared with other deployments, so no credential for it is kept where anyone can propose a workflow or a dependency. This repository's workflows use no stored secret, and a test checks it.
- **It deploys after a release,** once its packages are on npm, or from `main` while `packages/` and `registry/` match the last release tag ([ADR 0019](0019-releases.md)). The live check passes first.
- **Anyone can build the site** with `pnpm site:build`, and serve `apps/site/dist` themselves.
- **The Worker and its custom domain are created by hand,** once, since a token for one Worker can't create one or attach a domain.
- **The release's live check** (`pnpm site:live-check --deployed`) reads `SITE_URL` as before, so it checks whichever host serves the domain.

## Compatibility

URLs don't change: every page, `/r/`, `/r/v/<version>/` and `/schema/` stay where they are, and the CLI's default registry is the same URL. A snapshot is served byte for byte as before, which the live check compares with its hashes.

## Consequences

- The site stays static files that build alone. Only its host, its headers and its deploy change. ADR 0021's "no server, accounts or analytics" stays true of the site.
- `apps/site` keeps the Worker's configuration, but not `wrangler`, since nothing here deploys.
- A release has one more step, and its `verify` job waits for that deploy.
- `_headers` is Cloudflare's format, which some other static hosts read too. Moving to a host that doesn't means setting the same headers there.
- A request to a reserved path is another deployment's to answer. The site's tests check only that the site leaves those paths empty.
- The site's browser tests serve it with its `_headers`, in all three engines, and fail on any policy violation. The visual tests frame the site, so they serve it without them.
