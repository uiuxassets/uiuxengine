# 0064: Heading and Text

## Status

Accepted. It was asked for in the review of [ADR 0062](0062-layout-container.md), and is built with it.

## Context

With a layout container a spec can hold a screen, and no component says what the screen is. A title and a paragraph are the two things every screen has that no component is. In React they are native elements, so nothing asked for them until specs could hold more than one component.

A heading has a problem of its own. Its level is part of a page's outline, and a spec doesn't know what page it is in. An agent that writes "level 1" gives the page a second `h1`, and one that picks a level for its size breaks the outline.

## Decision

### Heading

`uiux.heading`, with two props:

- **`text`,** which is required.
- **`level`:** `title`, `section` or `group`, default `section`. It names a place in the content, not a number, and the size follows it: `text.heading.lg`, `md` and `sm`. So a heading can't be chosen for its size.

**The host decides where the content starts.** `title` is an `h2` unless the host says otherwise, since a page has its own `h1`, and `section` and `group` are the two levels below it. In React, `HeadingLevelProvider` sets the level a `title` has, around a `SpecRenderer` or anything else, and no heading goes past `h6`. A Dialog's own title is an `h2`, so a `title` inside a Dialog is an `h3`.

### Text

`uiux.text`, a paragraph, with four props:

- **`text`,** which is required, and is plain. No markup, no line breaks and no links: a Link is a component of its own.
- **`tone`:** `default` or `muted`.
- **`size`:** `sm` or `md`, and **`weight`:** `regular` or `strong`, for a few words that stand out ([ADR 0066](0066-control-sizes-and-defaults.md)).

Both fill their container and wrap between words, with a minimum width of 160 in a row, as a Field has.

## Alternatives considered

- **`level` as a number from 1 to 6.** It is HTML's own, and it asks an agent for something it can't know.
- **`level` and `size` apart.** Every use so far has them agree, and two props can disagree.
- **Markdown in Text.** It needs a parser, a policy for links and images, and a design for each element. A component for each is what the Engine already has.
- **A `caption` or `code` style.** Nothing asks for them yet. Code Block shows code.

## Compatibility

Two new components, both allowed in specs. `HeadingLevelProvider` is new in `@uiuxengine/react`. Nothing else changes.

## Consequences

- A spec can title a screen and explain a choice, and the page's outline stays right.
- A host that shows specs under its own headings has to set the level. The guide says so, next to `SpecRenderer`.
