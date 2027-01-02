# 0056: "Sign in" on the site

## Status

Accepted. It adds one island to the shell of [ADR 0044](0044-application-shell.md), and uses the paths [ADR 0054](0054-site-on-cloudflare.md) reserves.

## Context

Accounts for Pro ([ADR 0051](0051-license-and-commercial-boundaries.md)) are served at `/account/` on the site's own origin, by a deployment that isn't built here. The site needs a way to them, and the way should say whether the visitor is already signed in.

Three things limit how:

- **The pages are static files,** the same for everyone and cached for 5 minutes, so the build can't know who is reading.
- **The site works without script** (ADR 0044), and without the account service, which can be down or not deployed at all.
- **Accounts open later than this is built.** Until then, uiuxengine.com must not link to them.

## Decision

### The link

- **An island, `signIn`,** last in the top bar. It is a LinkButton ([ADR 0050](0050-link.md)), since it goes somewhere.
- **The build renders "Sign in", a link to `/account/`.** Without script it stays that, and it is right for everyone: the account page shows the account to someone signed in, and the sign-in form to anyone else.
- **Once hydrated, it asks `GET /api/session`,** on the same origin, without the cache and for 5 seconds at most. If the answer's `signedIn` is `true`, the label becomes "Account". Anything else leaves "Sign in": another status, a page instead of JSON, or no answer.
- **It reads `signedIn` and nothing else,** and stores nothing. The page shows no name, address or membership.
- **It is as wide as its label,** as any button is. Everything before it moves by a few pixels when "Account" replaces "Sign in". Room for both labels would show as uneven padding on every page, for everyone.

### The switch

- **`SITE_ACCOUNTS=on` when the site is built,** beside `SITE_URL`. It is off by default. Off, no page has the link or asks for a session. The client bundle is the same either way.
- **The deploy doesn't set it,** so uiuxengine.com has no link until it does.

### Trying it locally

- **`SITE_SERVICE`** names an account service on this machine, and `pnpm site:serve` then sends the reserved paths to it, so both share an origin as they do when deployed. Without it, nothing is proxied.
- **The tests need no service.** Their server answers `/api/session` itself, with the site's real headers, so the content security policy applies.

## Alternatives

- **A link that never changes.** It needs no request, but someone signed in reads "Sign in" on every page.
- **A cookie the page's script can read,** which would need no request either. The session's cookie would then have a readable companion that can disagree with it.
- **Remembering the last answer** in the browser, so a signed-in visitor doesn't see "Sign in" first. It leaves a trace of the account on the device after the session ends, to save a short change of label.
- **Switching at runtime,** by whether `/api/session` answers. A production deploy of the service would then show the link by itself, and opening accounts should be a decision.

## Consequences

- With the switch on, each page view makes one more request, which the account service answers.
- A signed-in visitor sees "Sign in" for a moment on each page before it becomes "Account".
- When the service is down, a browser logs the failed request in its console, which a page can't prevent. The site works as before, and the link leads to the host's error page.
- ADR 0021's "no server, accounts or analytics" stays true of what is built here. The account is another deployment's.
