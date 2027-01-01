# Roadmap

The Engine aims to be an integrated foundation for sophisticated, high-density applications across code, agents and Figma, not a long catalogue of components. From Milestone 8, uiuxengine.com, its reference application ([ADR 0038](adr/0038-reference-application.md)), leads the work: what it needs and works around decides what comes next, through the [gap log](GAPS.md). Each milestone takes the smallest coherent set of capabilities that the next concrete application experience needs. The [changelog](../CHANGELOG.md) says what each release changed.

## Milestone 1: one Button through every consumer (done)

Tokens, the contract and design model, a native React Button with UI/UX Icons, a Figma plugin that syncs it in place, and validated specs that render it. Validated in Figma on 27 November 2026.

## Milestone 2: model extensions (done)

Composition, independent state dimensions, identity across renames, and typography and shadow tokens, in ADRs [0010](adr/0010-composition.md) to [0013](adr/0013-composite-tokens.md).

## Milestone 3: one block through every channel (done)

The Empty State, a definition plus React source, through the CLI and its lockfile, Figma, the MCP server and specs, proven in a project outside the workspace by `pnpm block:check` (ADRs [0014](adr/0014-text-layout.md) to [0018](adr/0018-agent-access.md)).

## Milestone 4: open-source distribution (done, published as 0.1.0)

The packages on npm, an immutable registry snapshot for each release, and uiuxengine.com as a static site built from the definitions (ADRs [0019](adr/0019-releases.md) to [0021](adr/0021-site.md)).

## Milestone 5: interaction foundation (0.3.0, released)

Select and Option, with component state and events, collections and selection, forms and overlays, in ADRs [0023](adr/0023-interaction-architecture.md) to [0029](adr/0029-figma-variant-budget.md), tested in Chromium, Firefox and WebKit. The [review of 0.3.0](reviews/0.3.0.md) lists what it got wrong.

## Milestone 6: menus, fields and dialogs (0.4.0, released)

Menu, Input and Field, and Dialog, with trustworthy runtime state, attributable actions and spec eligibility, in ADRs [0030](adr/0030-runtime-state-lifecycle.md) to [0036](adr/0036-spec-eligibility.md), and content slots as native Figma slots ([ADR 0037](adr/0037-native-figma-slots.md)).

## Milestone 7: the reference workbench and the token loop (0.5.2, released)

A workbench on every component and block page, and project token overrides that reach CSS, the manifest and Figma ([ADR 0038](adr/0038-reference-application.md), [ADR 0039](adr/0039-project-token-overrides.md)).

## Milestone 8: the reference application shell (done, deployed with 0.5.2)

uiuxengine.com as a panelled application, with regions that scroll on their own and adapt from a phone to a wide desktop ([ADR 0044](adr/0044-application-shell.md)).

## Milestone 9: application shell primitives (0.6.0, released)

Checkbox, the segmented control, Tabs and Toolbar, Splitter, and Link and LinkButton, in ADRs [0047](adr/0047-checkbox.md) to [0050](adr/0050-link.md), each replacing a stand-in in the site, with a release gate and visual regression ([ADR 0046](adr/0046-visual-regression.md)). Switch, a toggle Button, the mixed state and Tooltip are deferred. Each group's Figma self-test is still owed, where the plugin is maintained.

## One prefix and the open-source boundary (0.7.0, released)

One brand prefix, `uiux-`, shared with UI/UX Icons 0.9 ([ADR 0053](adr/0053-one-brand-prefix.md)), the boundary between the open-source Engine and Pro ([ADR 0051](adr/0051-license-and-commercial-boundaries.md)), and the Figma plugin's move out of this repository, with its planner kept here under MIT ([ADR 0052](adr/0052-figma-planner-package.md)). No new components.

## Milestone 10: the theme and component workbench

Customizing a component visually, with provenance and reset, and exporting `uiuxengine.tokens.json` with component entries ([ADR 0045](adr/0045-component-customization.md)). Its gate is a round trip from the workbench to a project, Figma and the MCP server. It adds no accounts or product surface.

## Milestone 11: shared state, layout composition and functional specs

