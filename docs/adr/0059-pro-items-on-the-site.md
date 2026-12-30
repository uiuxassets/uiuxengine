# 0059: Pro items on the site

## Status

Accepted. It adds to the site of [ADR 0021](0021-site.md) what [COMMERCIAL.md](../COMMERCIAL.md) says of Pro there: Pro items in the same lists as free ones, with a badge, a live preview, their code for members, and the prices.

## Context

The site documents a block from its definition: the workbench, the props, the CSS and the example spec all come from it. A Pro block's definition is part of what a member gets, and this repository has none of it ([ADR 0051](0051-license-and-commercial-boundaries.md)). The site still has to say that the block exists, let a person try it, and say how to install it, to people and to agents. A member should also be able to read its code there, as anyone can read a free block's.

## Decision

### The catalogue

- **`SITE_CATALOGUE=<folder>` when the site is built,** beside `SITE_URL` and `SITE_ACCOUNTS`. Without it, the site has no Pro items and builds as it does from this repository alone.
- **The folder has `pro-catalogue.json`,** an object with exactly three fields: `items`, `prices` and `previews`. Each entry of the list `items` has exactly five fields, all text:

  | Field         | Holds                                          |
  | ------------- | ---------------------------------------------- |
  | `name`        | The item's name, as in the registry            |
  | `title`       | Its title                                      |
  | `description` | One sentence on what it does                   |
  | `kind`        | `block`, the only kind there is                |
  | `engineRange` | The Engine versions it is made and checked for |

- **`prices`** has a year's price before tax for `solo` and `team`, each a whole amount in `eur` and `usd`. They are never in this repository.
- **`previews`** is the origin that serves the live previews, such as `https://preview.uiuxengine.com`.
- **And two images of each item,** `<name>-light.png` and `<name>-dark.png`, of the same size. The catalogue names no files: the build derives both names from the checked item name.
- **Anything else stops the build:** another field, a missing one, a price that isn't a whole amount, a previews' address with a path, a name that a free block has, a range the CLI can't read, or an image that isn't a regular PNG file of at most 1 MB. So a definition or source can't reach the site by being added to the catalogue.

### On the site

- **In the blocks' list,** after the free ones, with a "Pro" badge and the image.
- **A page at `/blocks/<name>/`** with a Preview tab and a Code tab, the commands to sign in and install, the Engine range and a link to `/pro/`. It has no workbench, props or spec, which need the definition.
- **The Preview tab** is the working block in a frame, from the previews' origin at `/<name>/`:
  - A person resizes it with two Splitters, which also work by keyboard, or picks a desktop, tablet or phone width, light or dark, and full screen.
  - The color mode and density travel in the address's fragment, `#mode=dark&density=compact`, so a change doesn't reload the frame, and the two sites share no script and no message.
  - The site's policy allows frames from that origin only, and none without a catalogue. The frame is sandboxed, and can't open windows, send forms or move the page.
  - Without script, the page shows the item's image instead.
- **The Code tab** asks `/api/source/<name>.json`, or `/api/source/<name>/<version>.json`, on the site's own origin, which another deployment serves ([ADR 0056](0056-sign-in-on-the-site.md)). It asks only once the tab is opened.
  - A `200` has `version`, `versions` and `files`, each with a `path` and `content`. The page shows one file at a time, with a copy button.
  - A `401` means signed out, and a `403` says why in `error` and `reason`, with the version the person may have, if any, in `downloadable`.
  - Anyone without the code sees drawn lines in its place, with "Get Pro" and "Sign in". The page never holds any of it.
- **On `/pro/`,** the prices after the introduction, and links to buy, which the account service serves. Without a catalogue, the page has no prices.
- **The images are files of the site,** under `/images/pro/`, since its policy allows images from its own origin only ([ADR 0054](0054-site-on-cloudflare.md)). The page's color mode decides which one shows, and the browser loads only that one.
- **In `llms.txt`,** in a section of their own, with the same commands, so an agent can find a Pro block and say that it needs a membership.
- **The registry at `/r/` doesn't change.** It has free items only, and so has its agent index.

## Alternatives

- **The build downloads the catalogue from an address.** The build would need the network, and could differ from one run to the next.
- **Images only.** Nobody could try a block before buying it.
- **A preview on the site's own origin.** Its scripts would run where the session cookie is, and Pro code would be among the site's files. On another origin it has neither.
- **The code in the page, hidden until someone signs in.** It would be public.

## Consequences

- The site's tests build it with a catalogue of their own, so nothing here depends on a real one.
- A change to a Pro item's entry or to a price reaches the site when it is next built and deployed.
- What a preview publishes is decided where it is built. A browser gets compressed code that runs the block, and not its source or its definition.
- The MCP server doesn't list Pro items yet ([gap log](../GAPS.md)).
