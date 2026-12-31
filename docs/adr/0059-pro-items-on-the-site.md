# 0059: Pro items on the site

## Status

Accepted. It adds to the site of [ADR 0021](0021-site.md) what [COMMERCIAL.md](../COMMERCIAL.md) says of Pro there: Pro items in the same lists and on the same page as free ones, with a badge, a live preview, their contract, their code for members, and the prices.

## Context

The site documents a block from its definition: the workbench, the props, the CSS and the example spec all come from it. A Pro block's definition is part of what a member gets, and this repository has none of it ([ADR 0051](0051-license-and-commercial-boundaries.md)). The site still has to say that the block exists, let a person try it, and say how to install it, to people and to agents. A member should also be able to read its code there, as anyone can read a free block's.

A definition has two parts. The contract says what the block takes: its props, slots, events and guidelines. The design says how it is made. Someone deciding whether to use a block needs the first, as does an agent, and it is what any library documents in public. The work a member pays for is in the second, and in the React source.

## Decision

### The contract is public

- **Anyone may read a Pro block's contract and one example spec,** signed out, on its page and in `llms.txt`. Its design and its React source are for members.
- **Publishing a contract grants no license to the block.** It is there to be read. The block, its contract included, stays under the [Pro License Agreement](../../apps/site/content/legal/pro-license.md).
- **An account is never needed to try a block.** The inspector works for everyone, as on a free block's page.

### The catalogue

- **`SITE_CATALOGUE=<folder>` when the site is built,** beside `SITE_URL` and `SITE_ACCOUNTS`. Without it, the site has no Pro items and builds as it does from this repository alone.
- **The folder has `pro-catalogue.json`,** an object with exactly three fields: `items`, `prices` and `previews`. Each entry of the list `items` has exactly seven fields:

  | Field         | Holds                                          |
  | ------------- | ---------------------------------------------- |
  | `name`        | The item's name, as in the registry            |
  | `title`       | Its title                                      |
  | `description` | One sentence on what it does                   |
  | `kind`        | `block`, the only kind there is                |
  | `engineRange` | The Engine versions it is made and checked for |
  | `contract`    | Its contract, as in its definition             |
  | `example`     | One spec of the block, valid by that contract  |

- **`prices`** has a year's price before tax for `solo` and `team`, each a whole amount in `eur` and `usd`. They are never in this repository.
- **`previews`** is the origin that serves the live previews, such as `https://preview.uiuxengine.com`.
- **And two images of each item,** `<name>-light.png` and `<name>-dark.png`, of the same size. The catalogue names no files: the build derives both names from the checked item name.
- **Anything else stops the build:** another field, a missing one, a price that isn't a whole amount, a previews' address with a path, a name that a free block has, a range the CLI can't read, a contract that isn't valid, has a field contracts don't have or has another item's id, an example that its contract refuses, or an image that isn't a regular PNG file of at most 1 MB. So a design or source can't reach the site by being added to the catalogue.

### For agents

- **`/r/catalogue.json`,** which the build writes only when it has a catalogue: an agent index ([ADR 0018](0018-agent-access.md)) of the Pro items, each with `access: "pro"` and the command that installs it from the registry that serves it. It has what the contract says and the example, and no design.
- **The MCP server reads it** beside the registry's own index, without a credential. `list_definitions` lists its items as available, `get_definition` returns them with a note that installing one needs a membership, and `validate_spec` names the install command when a spec uses one. An item the registry has itself comes first.
- **Any registry may have one.** Without it, nothing changes.

### On the site

- **In the blocks' list,** after the free ones, with a "Pro" badge and the image.
- **A page at `/blocks/<name>/`, the same as a free block's:** one component draws both, with the same toolbar, stage, inspector, bottom panel and reference. Only what the site doesn't have differs, and the page says so where it would be:

  | Part      | A free block                                                                                           | A Pro block                                                               |
  | --------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
  | Stage     | The block, in the page                                                                                 | The working block, in a frame                                             |
  | Inspector | Props, slots, visual states and tokens                                                                 | Props and slots, from the contract                                        |
  | Events    | A live log                                                                                             | What the block reports, without a log                                     |
  | Source    | Its registry item's files                                                                              | The same view, once the service answers for a member                      |
  | Reference | Every variant and state, then install, usage, guidelines, props, slots, events, accessibility and spec | The same without every variant and state, and with the command to sign in |

- **The stage's frame** shows the previews' origin at `/<name>/`:
  - A person resizes it with two Splitters, which also work by keyboard, or picks a tablet or phone width, a color mode, a density, and full screen. A free block's stage has the same controls.
  - The state travels in the address's fragment: `#mode=dark&density=compact`, with `&props=` and encoded JSON once a person sets a prop. So a change doesn't reload the frame, and the two sites share no script and no message.
  - Only the props a person set are sent. The preview's own example decides the others, and checks each value it is given against the contract. A destination is never sent, since it is a URL.
  - The site's policy allows frames from that origin only, and none without a catalogue. The frame is sandboxed, and can't open windows, send forms or move the page.
  - Without script, the page shows the item's image instead.
- **The Source tab** asks `/api/source/<name>.json`, or `/api/source/<name>/<version>.json`, on the site's own origin, which another deployment serves ([ADR 0056](0056-sign-in-on-the-site.md)). It asks only once the tab is opened.
  - A `200` has `version`, `versions` and `files`, each with a `path` and `content`. The page shows one file at a time, with a copy button.
  - A `401` means signed out, and a `403` says why in `error` and `reason`, with the version the person may have, if any, in `downloadable`.
  - Anyone without the code sees why in its place, with what to do next, such as "Get Pro" and "Sign in". The page never holds any of it.
- **On `/pro/`,** the prices after the introduction, and links to buy, which the account service serves. Without a catalogue, the page has no prices.
- **The images are files of the site,** under `/images/pro/`, since its policy allows images from its own origin only ([ADR 0054](0054-site-on-cloudflare.md)). The page's color mode decides which one shows, and the browser loads only that one.
- **In `llms.txt`,** in a section of their own, with their guidelines, props, slots and the same commands, so an agent can choose a Pro block for the right reason and say that it needs a membership.
- **The registry at `/r/` doesn't change.** It has free items only, and so has its agent index.

## Alternatives

- **The build downloads the catalogue from an address.** The build would need the network, and could differ from one run to the next.
- **Images only.** Nobody could try a block before buying it.
- **A page of its own for Pro,** with a Preview and a Code tab. Two layouts for one kind of thing, and every improvement to the workbench would be made twice or be missing from one.
- **The inspector for members only.** It would hide what someone needs before buying, and the preview's compressed code names the props anyway.
- **The whole definition in the catalogue.** The design is much of what a member pays for.
- **Messages between the site and the frame,** for a live event log. Each side would then have to trust, check and version what the other sends.
- **A preview on the site's own origin.** Its scripts would run where the session cookie is, and Pro code would be among the site's files. On another origin it has neither.
- **The code in the page, hidden until someone signs in.** It would be public.

## Consequences

- The site's tests build it with a catalogue of their own, so nothing here depends on a real one.
- A change to a Pro item's entry or to a price reaches the site when it is next built and deployed.
- What a preview publishes is decided where it is built. A browser gets compressed code that runs the block, and not its source or its design.
- The MCP server lists Pro items for a project whose registry is `https://uiuxengine.com/r`. A release's snapshot has no catalogue, so a project that names one sees that release's own items only.