Built, and released in 0.13.0. A spec can be a small working screen: Stack lays out any components ([ADR 0062](adr/0062-layout-container.md)), Heading and Text say what it is ([ADR 0064](adr/0064-heading-and-text.md)), and state shared between nodes lets a Button open a Dialog and a submit read a field ([ADR 0063](adr/0063-shared-state.md)). It stays inside [ADR 0035](adr/0035-reactive-runtime.md): no code, expressions or templates. Every component and block page has an Agent tab that runs whole screens and gives the instructions for an agent. The same screens were counted in our specs, A2UI and OpenUI Lang ([the result](reviews/landscape-2026-12.md#the-same-screens-in-each-format)), and a model keeps writing the spec's JSON ([ADR 0065](adr/0065-short-notation.md)).

## Defaults and the parts of an application (0.14.0, released)

Smaller defaults and one size scale for every control ([ADR 0066](adr/0066-control-sizes-and-defaults.md)), tabs for open documents ([ADR 0067](adr/0067-document-tabs.md)), and a sidebar's navigation, panels, bars and a tooltip ([ADR 0068](adr/0068-application-parts.md)), and a popover and a search with its results ([ADR 0070](adr/0070-popover-and-search.md)). uiuxengine.com is an application made of them, with its pages in tabs and no CSS that restyles a component ([ADR 0069](adr/0069-site-as-an-application.md)).

## Milestone 12: navigation at scale and advanced application patterns

Tree and virtualization. Then, each when evidence asks: Data Grid, an agent bridge under the action rules of [ADR 0031](adr/0031-action-provenance-and-binding.md), and docking.

## Milestone 13: a data reference application

A second consumer of the Engine: a small, data-dense application on the public entry points only, never weakened to give Pro a reason to exist ([COMMERCIAL.md](COMMERCIAL.md#the-reference-application-and-pro)). Its primitives come through its gap log. It follows Milestone 10 and Milestone 11's layout container, and comes before Milestone 12.

## Next

1. **The screen reader passes** still owed, below. Figma self-tests run where the plugin is maintained, and this repository's releases don't wait for them ([ADR 0051](adr/0051-license-and-commercial-boundaries.md#figma)).
2. **The rest of an application:** Tree, a toggle Button and a table, in one release.
3. **Milestone 10,** once Pro is established.
4. **Milestone 13,** once Milestone 10 is in.
5. **The rest of Milestone 12,** each item when a gap log asks for it.

New components come from the gap log, not to fill out the catalogue ([ADR 0038](adr/0038-reference-application.md)). A behavior hook becomes public when an independently distributed component or block needs it ([ADR 0032](adr/0032-menu.md)).

## Pro

Pro is established first, in a private repository with its own roadmap, and Milestone 10 resumes after it. It becomes available when it is ready ([COMMERCIAL.md](COMMERCIAL.md)). What an open-source user can rely on doesn't wait for it: the Engine, the registry, the site and the free tools work with no account and no service, nothing public depends on Pro, and released versions stay MIT.

## Still owed by released work

Screen reader passes with VoiceOver and NVDA, each with a script and a results table in its ADR: [Select](adr/0026-semantics-forms-focus-keyboard.md#screen-reader-pass) with NVDA, [Menu](adr/0032-menu.md#screen-reader-pass), [Input and Field](adr/0033-input-and-field.md#screen-reader-pass), [Dialog](adr/0034-dialog.md#screen-reader-pass), [the site's state](adr/0044-application-shell.md#screen-reader-pass) and [its areas and tabs](adr/0069-site-as-an-application.md#screen-reader-pass), [Checkbox](adr/0047-checkbox.md#screen-reader-pass), [the segmented control, Tabs and Toolbar](adr/0048-composite-navigation.md#screen-reader-pass), [Splitter](adr/0049-splitter.md#screen-reader-pass), [Link and LinkButton](adr/0050-link.md#screen-reader-pass), [document tabs](adr/0067-document-tabs.md), [navigation, panels and the tooltip](adr/0068-application-parts.md), [the popover and search](adr/0070-popover-and-search.md), and [Disclosure and Code Block](adr/0061-content-components.md), whose script is still to write.
No component has been tested with a mobile screen reader yet.

## Never built in this repository

Authentication, billing, licensing and a private registry. Not now, for the Engine: bidirectional Figma sync and changes to UI/UX Icons.
