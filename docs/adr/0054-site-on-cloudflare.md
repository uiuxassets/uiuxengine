# 0054: uiuxengine.com on Cloudflare Workers

## Status

Proposed. It amends [ADR 0021](0021-site.md) for the site's host, its response headers, the paths it leaves to other deployments and its deploy, once it is accepted.

## Context

[ADR 0021](0021-site.md) builds uiuxengine.com into static files and deploys them to GitHub Pages. GitHub Pages can't do three things the site now needs:

- **Set response headers.** A content security policy, HSTS and per-path caching need headers, and GitHub Pages sets none of its own choosing.
- **Share the hostname.** Accounts for Pro ([ADR 0051](0051-license-and-commercial-boundaries.md)) are served on the same origin, by a deployment that isn't built here. GitHub Pages serves one site per hostname.
- **Commerce.** GitHub Pages' terms exclude a site primarily directed at commercial transactions, and the site will link to a paid product.

Cloudflare Workers serve a folder of static assets with a `_headers` file, and a route on the same hostname can send some paths to another Worker ([routes](https://developers.cloudflare.com/workers/configuration/routing/routes/), [static assets](https://developers.cloudflare.com/workers/static-assets/)).

## Decision

### The host

- **A Worker with static assets and no code,** named `uiuxengine-site`, configured in `apps/site/wrangler.jsonc`. Its assets are `apps/site/dist`, unchanged: the same build, pages and registry snapshots.
- **Not-found requests get the site's 404 page,** and a folder's `index.html` answers its path with a trailing slash, as on GitHub Pages.
- **`uiuxengine.com` is the Worker's custom domain,** and `www.uiuxengine.com` redirects to it, keeping the path.

### Headers

The build writes `_headers` into `dist/`:

- **A content security policy** that allows scripts, styles, images and fonts from the site's own origin only, and no framing. The build adds a hash for each inline script it writes, such as the one that applies the theme before the first paint, so no inline script runs unless the build wrote it.
- **Styles added at runtime are constructed stylesheets,** such as saved token overrides, which the policy doesn't restrict. No `<style>` element runs unless it is a file of the site. The only inline styles allowed are `style` attributes (`style-src-attr 'unsafe-inline'`), which the swatches and the workbench's stage use.
- **`Strict-Transport-Security`,** for one day while the move settles, then a year, without `preload`.
- **`X-Content-Type-Options: nosniff`** and **`Referrer-Policy: strict-origin-when-cross-origin`.**
- **Caching:** files with a content hash in their name, and snapshots under `/r/v/`, for a year and `immutable`, since they never change ([ADR 0020](0020-registry-snapshots.md)). HTML and the latest registry at `/r/`, for 5 minutes.

### Reserved paths

- **`/api/` and `/account/` belong to other deployments on the same hostname.** The site never has a file under either, and a build test fails if it does. A request to them never reaches the site's assets, so the site's 404 page doesn't answer there either.

### The deploy

- **`pages.yml` keeps its rule:** it deploys from a release, or from `main` while `packages/` and `registry/` match the last release tag ([ADR 0019](0019-releases.md)).
- **It deploys with `wrangler deploy`,** in a `cloudflare` environment limited to `main` and `v*` tags, as `github-pages` is. It has no reviewer, so a release's only approval is the one to publish. The environment's token has the Editor role on `uiuxengine-site` only, so it can't change any other Worker or read its secrets ([Workers authorization](https://developers.cloudflare.com/workers/authorization/workers/)).
- **The deploy runs once the repository variable `CLOUDFLARE_ACCOUNT_ID` is set,** so the workflow is merged before the Worker exists.
- **The Worker and its custom domain are created by hand,** once, since a token for one Worker can't create one or attach a domain.
- **GitHub Pages is deployed too until the move has held:** until a release has deployed to Cloudflare and passed its checks from outside. Then its deploy job and the `CNAME` file go.
- **The release's live check** (`pnpm site:live-check --deployed`) reads `SITE_URL` as before, so it checks whichever host serves the domain.

## Compatibility

URLs don't change: every page, `/r/`, `/r/v/<version>/` and `/schema/` stay where they are, and the CLI's default registry is the same URL. A snapshot is served byte for byte as before, which the live check compares with its hashes.

## Consequences

- The site stays static files that build alone. Only its host, its headers and its deploy change. ADR 0021's "no server, accounts or analytics" stays true of the site.
- `wrangler` is a dev dependency of `apps/site`, used only to deploy.
- `_headers` is Cloudflare's format, which some other static hosts read too. Moving to a host that doesn't means setting the same headers there.
- A request to a reserved path is another deployment's to answer. The site's tests check only that the site leaves those paths empty.
- The site's browser tests serve it with its `_headers`, in all three engines, and fail on any policy violation. The visual tests frame the site, so they serve it without them.
