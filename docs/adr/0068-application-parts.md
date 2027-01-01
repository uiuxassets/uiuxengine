# 0068: The parts of an application

## Status

Accepted for 0.14.0. The screen reader passes are still owed.

## Context

An application such as an editor is a few areas side by side: a title bar, a sidebar of places, a canvas, an inspector, a panel under the canvas and a status bar. The Engine had the controls inside them and the Splitter between them ([ADR 0049](0049-splitter.md)), and nothing for the areas. uiuxengine.com styled its own, and so would everyone else.

Two entries in the [gap log](../GAPS.md) waited for a second consumer: navigation links and a tooltip. The second consumer is the kind of application the Engine is for.

## Decision

Six components, all free. [ADR 0067](0067-document-tabs.md) has the tabs over a canvas.

| Component | What it is                                                         | In specs |
| --------- | ------------------------------------------------------------------ | -------- |
| Nav       | A `<nav>` with a column of items and groups                        | Yes      |
| Nav Group | A named group of items that closes, on a native `<details>`        | Yes      |
| Nav Item  | A native link with an icon and a current state                     | Yes      |
| Panel     | A surface that fills its place, with an optional bar over its body | Yes      |
| Bar       | A row with a start, a center and an end                            | Yes      |
| Tooltip   | The name of an icon-only control                                   | No       |

The Engine doesn't arrange them. Which areas there are, how large they are and what a small screen shows are the application's.

### Navigation

- **Items are links,** so a new tab, the context menu and a page without scripts work. Each is a tab stop, as links are, and there are no arrow keys.
- **`current`** is `aria-current="page"`. Contracts can map a boolean to `aria-current`, which is `page` on a link and `true` on anything else.
- **A group is a Disclosure** in how it works ([ADR 0061](0061-content-components.md)), from one internal hook, and starts open. Its label isn't a link, because one row can't both open and go somewhere.
- **One level.** A group holds items only, because a component can't contain itself ([ADR 0010](0010-composition.md)): Figma needs a component before the one that holds it. Places that nest deeper need a tree.
- **`iconOnly`** makes a slim column of an application's sections. Each item is a square with its icon, its label is its accessible name, and a Tooltip shows it beside the icon. Every item needs an icon, and groups aren't allowed, because neither could say what it is.
- An item's icon sits under its group's chevron, and its ring is inside it, because a panel scrolls and would cut one outside.

### Panel and Bar

- **A panel has no border.** Its bar and its body are two surfaces on `color.bg.canvas`, one `stroke.control` apart, so the canvas is the line. An application puts its panels the same distance apart, and every line is one color and one width.
- **A panel has no role.** It may be a `main`, an `aside` or neither, so the application puts it in one or passes a `role` and a name.
- **The body scrolls, not the page,** in a panel that is given a height. Without one, as in the one column of a small screen, the panel is as tall as its content. When it scrolls and nothing in it takes the focus, it becomes a tab stop, so the keyboard reaches its end.
- **A bar has three sizes:** 22 px for a status bar, 32 over a panel and 40 for a title bar, at least. They don't follow the density, as a control does, but a bar grows with what is in it.
- **The center is the bar's center** when the sides differ, because the sides grow equally.

Text gains `truncate`, for a title or a status: one line, as wide as what it says, cut when there is less room.

### Tooltip

- **It names the control.** `<Tooltip label="Add"><Button icon={IconPlus} /></Tooltip>` writes the name once: it is shown, and is the button's accessible name. Nothing is announced twice. A control that has another name is described by the label instead.
- **It shows at once,** under the pointer and on keyboard focus. Not on touch, which has no hover. Only one shows at a time.
- **`side`** is `below` the control, or `beside` it for controls in a column, where a name below would cover the next one.
- **It can be dismissed, reached and read** (WCAG 1.4.13): Escape hides it and does nothing else, the pointer can move onto it, and it stays until the pointer or the focus leaves.
- **It is a manual popover.** An automatic one would close the menu that is open.
- **Not in specs.** There a control states its own name, which validation checks. A name that comes from a parent couldn't be.

A Toolbar takes a Tooltip around a Button.

## Alternatives considered

- **One App Shell component** with every area. It would decide the layout of every application, which is what differs between them. A finished arrangement is a block's job.
- **A tooltip on every icon-only Button by itself.** It saves a wrapper, and changes every Button that exists, with no way to say where the name is on the page already.
- **Navigation as a list,** `<ul>` and `<li>`. Some screen readers then say how many items there are. It adds an element to every item that the design has no part for. The screen reader pass decides whether it comes back.
- **Heights of a bar from the density.** A title bar in comfortable would be 64 px high around a 32 px control.

## Consequences

- An application's frame is made of Engine parts and a CSS grid.
- Small screens, saved sizes and which panel is open stay the application's code.
