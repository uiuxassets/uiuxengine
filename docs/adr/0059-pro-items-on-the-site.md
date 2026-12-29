# 0059: Pro items on the site

## Status

Accepted. It adds to the site of [ADR 0021](0021-site.md) what [COMMERCIAL.md](../COMMERCIAL.md) says of Pro there: Pro items in the same lists as free ones, with a badge and a preview.

## Context

The site documents a block from its definition: the workbench, the props, the CSS and the example spec all come from it. A Pro block's definition is part of what a member gets, and this repository has none of it ([ADR 0051](0051-license-and-commercial-boundaries.md)). The site still has to say that the block exists, what it looks like and how to install it, to people and to agents.

## Decision

### The catalogue

- **`SITE_CATALOGUE=<folder>` when the site is built,** beside `SITE_URL` and `SITE_ACCOUNTS`. Without it, the site has no Pro items and builds as it does from this repository alone.
- **The folder has `pro-catalogue.json`,** an object with a list, `items`. Each entry has exactly five fields, all text:

  | Field         | Holds                                          |
  | ------------- | ---------------------------------------------- |
  | `name`        | The item's name, as in the registry            |
  | `title`       | Its title                                      |
  | `description` | One sentence on what it does                   |
  | `kind`        | `block`, the only kind there is                |
  | `engineRange` | The Engine versions it is made and checked for |

- **And two images of each item,** `<name>-light.png` and `<name>-dark.png`, of the same size. The catalogue names no files: the build derives both names from the checked item name.
- **Anything else stops the build:** another field, a missing one, a name that a free block has, a range the CLI can't read, or an image that isn't a regular PNG file of at most 1 MB. So a definition or source can't reach the site by being added to the catalogue.

### On the site

- **In the blocks' list,** after the free ones, with a "Pro" badge and the image.
- **A page at `/blocks/<name>/`** with the image, the commands to sign in and install, the Engine range and a link to `/pro/`. It has no workbench, props or spec, which need the definition.
- **The images are files of the site,** under `/images/pro/`, since its policy allows images from its own origin only ([ADR 0054](0054-site-on-cloudflare.md)). The page's color mode decides which one shows, and the browser loads only that one.
- **In `llms.txt`,** in a section of their own, with the same commands, so an agent can find a Pro block and say that it needs a membership.
- **The registry at `/r/` doesn't change.** It has free items only, and so has its agent index.

## Alternatives

- **The build downloads the catalogue from an address.** The build would need the network, and could differ from one run to the next.
- **A preview drawn by the definition,** as free blocks have. The definition or its CSS would then be public.

## Consequences

- The site's tests build it with a catalogue of their own, so nothing here depends on a real one.
- A change to a Pro item's entry reaches the site when it is next built and deployed.
- The MCP server doesn't list Pro items yet ([gap log](../GAPS.md)).
