# 0069: uiuxengine.com as an application, with pages in tabs

## Status

Accepted for 0.14.0. It decides the layout that [ADR 0044](0044-application-shell.md) keeps the state of. Its screen reader pass is still owed.

## Context

The site is the Engine's reference application ([ADR 0038](0038-reference-application.md)). It should look and work like the applications the Engine is for: editors, design tools and music software. Two things follow.

- **What it shows is the Engine.** If the site needs CSS of its own to make a component look right, either the component's default is wrong or a prop is missing, and everyone who uses the Engine has the same problem.
- **Someone who compares a Select with an Input wants both open.** Loading a new document for each click loses what was typed in a workbench, where a page was scrolled to and the sidebar's place.

Pages must still be files that read without JavaScript, have addresses of their own and can be found by a search engine ([ADR 0021](0021-site.md)).

## Decision

### Areas

| Area         | What it holds                                                                                      | Engine components               |
| ------------ | -------------------------------------------------------------------------------------------------- | ------------------------------- |
| Title bar    | Panel toggles, the Sizes menu, color mode, density and, when accounts are on, Account              | Bar, Tooltip, Segmented Control |
| Sidebar      | Every page: the six sections, then the guides, components, blocks and token collections in groups  | Panel, Nav                      |
| Tabs         | The open pages                                                                                     | Document Tab List               |
| Canvas       | The page                                                                                           | Panel                           |
| Bottom panel | On workbench pages, the React code, the spec, the agent's tab, the events and a block's source     | Panel, Tabs                     |
| Inspector    | On workbench pages, the controls and tokens. On Tokens, the editor. On guides, the page's headings | Panel                           |
| Status bar   | The version, what it promises, and links                                                           | Bar, Link                       |

The sidebar is the same on every page, so there is one place to look and nothing moves when a page opens.

### Two layouts

- **Docked,** from 60em wide and 30em high. The areas stand around the canvas and each scrolls on its own. The sidebar and the inspector are 240 px wide, the bottom panel is 240 px high, and the canvas keeps at least 480 px of width. 60em is the sum of the three widths.
- **One column,** anywhere else: phones, and large screens zoomed in. The document scrolls, the sidebar is a popover that the Menu button opens, and the inspector and the output take turns below the stage.

There is nothing in between. A layout that folds one panel at a time has more states to design and test than it has visitors. The queries are in `em`, so zooming in leads to the one column, which reflows down to 320 CSS px.

### No rule restyles the Engine

`shell.css` says where the areas stand and `site.css` styles what isn't a component: a guide's text, syntax colors and the workbench's stage. Neither names an Engine class or part, and a test keeps it so. What the site needed and the Engine didn't have became the Engine's: sizes on every control, a muted Link, strong text, the parts in [ADR 0068](0068-application-parts.md), a Panel as tall as its content where it's given no height, and a Toolbar that keeps a Select at its own width.

### Pages in tabs

| Action                                                                                          | Result                                                   |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| A click in the sidebar or on a link in a page                                                   | Opens in the preview tab, replacing what it showed       |
| A double click on the tab or the sidebar's item, Enter on the tab, or a change in the workbench | The tab is kept, and the next click opens a new one      |
| A click on a page that is already open                                                          | Goes to its tab                                          |
| The close button, a middle click or Delete                                                      | Closes the tab. After the last one, Home is shown        |
| Back and forward                                                                                | Move between pages, and reopen a closed one as a preview |
| A click with Cmd, Ctrl or Shift                                                                 | The browser's own tab or window                          |

Only the docked layout has tabs. In one column a link loads its page.

**How a page opens.** Every page is a static file, as before. A script takes a plain click on a link to a page of the site, loads that file, and puts its canvas and panels in the place of those that are shown. Then it hydrates them. The address, the title, the description and the canonical link follow.

- **The address changes first,** because a page's own links and images are relative to it.
- **A page that isn't shown is out of the document,** and comes back as it was: its islands stay mounted, and its areas are scrolled where they were. So no two pages share the document, and no id is in it twice.
- **Closing a tab unmounts its page.** So does replacing a preview.
- **A heading is the browser's to go to,** in this page or in one that has just opened, so `:target` and the browser's history work.
- **Kept tabs are remembered** in `uiuxengine.tabs`, at most 50, and checked when they're read. A page is loaded when its tab is first shown.
- **Anything unexpected is the browser's.** A page that can't be loaded, one from a newer deployment with other script files, `/account/`, `/api/`, files such as `llms.txt`, and links with a query all load as any link does.

**What a screen reader hears.** No document loads, so nothing would announce the page. A polite status in the tab strip says its name. The focus stays on the link or the tab that was pressed, and goes to `main` when what had it has left the document.

### Landmarks

The `banner`, the sidebar and the inspector as `complementary`, the site's one `navigation` in the sidebar, the tabs and the output as regions, `main`, and the `contentinfo`. The skip link comes first. Every Splitter is in the landmark of the panel it resizes.

## Alternatives

- **A framework's router, or rendering pages in the browser.** Each page would exist twice, as HTML and as data. Loading the HTML needs one script of about 250 lines and no dependency.
- **The View Transitions API.** It hides the jump between two documents and keeps nothing: not the text in a field, nor an open menu.
- **An `iframe` for each tab.** State would stay, but each page would load the shell's scripts again, and its menus and dialogs couldn't leave the frame.
- **Hidden pages that stay in the document.** Their ids would repeat, and every label and link that names an id could find the wrong page's.
- **Tabs on small screens.** Two rows of bars over a phone's page leave it little room, and the browser has tabs.

## Screen reader pass

The pass uses a wide window at `/components/button/`, and checks that:

- opening Menu from the sidebar announces "Menu, page", and the focus stays on the link, which is now the current page;
- the tab strip announces "Open pages", each tab's name, its position and which one is selected;
- Delete closes a tab, and the next one's name is announced;
- the sidebar's groups announce expanded and collapsed;
- the landmarks are the ones above, and a panel that is closed leaves the reading order.

| Screen reader | Version | Browser | Version | Result     |
| ------------- | ------- | ------- | ------- | ---------- |
| VoiceOver     |         | Safari  |         | Not tested |
| NVDA          |         | Firefox |         | Not tested |
| NVDA          |         | Chrome  |         | Not tested |

## Consequences

- The site is the test of the Engine's defaults. A change that makes it look wrong is a change to a default.
- A component's page, a guide and the tokens can be open at once, each as it was left.
- Scripts that run on a page have to start with its island, because a page may come and go without a load.
- Memory grows with each tab that has been shown. 50 is the most that are remembered, and a tab that isn't shown yet costs nothing.
