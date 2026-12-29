# 0044: The reference application's shell

## Status

Accepted, for Milestone 8, and deployed with 0.5.2. It decides the layout for [ADR 0038](0038-reference-application.md), and keeps [ADR 0021](0021-site.md): the site is static HTML built from the definitions, with islands.

Every acceptance criterion below but the screen reader pass is tested in Chromium, Firefox and WebKit. The maintainer accepted the ADR with the [screen reader pass](#screen-reader-pass) still owed, as Select's NVDA pass is.

## Context

ADR 0038 gave component, block and token pages a three-column workspace and a generated workbench. The site still reads as a documentation website, though: a sticky header and a notice above a page that scrolls as a whole, a footer below it, and a sidebar and an inspector that stick to the top of the window. The applications the Engine is for, such as developer tools, design tools and music software, are laid out in panels that each keep their place and scroll on their own.

The site should become an integrated environment for discovering, inspecting, customizing and exporting components and themes. The shell comes first, because every later milestone puts something in it: the shell primitives (Milestone 9), the theme and component workbench (Milestone 10) and functional specs (Milestone 11). The Engine has none of those primitives yet, so the shell starts as the site's own CSS on the Engine's tokens, with native stand-ins recorded in the [gap log](../GAPS.md), as ADR 0038 asks.

Three constraints hold:

- Pages are static and must read without JavaScript.
- Islands are separate React roots, so state that more than one of them uses needs a single owner.
- The shell must work from a phone to a wide desktop, at any browser zoom.

## Decision

### Regions

- **Top bar:** the brand, the current section, and the color mode and density settings.
- **Rail:** the sections (Home, Docs, Components, Blocks, Tokens and Changelog), each a link with an icon and a short visible label. Icon-only items wait for a Tooltip (Milestone 9), and the gap log records that.
- **Sidebar:** the current section's navigation, a `nav` of grouped lists of links. Groups such as "Inputs" are site data until another consumer needs them, because contracts get no field that only the documentation reads (ADR 0038).
- **Center:** a page bar with the page's title and actions, then the stage or the page's content. On workbench pages a bottom panel follows, with the React output, the spec and the event log.
- **Inspector:** on workbench pages, the generated controls and the tokens each part uses. On guides, the page's outline.
- **Status bar:** the version and whether the build is a preview, which replaces the notice, and links to the registry, `llms.txt`, licensing and the repository, which replace the footer.

The home page becomes a Welcome view in the center, with the content it has today: what the Engine is, one definition in React and Figma, and the spec demo.

### Adaptive tiers

Panels have minimum sizes:

- the rail, 48 px;
- the sidebar, 220 px;
- the stage, 480 px;
- the inspector, 300 px;
- the bottom panel, 160 px tall.

The tiers follow from their sums. Media queries use `em`, so browser zoom and a larger default font move a page to a narrower tier, as a smaller window would. The sums put the tiers at about 72em and 56em; Milestone 8 sets the final values.

- **Wide:** every region.
- **Medium:** the sidebar folds into the rail and opens over the center.
- **Narrow,** for tablets, phones and high zoom: one column.
  - A menu button in the top bar opens the navigation as a popover, declared with the HTML `popover` attribute, which works without JavaScript.
  - The stage comes first, then what the inspector and the bottom panel hold on wider screens. Until the Engine has Tabs (Milestone 9), Milestone 8 shows them as stacked sections, or switches between them with a site-local stand-in recorded in the gap log. Tabs replace either.
  - The document scrolls instead of its regions.
- **Short** viewports, under 48em tall, such as a 1280 by 720 window: the bottom panel stops docking and follows the stage, so the stage keeps the height and nothing a person chose is hidden.

As space shrinks, the sidebar collapses first, then the inspector moves below the stage, then the bottom panel. The minimums decide when a tier changes. On the wide and medium tiers the stage never gets narrower than its minimum. On the narrow tier it takes the column's width, down to 320 CSS px, and content wider than that scrolls sideways inside the stage, so the page itself never scrolls sideways. A tier collapses panels without changing what a person chose, so widening the window restores their choice.

Panels collapse and expand, but their widths are fixed. Resizing waits for a Splitter in the Engine (Milestone 9).

### State

Each piece of state has one owner and one place it's kept:

| State             | Examples                                                                              | Kept in                                       | Lasts               |
| ----------------- | ------------------------------------------------------------------------------------- | --------------------------------------------- | ------------------- |
| Preferences       | Color mode and density                                                                | `uiuxengine.color-mode`, `uiuxengine.density` | Until changed       |
| Layout            | Which panels are open; later their sizes and active tabs                              | `uiuxengine.layout`                           | Until changed       |
| Theme draft       | The token overrides being edited                                                      | `uiuxengine.tokens.v1`                        | Until reset         |
| Page state        | The scroll position of each section's sidebar                                         | `sessionStorage`, per section                 | The browser session |
| Workbench session | A node's props, slots and state, forced states, scenario, stage context and event log | Memory, in the workbench island               | The page            |

- **Validated on every read.** The script in the head that applies persisted data before paint checks it, and so does the client. The layout is stored as `{ "version": 1, … }`. Data that is invalid, of another version or missing falls back to the defaults, which then replace it. There is no migration, as [ADR 0009](0009-version-policy.md) allows before 1.0. Preferences are checked against their allowed values, and token overrides against the Engine version, as they are today.
- **Storage may be missing.** When storage is unavailable, as in some private windows, or refuses a write, the defaults apply and changes last for the page. Nothing throws, and the page works as it would with nothing saved.
- **Derived, never stored.** The React output, the spec, the tokens each part uses and generated CSS are computed on each render from the state that owns them.
- **One island per workbench.** The stage, the bottom panel and the inspector are one React root. Its wrapper uses `display: contents`, so its parts take their places in the shell's grid, as the stage and inspector already do (ADR 0038). There are no portals and no second root holding a copy.
- **One store across islands.** Islands that share state, such as the top bar's settings, the workbench and the token editor, read and write it through one typed store in `apps/site`, generalized from `token-store.ts`. It validates what it reads, notifies its subscribers and follows changes made in other tabs. It is application code and isn't exported.
- **No single-page app, state library or package** until the gap log shows the need.

Workbench session state ends with the page. Milestone 10 decides whether a workbench's configuration goes into the URL, so that it can be shared and survives navigation.

### Progressive enhancement

- **Without JavaScript,** every page reads and navigates, and panels show their tier's defaults.
- **Controls that need JavaScript,** such as panel toggles, are shown and enabled only once their handlers are ready: when the island that owns them has hydrated, not when the script in the head runs. None of them is ever visible and dead.
- **View transitions.** Cross-document view transitions keep the shell still while the center changes, and they run only under `prefers-reduced-motion: no-preference`. Navigation never depends on them. A browser without them navigates normally, and no test of navigation relies on them. Cursor's built-in browser (Electron 43, Chrome 150) stops drawing after one, and a reload doesn't recover the tab. So the site opts out under any Electron user agent, with a later `@view-transition { navigation: none; }`. Other Electron apps are untested and lose only the cross-fade. One Chromium test checks that a navigation starts a transition under a plain user agent and none under an Electron one.

### Ownership

- The shell is application code in `apps/site`, on public entry points only, as ADR 0038 requires. Milestone 8 changes nothing in `packages/`.
- A stand-in for a missing primitive stays in the site, and goes in the gap log with its triage. It is deleted when the primitive lands, and it never becomes a public API.
- Foundational primitives, such as Tabs, Toolbar and Splitter, are open source ([COMMERCIAL.md](../COMMERCIAL.md)). Whether a workspace template becomes a free block or stays Pro is decided once the shell has settled.
- Docking, a general workspace abstraction and public behavior hooks wait for a demonstrated need.

### Acceptance criteria for Milestone 8

- **Landmarks.** One `banner`, labelled `navigation` landmarks, one `main` and the status bar as `contentinfo`. The skip link to `main` stays first. On workbench pages the inspector is a labelled `region` inside `main`, because the workbench's island renders there and a `complementary` landmark can't sit inside `main`. On guides, the outline is `complementary`, outside `main`.
- **Keyboard.**
  - Tab order follows the visual order at every tier, and everything is reachable.
  - Each panel toggle is a button with `aria-expanded` and `aria-controls`.
  - Collapsing the panel that holds focus moves focus to its toggle.
  - Nothing traps focus.
  - Moving between regions with F6, as desktop tools do, is considered and deferred until the gap log asks for it.
- **Focus.** Focus is visible everywhere, drawn with the Engine's focus tokens. The current page's link has `aria-current="page"` and is scrolled into view in the sidebar. After a navigation, focus starts where the browser starts it.
- **Scroll regions.**
  - On the wide and medium tiers, `body` doesn't scroll and each region scrolls on its own.
  - A region that scrolls is labelled, and can be scrolled from the keyboard.
  - A link to an anchor, such as a token on the token page, scrolls the region that holds it.
  - The sidebar keeps its scroll position for the session.
- **Reduced motion.** No panel animates and no view transition runs under `prefers-reduced-motion: reduce`.
- **Forced colors.** Panel boundaries stay visible. The site draws borders as inset box shadows today, which forced colors removes.
- **Zoom and reflow.** Pages work at 200% and 400% zoom, and the page never scrolls horizontally at a width of 320 CSS px.
- **Persistence.** Invalid, foreign-version and missing layout data, and storage that is unavailable, each fall back to the defaults, and browser tests prove it.
- **No dead controls.** A browser test checks that a panel toggle works the first time it's visible.
- **Screen readers.** Manual passes with VoiceOver and NVDA confirm:
  - the landmarks and their names;
  - that each scroll region is announced and reachable;
  - that the workbench's parts, placed with `display: contents`, keep their roles and names.

  They are recorded with the roadmap's other screen reader passes.
- **Checks.** axe passes on every page in Chromium, Firefox and WebKit, and each stand-in is in the gap log with its triage.

## Screen reader pass

The browser tests in `apps/site/build.test.ts` cover every criterion above but this one, in Chromium, Firefox and WebKit. What a screen reader announces needs a person. The pass uses the Button page (`/components/button/`), a guide (`/docs/installation/`) and the token page (`/tokens/`), first in a wide window and then in a narrow one, and checks that:

- **Landmarks.** The landmarks list (the rotor in VoiceOver, Insert+F7 or D in NVDA) has the banner, the navigation "Sections", the navigation named after the section, main and the content info. On the Button page, main holds the regions "Workbench", "Output" and "Inspector". On the guide, the complementary "On this page" follows main.
- **Skip link.** The first Tab announces "Skip to content", and activating it moves to main.
- **Current page.** The sidebar's link to the page is announced as the current page, and the rail's link to its section as current.
- **Panel toggles.** Each toggle announces its name, a button and "expanded". Pressing it announces "collapsed", focus stays on it, and the panel leaves the reading order.
- **Scroll regions.** The sidebar, main, the inspector, the bottom panel's code and its event log are each reached by Tab or by moving through landmarks and regions, announced by name, and scroll with the reading cursor.
- **The workbench's parts,** placed with `display: contents`, keep their roles and names: the stage's comboboxes and component, the bottom panel's React, Spec and Events buttons announced as toggle buttons with their pressed state, and the inspector's labelled controls.
- **Event log.** With the Events view shown, pressing the stage's Button announces the new entry.
- **Menu.** In a narrow window, the Menu button announces a collapsed button. Opening it puts the rail and the sidebar next in the reading order, and Escape closes it and returns focus to the button.

| Screen reader | Version      | Browser | Version | Result                                                                             |
| ------------- | ------------ | ------- | ------- | ---------------------------------------------------------------------------------- |
| VoiceOver     | macOS 27.2.1 | Safari  | 27.2    | Spot-checked on 6 December 2026, no defects found. The full script is still to run |
| NVDA          |              | Firefox |         | Not tested                                                                         |
| NVDA          |              | Chrome  |         | Not tested                                                                         |

A row is filled in with the versions used and either "Passes" or the defects found, each fixed as a defect of the shell.

## Consequences

- The site looks and behaves like the applications the Engine is for, and every later milestone has a place in it: Tabs in the bottom panel and the inspector, a Splitter between panels, customization in the inspector, and functional specs on the stage.
- The site gets more CSS and a little more JavaScript. Pages still read without JavaScript, and search engines still see every page as HTML.
- Workbench state is still lost on navigation. That is acceptable until Milestone 10 decides about the URL, and a single-page app comes only with evidence.
- The site's tests change with the layout, and gain checks for the tiers, persistence, forced colors and zoom.
