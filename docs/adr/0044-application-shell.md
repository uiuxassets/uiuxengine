# 0044: The reference application's state

## Status

Accepted. It decides what the site's shell keeps and how it degrades. [ADR 0069](0069-site-as-an-application.md) decides its areas, its layouts and how pages open. The [screen reader pass](#screen-reader-pass) is still owed.

## Context

[ADR 0038](0038-reference-application.md) makes the site an application: an environment for discovering, inspecting, customizing and exporting components and themes. Three constraints hold:

- Pages are static and must read without JavaScript ([ADR 0021](0021-site.md)).
- Islands are separate React roots, so state that more than one of them uses needs a single owner.
- The shell must work from a phone to a wide desktop, at any browser zoom.

## Decision

### State

Each piece of state has one owner and one place it's kept:

| State             | Examples                                                                              | Kept in                                                                    | Lasts               |
| ----------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------- |
| Preferences       | Color mode, density and whether the sections have labels                              | `uiuxengine.color-mode`, `uiuxengine.density`, `uiuxengine.section-labels` | Until changed       |
| Layout            | Which panels are open, their sizes and the tabs chosen in them                        | `uiuxengine.layout`                                                        | Until changed       |
| Theme draft       | The token overrides being edited                                                      | `uiuxengine.tokens.v1`                                                     | Until reset         |
| Open pages        | The tabs that are kept ([ADR 0069](0069-site-as-an-application.md))                   | `uiuxengine.tabs`                                                          | Until closed        |
| Page state        | Where each of the sidebar's lists was scrolled to                                     | `sessionStorage`                                                           | The browser session |
| Workbench session | A node's props, slots and state, forced states, scenario, stage context and event log | Memory, in the workbench island                                            | The page's tab      |

- **Validated on every read.** The script in the head that applies persisted data before paint checks it, and so does the client. The layout is stored with its version. Data that is invalid, of another version or missing falls back to the defaults, which then replace it. There is no migration, as [ADR 0009](0009-version-policy.md) allows before 1.0. Preferences are checked against their allowed values, and token overrides against the Engine version, as they are today.
- **Storage may be missing.** When storage is unavailable, as in some private windows, or refuses a write, the defaults apply and changes last for the page. Nothing throws, and the page works as it would with nothing saved.
- **Derived, never stored.** The React output, the spec, the tokens each part uses and generated CSS are computed on each render from the state that owns them.
- **One island per workbench.** The canvas, the bottom panel and the inspector are one React root. Its wrapper uses `display: contents`, so its parts take their places in the shell's grid. There are no portals and no second root holding a copy.
- **One store across islands.** Islands that share state, such as the title bar's settings, the workbench and the token editor, read and write it through one typed store in `apps/site`, generalized from `token-store.ts`. It validates what it reads, notifies its subscribers and follows changes made in other tabs. It is application code and isn't exported.
- **No state library or package** until the gap log shows the need.

Workbench session state ends when its page's tab closes. Milestone 10 decides whether a workbench's configuration goes into the URL, so that it can be shared.

### Progressive enhancement

- **Without JavaScript,** every page reads and navigates, and every panel the layout has is shown.
- **Controls that need JavaScript,** such as panel toggles, are shown and enabled only once their handlers are ready: when the island that owns them has hydrated, not when the script in the head runs. None of them is ever visible and dead.
- **No panel animates.**

### Ownership

- The shell is application code in `apps/site`, on public entry points only, as ADR 0038 requires.
- A stand-in for a missing primitive goes in the gap log with its triage. It is deleted when the primitive lands, and it never becomes a public API.
- Foundational primitives, such as Tabs, Toolbar and Splitter, are open source ([COMMERCIAL.md](../COMMERCIAL.md)).
- Docking, a general workspace abstraction and public behavior hooks wait for a demonstrated need.

### What the tests hold

- **Keyboard.** Everything is reachable, in the visual order. Each panel toggle is a button with `aria-expanded` and `aria-controls`, and keeps the focus. Nothing traps focus. Moving between areas with F6, as desktop tools do, waits for the gap log to ask for it.
- **Focus** is visible everywhere. The current page's link has `aria-current="page"` and is scrolled into view in the sidebar.
- **Scrolling.** Docked, the document doesn't scroll and each area does. A link to an anchor scrolls the area that holds it. Each of the sidebar's lists keeps its place for the session.
- **Forced colors.** The lines between areas stay visible.
- **Zoom and reflow.** Pages work at 200% and 400% zoom, and the page never scrolls sideways at a width of 320 CSS px.
- **Persistence.** Invalid, foreign-version and missing data, and storage that is unavailable, each fall back to the defaults.
- **axe** passes on every page in Chromium, Firefox and WebKit.

## Screen reader pass

What a screen reader announces needs a person. The pass uses the Button page (`/components/button/`), a guide (`/docs/installation/`) and the token page (`/tokens/`), first in a wide window and then in a narrow one, and checks that:

- **Skip link.** The first Tab announces "Skip to content", and activating it moves to main.
- **Panel toggles.** Each toggle announces its name, a button and "expanded". Pressing it announces "collapsed", focus stays on it, and the panel leaves the reading order.
- **Areas that scroll** are reached by Tab or by moving through landmarks, and scroll with the reading cursor.
- **The workbench's parts,** placed with `display: contents`, keep their roles and names: the stage's comboboxes and component, the output's tabs, and the inspector's labelled controls.
- **Event log.** With the Events tab shown, pressing the stage's Button announces the new entry.
- **Menu.** In a narrow window, the Menu button announces a collapsed button. Opening it puts the sidebar next in the reading order, and Escape closes it and returns focus to the button.

| Screen reader | Version | Browser | Version | Result     |
| ------------- | ------- | ------- | ------- | ---------- |
| VoiceOver     |         | Safari  |         | Not tested |
| NVDA          |         | Firefox |         | Not tested |
| NVDA          |         | Chrome  |         | Not tested |

## Consequences

- Each value has one owner, so islands can't disagree about it.
- Pages still read without JavaScript, and search engines still see every page as HTML.
