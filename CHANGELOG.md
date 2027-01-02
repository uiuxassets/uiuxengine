# Changelog

The published packages share one version ([ADR 0009](docs/adr/0009-version-policy.md)). Before 1.0, a minor version may break things and a patch doesn't. Each release has a registry snapshot at `https://uiuxengine.com/r/v/<version>/` that never changes ([ADR 0020](docs/adr/0020-registry-snapshots.md)).

## 0.14.0

Defaults for a dense application, one size scale for every control ([ADR 0066](docs/adr/0066-control-sizes-and-defaults.md)), the parts an application is made of ([ADR 0068](docs/adr/0068-application-parts.md)), a popover and search ([ADR 0070](docs/adr/0070-popover-and-search.md)), and softer fields ([ADR 0073](docs/adr/0073-field-colors.md)).

Breaking changes:

- **Every control is smaller.** A medium one is 24, 28 or 32 px high in compact, standard and comfortable, and a small one in compact is 20. Paddings, gaps, icons, `layout.gap` and `radius.control` are smaller too. A token override file can set other values.
- **Nothing fades or slides.** `duration.feedback` and `duration.movement` are 0 ms. Point them at `{duration.fast}` and `{duration.normal}` in a token override file to have motion back. Button's spinner still turns.
- **Fields have colors of their own.** Input, Textarea and Search Field use `color.field.bg`, slightly darker than the surface, and `color.field.border`. Select's trigger has a secondary Button's colors. Their borders are under 3:1 by default, and above it for people who ask their system for more contrast. [Field borders](docs/DESIGN-SYSTEM.md#field-borders) says how to have that for everyone. An override of `color.border.strong` no longer reaches them.
- **`color.border.strong` is softer,** 3.2:1 on a surface. In dark, `color.action.secondary.bg` is slightly lighter than the surface, and `color.action.disabled.bg` is the surface's own color.
- **Splitter's line is `color.bg.canvas`,** as the line between two panels is, until it is hovered, pressed or focused.
- **Manifest version 7.** A slot may set props of its items, which a reader of version 6 would ignore.
- **A Figma plan's `scroll` is `"vertical"` or `"horizontal"`,** not `true`, and a text style may have an italic copy.
- **`node` is a reserved name.** A prop, slot, state or dimension can't have it.
- **Link has no minimum height,** and one on its own has body text's font, not the font around it. Use `inline` for a link in a sentence or a heading.

New:

- **`size` on Input, Select, Segmented Control and Textarea,** `sm`, `md` or `lg`. Controls of one size are equally high.
- **Link's `tone`,** `accent` or `muted`, and its `size`, `sm` or `md`.
- **Text's `size` and `weight`,** and the text styles `text.body-strong.sm`, `md` and `lg`, on the theme token `font.weight.strong`.
- **`setBy: "owner"`** on an enum or a boolean prop and **`itemProps`** on a slot, for components whose items follow a prop of theirs.
- **`size.3` and `size.7`, and `palette.neutral.450`, `550` and `850`,** among the primitives.
- **Document Tab and Document Tab List,** for the pages, files or records a person has open: an icon, a name, a close button, an italic name for a preview, a strip that scrolls sideways, and an `action` after the last tab ([ADR 0067](docs/adr/0067-document-tabs.md)). They work in a Tabs root, with Tab Panels.
- **Nav, Nav Group and Nav Item,** a sidebar of real links in groups that close, with an icon and a current item. `iconOnly` makes it a slim column of icons, each with its name in a tooltip.
- **Panel and Bar,** for the areas of an application: a surface whose content scrolls under its bar, and a row with a start, a center and an end.
- **Tooltip,** the name of an icon-only control, on hover and focus. It is the control's accessible name too, so it's written once. It shows at once, `below` the control or `beside` it.
- **Popover,** a button that opens a surface with any content, lined up with the button's start or end.
- **Search Field, Search List and Search Item,** with a `Search` root that connects them: arrow keys move through the results while the focus stays in the field, and a result can be a link. The host decides what matches.
- **Overlays beside their anchor,** with `side: "inline-start"` or `"inline-end"` in a design, which a rule may set.
- **`markNodes` on `SpecRenderer`,** which puts each keyed node's `key` on its root element as `data-uiux-node`, so a host can find what a node rendered ([ADR 0071](docs/adr/0071-node-markers.md)).
- **A guide for whole screens,** with guidelines and two example specs: in `llms.txt`, from the MCP server's new tool `get_screen_guide`, and as `screenGuide` in `@uiuxengine/components` ([ADR 0072](docs/adr/0072-screen-guide.md)).
- **Text's `truncate`,** for one line that is cut when there is less room.
- **`aria-current`** in a contract's `semantics.states`.
- **Italic text, and frames that scroll sideways or in the height they are given,** in a design.

Changed:

- **Tab Panel's minimum width is 160 px,** not 240, as every other component's that fills the width it is given.
- **Panel's and Stack's guidelines** say when a panel has no padding, and how a row of fields lines up. An agent that followed the old one put a list's text against the panel's edge.
- **A Select in a Toolbar is 160 px wide,** or as narrow as the row makes it. It took a whole row before.

Fixed:

- **A control that leaves the page as it renders isn't reported as unnamed.** In development, one with a `<label>` was, when its host removed it before effects ran.

## 0.13.0

A spec can be a whole screen: laid out, with fields, a submit and a dialog ([ADR 0062](docs/adr/0062-layout-container.md), [ADR 0063](docs/adr/0063-shared-state.md), [ADR 0064](docs/adr/0064-heading-and-text.md)).

Breaking changes:

- **An agent's spec can show a Dialog.** It starts closed, opens only when a person activates something, and can always be left. This needs no change in the host, and `SpecRenderer` has no setting that turns it off.
- **Spec 7 and manifest version 6.** Every valid spec stays valid. A reader of manifest 5 would ignore `"any"` slots and rows that wrap.
- **Input's and Textarea's `valueChange` reports text only.** Its `value` is no longer `string | null`, and a form reset reports `""`.
- **A Checkbox in a spec needs `label` or `accessibleLabel`,** not `accessibleLabel` always.

New:

- **Stack,** any components in a column or a row, with three gaps that follow density. A row wraps.
- **Heading and Text.** `HeadingLevelProvider` sets which level a screen's title has.
- **Shared state in specs.** A node's `shared` names state that the nodes below it follow, set from an event and send with an action.
- **`"any"` content slots,** `wraps` on horizontal frames, and `layout.gap` tokens.
- **`modal`, `activation` and `visibleLabel`** in contracts, for a project's own components.
- **Toolbar may be used in specs.**

Changed:

- **Dialog, Disclosure and Tab Panel** hold any component.
- `llms.txt` says how a spec is written, and lists each component's props and slots with what they take.

Fixed:

- **A Dialog mounted open in React's StrictMode** no longer closes itself in Firefox and WebKit.

## 0.12.0

Four new components and a number input, all of them for specs too ([ADR 0061](docs/adr/0061-content-components.md)). The site used its own versions of each until now.

New:

- **Badge,** a short word next to something that says what kind it is.
- **Textarea,** several lines of text, with Input's behavior in forms and in a Field. `font="code"` is for text such as JSON.
- **Disclosure,** a label that shows and hides content, on the native `<details>`.
- **Code Block,** code with its line breaks and a button that copies it. In React, `children` may hold the same code highlighted. An app's icon catalog needs `copy` for the button.
- **Input's `type` takes `number`,** with `min`, `max` and `step`. The value is still text.
- **Pro blocks in the MCP server.** A registry may have a `catalogue.json` that describes what another registry serves. uiuxengine.com lists the Pro blocks there, with their contracts and an example, and the MCP server shows them as `"access": "pro"` ([ADR 0059](docs/adr/0059-pro-items-on-the-site.md)). It sends no credential.
- `@uiuxengine/cli` exports `contractDefinition` and `readRegistryCatalogue`.

Changed:

- **Field, Dialog and Tab Panel accept more components:** Textarea in all three, Code Block and Disclosure in the last two, and Checkbox in Dialog. They are 0.2.0, and Input is 0.3.0.

Fixed:

- **Children that fill a frame** keep filling it when a rule changes the frame's direction. Before, the generated CSS sized them for the direction the frame started with.
- **Example specs** put the slots of a nested component in `slots`, not among its props, and write a component's name in words, "Segmented control".

## 0.11.1

Upgrades never go back to an older version ([ADR 0060](docs/adr/0060-older-and-withdrawn-versions.md)). No component, block or format changes.

- **`uiuxengine upgrade`** changes nothing when the registry offers an older version than the installed one, and says so. Before, it installed the older one. `--allow-older` goes back on purpose. The MCP server no longer reports an older version as an upgrade.
- **A warning for a withdrawn version.** A registry can say that it has withdrawn a version it still serves, with the header `x-uiux-withdrawn`. `add` and `upgrade` show it.
- **The sign-in hint** for `<registry>/<name>/<version>.json` names the registry's address, not the folder of the version.
- `@uiuxengine/cli` exports `isOlder`.
- **Basic Atom is named as the owner** of the copyright and the names, in every `LICENSE` and README. The license is still MIT.

## 0.11.0

Icon slots have two names, light and dark are a color mode instead of a theme, and motion can be customized ([ADR 0058](docs/adr/0058-color-mode-and-theme.md)). This is a clean break, without aliases for the old names. No component changes how it looks.

Breaking changes:

- **`icon` and `iconEnd`.** `icon` is the primary icon, standalone or before the primary content, and `iconEnd` follows it. On Button and LinkButton, `leadingIcon` is `icon` and `trailingIcon` is `iconEnd`. On Input, `leadingIcon` is `icon`, and on Link, `trailingIcon` is `iconEnd`. Parts, `data-uiux-has-*` attributes and Figma properties follow: `icon` and `icon-end`, `hasIcon` and `hasIconEnd`.
- **`iconEnd` needs a label** on Button and LinkButton. An icon-only button uses `icon`. Specs and contracts reject anything else, and React logs an error in development.
- **`data-uiux-color-mode`** replaces `data-uiux-theme`, with the same values, `light` and `dark`. `data-uiux-theme` is reserved for themes and does nothing.
- **Token collections.** `theme` is split into `color-mode`, with `light` and `dark`, and `theme`, with one mode, `default`. Variable names don't change. In `@uiuxengine/tokens`, `ThemeMode` is `ColorMode`, `colorMode` is new, and the DTCG files are `color-mode.light.json`, `color-mode.dark.json` and `theme.json`.
- **Token override version 3.** In `uiuxengine.tokens.json`, `tokenOverridesVersion` is 3, colors move from `theme` to `color-mode`, and the rest of `theme` moves to `theme.default`. The schema is at `https://uiuxengine.com/schema/tokens-v3/token-overrides.json`, and `/schema/tokens-v2/` is gone. Edits saved in the site's token editor are cleared once.
- **Input's `autocomplete` is `autoComplete`,** as in React.
- **CSS file names follow component ids.** `@uiuxengine/components/tabList.css` is `tab-list.css`, and the same goes for `link-button`, `menu-item`, `segmented-control` and `tab-panel`.
- **A contract's `name` must be its id's name in camelCase,** and `colorMode` can't name a prop, slot or state.
- **Spec 6 and manifest version 5.** Specs with the old names are invalid, and a reader of version 4 would ignore the new `requires` constraint. Button, LinkButton, Link and Input are 0.2.0.
- **Figma libraries are created again.** Properties and collections have new names, so sync into a new file.

New:

- **`requires` constraints.** `requires("iconEnd", "label")` in a contract says that one prop needs another. It reaches validation, JSON Schema and the Figma planner.
- **`duration.feedback` and `duration.movement`** are theme tokens for hover and for sliding indicators. A project can override them, and define duration primitives in milliseconds. Reduced motion still stops every transition.

Changed:

- **The CLI** no longer reads an item's format from `meta.itemFormat`.

## 0.10.0

A key in the Engine's files now says what its value is: `engineVersion` is one recorded version, and `engineRange` the versions something works with ([ADR 0057](docs/adr/0057-uiux-namespace.md)). The formats that change have no reader for the old one. The manifest, the agent index and the Figma bundle stay as they are.

Breaking changes:

- **Registry item format 3.** `engine` is `engineRange`, in items and index entries. The CLI and the schemas in `/schema/v3/` refuse fields they don't know, and an `id` is `namespace.name` with no hyphen in the namespace, as manifests already require. The hash covers the same fields, so no block changes version. Registries other than uiuxengine.com publish their items again.
- **Lockfile version 2.** In `uiuxengine.lock.json`, `lockVersion` is 2 and an item's `engine` is `engineVersion`. The CLI refuses fields it doesn't know. Delete the lockfile and add your blocks again: a file that hasn't been edited is left as it is.
- **Token override version 2.** In `uiuxengine.tokens.json`, `format: 1` is `tokenOverridesVersion: 2`, and `engine` is `engineVersion`. The schema is at `https://uiuxengine.com/schema/tokens-v2/token-overrides.json`, and `/schema/tokens-v1/` is gone. `TOKEN_OVERRIDES_FORMAT` in `@uiuxengine/tokens` is `TOKEN_OVERRIDES_VERSION`. Edits saved in the site's token editor are cleared once.
- **`AgentDefinition.events`** in `@uiuxengine/cli` is always set, as it has been in every index since 0.3.0.

## 0.9.0

`uiux` is the brand's one namespace ([ADR 0057](docs/adr/0057-uiux-namespace.md)). Component ids, classes, variables and attributes now start with the same word. This is a clean break, without aliases for the old names. No component changes how it looks or behaves, and no class or data attribute changes.

Breaking changes:

- **Official component ids start with `uiux.`.** `engine.button` is `uiux.button`, in specs, manifests, lockfiles, the registry and the MCP server. Short names in specs, such as `"component": "button"`, stay.
- **Spec 5.** `SPEC_VERSION` is 5, and the spec schema's id is `urn:uiuxengine:spec@5`.
- **Empty State 0.2.0** is `uiux.empty-state`. An installed `engine.empty-state` can't be upgraded to it: delete the block and its lockfile entry, and add it again.
- **`UIUX_NAMESPACE`** in `@uiuxengine/tokens` replaces `CSS_PREFIX` there and `ENGINE_NAMESPACE` in `@uiuxengine/core`.
- **The names from before 0.5.0 and 0.7.0 are gone:** the variables `--uiux-control-font-size-*`, `--uiux-control-line-height-*` and `--uiux-icon-style`, and the token paths `control.font-size.*`, `control.line-height.*` and `icon.style` in override files. Use `font.size.*`, `font.line-height.*` and `icon.variant`.
- **Figma libraries are created again.** Component sets and seven variables have new identities, so sync into a new file.

Changed:

- **`createManifest` accepts any name in the `uiux` namespace,** so official products can share it. `icon` and `chart` still belong to UI/UX Icons and UI/UX Charts.
- **The token override schema** is at `https://uiuxengine.com/schema/tokens-v1/token-overrides.json`. The format is still 1, and `engine-tokens.json` stays where it is.
- **The registry index's `name`** is `uiuxengine`.

## 0.8.0

The CLI signs in to registries that check who may install from them ([ADR 0055](docs/adr/0055-registry-credentials.md)). The Engine's own registry stays public and needs no account. No component, token or design changes.

New:

- **`uiuxengine login [registry]` and `uiuxengine logout [registry]`.** `login` shows a page and a code to approve in the browser, and `add` and `upgrade` can then install from that registry. `logout` revokes the token and deletes it. Any registry can offer this by publishing an `auth.json`. Without a URL, both use `https://uiuxengine.com/api/r`, which has no items yet.
- **The token stays out of the project,** in a file in your user configuration folder that only you can read. It is sent only to URLs below the registry it belongs to.
- **`UIUXENGINE_TOKEN`** signs in to `https://uiuxengine.com/api/r` in CI.

Breaking changes:

- **`add` and `upgrade` refuse an item URL with a credential in it,** such as a password or a `token` parameter, since `uiuxengine.lock.json` records the URL. Use `login` instead.
- **An item can't be named `registry`, `agents` or `auth`,** which are a registry's own files.

Upgrading from 0.7.2: update every `@uiuxengine/*` package to 0.8.0.

## 0.7.2

uiuxengine.com and its registry snapshots are served by Cloudflare, with a content security policy, HSTS and caching headers ([ADR 0054](docs/adr/0054-site-on-cloudflare.md)). Their URLs don't change. The packages are those of 0.7.1 apart from their version, so upgrading is optional.

## 0.7.1

`@uiuxengine/figma`, the Figma planner, is published, so a Figma plugin outside this repository builds from npm alone ([ADR 0052](docs/adr/0052-figma-planner-package.md)). Nothing else changes.

New:

- `@uiuxengine/figma` on npm, at the same version as the other packages. It is unstable: its API can change in any release, so depend on the exact version.
- `@uiuxengine/figma/testing`: besides `appliedSnapshot`, the Engine's test fixtures as data, for a plugin's tests and self-test. `fixtureRevisions` are three revisions of the fixture set that rename a token, a part, a prop, an enum value and a slot. `fixtureTokenFile` is a project's token override file, with `fixtureOverriddenPaths`, `FIXTURE_NAMESPACE` and `SCRATCH_COLLECTION`.

Upgrading from 0.7.0: update every `@uiuxengine/*` package to 0.7.1.

## 0.7.0

One brand prefix for everything UI/UX puts in a page ([ADR 0053](docs/adr/0053-one-brand-prefix.md)), the boundary between the open-source Engine and Pro ([ADR 0051](docs/adr/0051-license-and-commercial-boundaries.md)), and the Figma plugin's move out of this repository, with its planner kept here under MIT ([ADR 0052](docs/adr/0052-figma-planner-package.md)). Every class, variable and data attribute changes name, and so do the project files and commands. No component changes how it looks or behaves.

Breaking changes:

- **Classes start with `uiux-`, and a project's with its namespace.** `ue-button` is `uiux-button`, keyframes are named like classes, such as `uiux-button-spin`, and a project's `acme.data-grid` is `acme-data-grid` instead of `ue-acme_data-grid`. An element carries one component identity.
- **Data attributes start with `data-uiux-`.** `data-variant="primary"` is `data-uiux-variant="primary"`, `data-part` is `data-uiux-part`, and the modes are `data-uiux-theme` and `data-uiux-density`. A shared attribute is read only with an identity class, on the element or from its root; only the modes are read from ancestors.
- **Variables:** `--uiux-*` for system tokens, such as `--uiux-color-fg-default`, `--{path}` for a project's own tokens, such as `--acme-brand-600`, and `--_uiux-*` for private properties.
- **Namespaces are one word,** `[a-z][a-z0-9]*`, and can't be `engine`, `uiux` or a system token root. A token whose root is neither a system root nor its set's namespace is an error. `createManifest` rejects an `engine` component named `icon` or `chart`, or starting with `icon-` or `chart-`: those words belong to UI/UX Icons and UI/UX Charts.
- **The icon axis is `variant`,** as in UI/UX Icons. An icon reference is `{ "type": "icon", "id": "gear", "variant": "duotone", "weight": "bold" }`, and a reference with `style` is invalid. The token `icon.style` is renamed `icon.variant` with a rename record, so overrides of the old path keep working with a warning. In Figma the properties are `variant=…, weight=…`.
- **Manifest 4 and spec 4.** The manifest's icon defaults say `variant`, so `MANIFEST_VERSION` is 4. `SPEC_VERSION` is 4, and the spec schema's id is `urn:uiuxengine:spec@4`.
- **Project files and commands are named after the product.** `engine.config.ts`, `engine.lock.json`, `engine.manifest.json`, `engine.css`, `engine.figma.json` and `engine.tokens.json` are `uiuxengine.*`, generated files go to `src/uiuxengine`, and the commands are `uiuxengine` and `uiuxengine-mcp`. `@uiuxengine/components` exports `./uiuxengine.manifest.json`.
- **The Figma plugin is no longer in this repository.** It comes with Pro, which is planned, with the official libraries. `uiuxengine figma` still writes the bundle and serves it with `--serve`, which now answers only `GET`. `IconKeys` and `--icon-keys` are gone: the plugin keeps the UI/UX Icons library's keys itself, and saves the keys of the icons it places in the synced file. A Figma file synced by an earlier plugin is recreated, not migrated.
- **UI/UX Icons 0.9.** The packages depend on `@uiuxicons/*` 0.9. Icons read their duotone accent from `--uiux-color-icon-accent`, which Engine themes set, so `@uiuxengine/react/styles.css` no longer maps `--uiux-accent`.

New:

- `@uiuxengine/tokens`: `dataAttribute`, which names a `data-uiux-*` attribute, `namespaceProblem`, which says why a namespace isn't valid, and `SYSTEM_TOKEN_ROOTS`. `CSS_PREFIX` is `uiux`.
- `@uiuxengine/figma`, the planner: it turns a manifest into the desired Figma state, compares it with a file's state and summarizes the difference. It is built and tested here under MIT, with the conformance, identity, overrides, bundle and access checks, and published from a later release.
- uiuxengine.com: the Licensing page and `/pro/` say what stays open source and what Pro will include.

What stays the same:

- Registry item format 2 and its id pattern, so items and lockfiles from 0.6.0 are read as before.
- Released snapshots and schemas, which keep the names they were released with.
- Ids, spec aliases such as `button` for `engine.button`, the `engine` namespace and canonical identities.

Mixed versions: the 0.8 icon font's glyph classes were `uiux-{glyph}`, so its `uiux-menu` and `uiux-link` match Engine components. A page with Engine CSS uses UI/UX Icons 0.9 or later.

Upgrading from 0.6.0:

1. Update every `@uiuxengine/*` package to 0.7.0, and `@uiuxicons/*` to 0.9.
2. Rename `engine.config.ts`, `engine.lock.json` and `engine.tokens.json` to `uiuxengine.config.ts`, `uiuxengine.lock.json` and `uiuxengine.tokens.json`, and run `npx @uiuxengine/cli generate`. Without an `output` in the config, generated files are written to `src/uiuxengine`, and `src/engine` can be deleted.
3. Replace the `engine` and `engine-mcp` commands with `uiuxengine` and `uiuxengine-mcp`, in scripts and in an agent's MCP configuration.
4. Update your own CSS and markup: `ue-` classes, `--ue-` variables and unprefixed `data-` attributes take the names above, and `data-theme` and `data-density` are `data-uiux-theme` and `data-uiux-density`.
5. Give a namespace with more than one word a one-word name, and rename `style` to `variant` in icon references.

## 0.6.0

Milestone 9's application shell primitives, in four groups: Checkbox ([ADR 0047](docs/adr/0047-checkbox.md)); composite navigation, with a segmented control, Tabs and Toolbar ([ADR 0048](docs/adr/0048-composite-navigation.md)); resizable panels, with a generic number state and Splitter ([ADR 0049](docs/adr/0049-splitter.md)); and links, with Link, LinkButton and destinations in specs ([ADR 0050](docs/adr/0050-link.md)). A project generates the same files as with 0.5.2, apart from the new components' CSS and manifest entries, Field's version and the new `radius.control-inner` token in `tokens.css`.

New, with Checkbox:

- **Checkbox,** `engine.checkbox`: one choice, on or off, with a `label`, an `accessibleLabel`, `name`, `value`, `required`, `disabled` and `invalid`, and a controllable `checked` state with a `checkedChange` event. It's a native `<input type="checkbox">` inside a `<label>`, so a press on the box or the label toggles it, Space does from the keyboard, a checked box submits its value and an unchecked one nothing, `required` blocks a submit, and a disabled fieldset disables it. A form reset asks a controlled host, which can refuse, as for Input. In React, `checked`, `defaultChecked` and `onCheckedChange`.
- Field takes a Checkbox, and is 0.1.1. The Field's label names the Checkbox, and the Checkbox's own label describes it, before the Field's description and error. A press on the Field's label doesn't toggle it.
- Figma: a `checkbox` component set of 12 variants, with focus as a boolean property and the label shown by `showLabel`. The check is the `check` icon from UI/UX Icons.
- `@uiuxengine/core`: `nativeType` gives a native input part its type. A typed input takes its role from the type, and its native states, such as a checkbox's checked state, aren't stated with ARIA. `NativeInputType` types it.
- `@uiuxengine/core`: a semantic part can `cover` a design frame. It isn't drawn: the renderer puts it last inside that frame, covering it and drawing nothing, and its focus styles the frame. Figma has no layer for it.
- `@uiuxengine/core`: `slotAriaAttributes` names an item whose root is a `<label>` with `aria-labelledby`, never `for`, so its input has one label element.
- `@uiuxengine/react`: a part binding takes `after`, which a frame renders after its children.
- uiuxengine.com: the workbench's boolean props, states and visual states are Engine Checkboxes.

New, with composite navigation:

- **Segmented control,** `engine.segmented-control` with `engine.segment` items: one choice among a few, as native radios in a `radiogroup`. It takes `accessibleLabel`, `name`, `required` and `disabled`, and a controllable `value` state with a `valueChange` event, the value of one of its segments or empty. The browser moves and checks with the arrow keys and keeps one tab stop, each engine as in its other radio groups. The checked segment submits `name=value`, `required` blocks a submit with none checked, and a disabled fieldset disables it. A form reset asks a controlled host, which can refuse. Without a `name` its radios share a generated one, which isn't submitted. In React, `value`, `defaultValue` and `onValueChange`. It's in specs. Unchecked segments are dimmed text that brightens on hover, and the checked one is drawn as a secondary Button, which slides to the segment chosen next. A segment's corners follow the track's, and segments are as far apart as they are from its stroke.
- **Tabs,** compound: `Tabs` holds the selected value and renders nothing, `engine.tab-list` holds `engine.tab` buttons, and each `engine.tab-panel` names the value of its tab. The arrow keys, reversed in right-to-left text, Home and End move and select at once, and the selected tab holds the one tab stop. A selected tab that's removed or disabled hands over to the next one. Panels stay mounted and `hidden`, so they keep their state, and each is named by its tab and controlled by it. A TabPanel without a TabList in its Tabs root is shown as plain content. In React, `Tabs` takes `value`, `defaultValue` and `onValueChange`, and a TabPanel whose content starts with a focusable element can take `tabIndex={-1}`. Not in specs until a spec can have several roots. A tab's label is centred in it, with the underline on its bottom edge, and the selected tab's underline slides to the tab selected next.
- **Sliding selections.** A segmented control's checked look and a tab list's underline are drawn on one layer that slides between items, from the item's own design. The first placement and resizes don't animate. Under reduced motion the layer moves at once, and in forced colors each item draws itself.
- **Toolbar,** `engine.toolbar`: Buttons, Selects, Menus and Fields around a Select behind one tab stop, the item focused last, with ArrowLeft, ArrowRight, Home and End between them. When the focused item is removed, focus moves to the item at its place. Not in specs.
- Figma: component sets for the segment, the segmented control, the tab, the tab list, the tab panel and the toolbar. A segment and a tab have 6 variants each, with focus as a boolean property. Segments bind `radius/control-inner`. The segmented control's and the tab list's sliding isn't modelled, and the sync report says so.
- `@uiuxengine/core/behavior`: `FocusPolicy`, `SelectionPolicy`, `ActivationPolicy` and `CompositePolicy`, with `TABS_POLICY`, `TOOLBAR_POLICY` and `tabStop`; `tabsKeyAction` and `toolbarKeyAction`, with `TabsKeyAction` and `ToolbarKeyAction`; `arrowMove`, `Orientation` and `Direction`. `NavigationPolicy` takes an optional `orientation`, `vertical` when left out, so existing policies behave as before.
- `@uiuxengine/core`: `semantics.host` relates an element to one its host owns, by an id the host passes, as `controls` or `labelledBy`, typed `HostRelation`. `semantics.orientation` names the enum prop that is `aria-orientation`. `nativeType` takes `radio`, and a covering part may cover the root. The `tab`, `tablist`, `tabpanel`, `toolbar`, `radiogroup` and `radio` roles.
- `@uiuxengine/core`: a slot's `indicator`, typed `Indicator`, slides the look an item's part has while a state is on between items. `indicatorSelectors`, typed `IndicatorSelectors`, gives a renderer the selectors to measure, and `INDICATOR_PROPERTIES` the properties to set. `emitCSS` takes the definitions of the components a design contains, typed `ComponentDefinitions`, and `validateDesign` takes a `design` lookup to check an indicator against its items.
- `@uiuxengine/tokens`: `radius.control-inner`, the radius of a control inside a track, and `CONTROL_TRACK_INSET`, the track's 2 px padding. `checkTokenOverrides` warns when an override changes `radius.control` and the two no longer follow each other.
- `@uiuxengine/react`: an open Select or Menu stops the propagation of every key it receives, so a toolbar or a tab list around it doesn't act on them. A handler above one saw only the keys it ignored, as before.
- uiuxengine.com: the theme and density settings are segmented controls, the bottom panel switches between React, Spec and Events with Tabs, and the stage bars are Toolbars. On the narrow tier, Tabs switch between the inspector and the output; without JavaScript they stay stacked. The stored layout is version 2, with the chosen tabs; a version 1 layout keeps its panels and gets the default tabs.
- uiuxengine.com: main and the page outline have the shell's surface color, and every region keeps its content one gutter from its edges, 12, 16 or 20 px by density, with a smaller gap between the items of a group.
- uiuxengine.com: code snippets copy with an icon button. On the home page, each preview's description comes before it, and each feature card ends in a full-width button.
- uiuxengine.com: Engine Pro is now called Pro, and the trademark notice no longer lists it.

New, with resizable panels:

- **Splitter,** `engine.splitter`: a focusable `separator` between two panes, whose value is the size of the primary one, `start` or `end` in reading order. It takes `orientation`, `primary`, `min`, `max`, `step`, `accessibleLabel` and `valueText`, and a controllable `value` state with a `valueChange` event. The arrow keys of its axis move it by a step, toward or away from the primary pane and following the visual side in right-to-left text, and Home and End go to its bounds. A drag with the mouse, a pen or a finger follows the pointer in CSS pixels, snapped to the step, without scrolling the page or selecting text, and Escape during a drag puts it back. A value outside the bounds is shown clamped and never rewritten. In React, `value`, `defaultValue` and `onValueChange`, and `aria-controls` names the primary pane. It's only the separator: the host lays out the panes, and gives a way to resize them without dragging. Not in specs.
- Figma: a `splitter` component set of 6 variants, two orientations by three pointer states, with focus as a boolean property. The value isn't modelled, and the sync report says so.
- `@uiuxengine/core`: `state.number`, a finite number whose empty value is `0`, typed `NumberStateDef`, and `{ "type": "number" }` in JSON Schema. `semantics.range` gives a `separator`, `slider`, `spinbutton` or `scrollbar` its `aria-valuenow`, clamped, `aria-valuemin`, `aria-valuemax` and `aria-valuetext`, typed `RangeSemantics`.
- `@uiuxengine/core/behavior`: `clampValue`, `snapValue`, `stepValue` and `Bounds`; `splitterDelta` and `PrimaryPane`; `splitterKeyAction` and `SplitterKeyAction`.
- `@uiuxengine/core`: a rule that sizes a filling part another way, fixed or hugging, undoes the fill in the generated CSS, so the parent's `align` places the part as in Figma. No shipped component's CSS changes.
- uiuxengine.com: the sidebar, the inspector and the bottom panel have Splitters where they dock, whose lines lie on the panels' borders and move in 8 px steps, and a Sizes menu in the top bar resizes them by 48 pixels with single clicks, or resets them. Each size is kept within what leaves the preview its room, and a stored size that doesn't fit comes back when the window widens. The stored layout is version 3, with the sizes; versions 1 and 2 keep what they have and get the default sizes.

New, with links:

- **Link,** `engine.link`: a native `<a href>` text link with `label`, `inline` and a `trailingIcon` slot, in `color.fg.link`. An `inline` link sits in a sentence: it's always underlined and shows no icon. A link on its own, such as "View all", is underlined on hover and while pressed, and is at least `control.height.sm` high, the WCAG 2.2 target size. In the browser its label takes the font of the text around it. It's in specs.
- **LinkButton,** `engine.link-button`: a native `<a href>` with a Button's exact look: Button's `variant`, `primary`, `secondary`, `ghost` or `danger`, `size`, `label`, `accessibleLabel`, and `leadingIcon` and `trailingIcon` slots. Its design is built from Button's design data, so it follows a change to Button's design. It has no events and no disabled or loading state: the browser follows it. A project customizes it on its own, by its own id. It's in specs.
- Figma: a `link` component set of 6 variants, three pointer states by `inline`, with focus as a boolean property. Its label uses `text/body/md`, and an underlined copy of it, `text/body/md underlined`, where it's underlined. A `link-button` set of 180 variants, four variants by three sizes by Button's five content combinations by three pointer states, with focus as a boolean property. `href` isn't modelled, and the sync report says so.
- `@uiuxengine/core`: `prop.destination()`, a string with no default, typed `DestinationPropDef`, which a payload can't carry. In a spec its value names a destination: `validateSpec` reports an unknown one, or one an agent's spec may not use, as `unknown_destination`. `specRegistry` takes `destinations`, and `specSchema` restricts destination props to their names. A text style takes `decoration`, `underline` or `none`.
- `@uiuxengine/react/runtime`: `createDestinationRegistry`, the host's destinations by name, each with an `href`, a description and `allowAgent`; a script URL is refused. `SpecRenderer` takes `destinations`, and resolves each name again at render: a link whose destination is gone renders without an `href`, and development reports it. `describeRuntime` lists the author's destinations without their URLs.
- `@uiuxengine/mcp`: `validate_spec` takes the host's `destinations`, as it takes its actions.
- uiuxengine.com: the home page's calls to action are LinkButtons. A definition page's spec can link to `home`, and the workbench's stage logs a link instead of following it.

## 0.5.2

The first published release of everything under 0.5.0. Versions 0.5.0 and 0.5.1 were tagged, but their releases stopped before publishing, when tests failed on the release runner, so neither is on npm. The packages are those of 0.5.0 apart from their version. The 0.5.0 and 0.5.1 registry snapshots stay at `https://uiuxengine.com/r/v/<version>/`, and their items work with 0.5.2.

- uiuxengine.com is an application shell: a top bar with panel toggles, a rail of sections, a sidebar for the current one and a status bar, with the inspector and the React, Spec and Events panel docked beside each preview ([ADR 0044](docs/adr/0044-application-shell.md)). In a window under 48em tall, such as 1280 by 720, the panel follows the preview instead of docking.

## 0.5.1

Tagged, but not published. Its changes are in 0.5.2.

## 0.5.0

uiuxengine.com becomes the Engine's reference application ([ADR 0038](docs/adr/0038-reference-application.md)), and a project can change its theme and density in a file the Engine reads, from the CSS to Figma ([ADR 0039](docs/adr/0039-project-token-overrides.md)).

A project without a token override file generates the same files as with 0.4.0, apart from the new link and icon inset tokens, Button's icon-side padding, the type ramp and text styles, the widths of Input, Select and Field, and the contracts' new descriptions. The manifest is version 3, so update the Figma plugin before syncing a 0.5.0 manifest: a 0.4 plugin rejects it ([ADR 0041](docs/adr/0041-icon-side-padding.md)).

New:

- **Token override files.** `tokens` in `engine.config.ts` names a JSON file that points `theme` and `density` tokens, per mode, at the Engine's primitives or at the project's own colors and dimensions. `engine generate` checks it against the installed Engine and fails on any issue: an unknown or removed path, a literal value, a reference of the wrong type, a primitive outside the project's namespace or a control height below 24 px. It follows tokens the Engine renamed with a warning, warns when text or an indicator falls below AA contrast, and applies the file to the project's CSS and manifest. The MCP server sees the project's values. Its JSON Schema is published at `https://uiuxengine.com/schema/tokens-v1/engine-tokens.json`.
- `@uiuxengine/tokens`: `checkTokenOverrides`, `applyTokenOverrides`, `emitTokenOverridesCSS` and `tokenOverrideProperties`, with `TokenOverrides`, `TokenOverridesCheck`, `TokenIssue`, `CheckTokenOverridesOptions`, `projectCollectionId`, `MIN_CONTROL_HEIGHT`, `TOKEN_OVERRIDES_FORMAT`, `TOKEN_OVERRIDES_SCHEMA_URL` and `tokenOverridesSchema`. The contrast pairs the Engine tests are public as `contrastPairs`, with `contrastRatio`, `contrastProblems`, `ContrastPair` and `ContrastProblem`.
- `@uiuxengine/tokens`: `color.fg.link` and `color.fg.link-hover`, for text links, at 4.5:1 on the canvas and on surfaces in both themes.
- **Icons sit as far from a Button's edge with a label as without one.** A side with a leading icon, a trailing icon or the spinner is padded by the new `control.padding-icon.*` tokens, `(control.height - icon.size) / 2`, the distance an icon-only Button centers its icon at, and a side with the label keeps `control.padding-x.*`. At standard `md` that's 8 px instead of 12 ([ADR 0041](docs/adr/0041-icon-side-padding.md)).
- `@uiuxengine/tokens`: `control.padding-icon.sm`, `.md` and `.lg` in every density, and the `size.5` primitive. `checkTokenOverrides` warns when overrides change `control.height` or `icon.size` without the inset.
- **One type ramp, shifted by density.** `font.size.*` and `font.line-height.*` name seven steps, `xs` to `3xl`, of one ramp from 11/16 to 28/36, and each density starts a step further up it: `md` is 13/18 in compact, 14/20 in standard and 16/24 in comfortable ([ADR 0042](docs/adr/0042-type-ramp.md)). `control.font-size.*` and `control.line-height.*` are renamed `font.size.*` and `font.line-height.*`, with rename records, so their CSS variables keep working as deprecated aliases and Figma renames the variables in place. Standard is unchanged; large control text is 14/20 in compact and 18/24 in comfortable, a step above medium.
- `@uiuxengine/tokens`: text styles by role, `text.caption`, `text.body.{sm,md,lg}`, `text.control.{sm,md,lg}`, `text.heading.{sm,md,lg,xl}` and `text.code`, with `font.weight.heading`, `font.family.code` and the `size.11` primitive. Dialog's title and the Empty State's are headings, semibold and a step larger. The Empty State is 0.1.1.
- **Input, Select and Field take their container's width.** They have no max width and keep a 160 px min width, so a form, a dialog or a toolbar decides how wide they are ([ADR 0043](docs/adr/0043-control-widths.md)). A control in a container without a width, such as a wrapping flex row, now takes the whole row. In Figma their standalone components are 160 px wide.
- Dialog's content placeholder is a Field with an Input that fills the body.
- Figma: an optional slot with placeholder items is shown by default, as in previews, so a placed Dialog shows its actions and an Empty State its action. The sync edits the `show…` properties' defaults in place, so placed instances that never set them show the slot after it.
- `@uiuxengine/core`: a design rule can match present props with `when.present`, which the CSS selects with `[data-has-<prop>]`, and `padding` takes `start` and `end` for one side, as `padding-inline-start` and `padding-inline-end`. A rule that sets `x` resets both sides.
- `@uiuxengine/core`: a manifest token records the Engine's values in the modes a project overrides, in `defaults`. `MANIFEST_VERSION` is 3, for rules on present props and padding per side.
- `@uiuxengine/components`: `buildManifest` takes a project's checked `tokens`.
- `@uiuxengine/cli`: `generate` returns `warnings`, and the `engine` command prints them.
- Figma: a project's overrides update the Engine's variables in place, and its primitives become a collection hidden from publishing, as the Engine's primitives are. Removing an override syncs the Engine's value back, and a removed primitive is reported obsolete. The self-test syncs, overrides and reverts tokens in a real file.
- Figma: a nested instance that keeps its child's size, such as the Empty State's Button, is bound to the same size variable as the child, so it follows every density mode and every change to the token. Earlier syncs gave it a fixed number, the size in the file's default mode, and the preview lists those instances as updates.
- Figma: the preview no longer warns about a component whose root fills its container when every slot that takes it, and every part that is one, makes it fill, as Select does with Option and Menu with MenuItem. Its component hugs its content, and its instances fill.
- Figma: the preview no longer warns about a set with more than 64 variants. It warned about Button on every sync, whose variants [ADR 0029](docs/adr/0029-figma-variant-budget.md) accepts.
- **Figma: icon-only Buttons are square, as in code.** A prop that a layout rule needs absent is a `has…` VARIANT property, so Button has a `hasLabel` property instead of `showLabel`, and in its `hasLabel=false` variants the width is bound to `control.height`, the padding is 0 and the leading icon shows, since a Button needs a label or an icon ([ADR 0040](docs/adr/0040-absence-in-figma.md)). Dialog's close button is one. Button has 144 variants instead of 72. The first sync renames the 72 existing variants in place, so instances stay linked, adds 72 and removes `showLabel`. An instance that hid its label with `showLabel` shows it again until it's switched to `hasLabel=false`.
- **Figma: a side with an icon is inset as in code.** Button's icons are `hasLeadingIcon` and `hasTrailingIcon` VARIANT properties instead of `showLeadingIcon` and `showTrailingIcon`, and each side's padding is bound to `control.padding-icon` or `control.padding-x` ([ADR 0041](docs/adr/0041-icon-side-padding.md)). Button has 360 variants: the label alone, with a leading icon, a trailing icon or both, and icon-only with its leading icon. The first sync renames the existing variants in place, so instances stay linked, and creates the ones with icons. An instance that showed an icon with a `show…` property hides it until it's switched to `hasLeadingIcon=true` or `hasTrailingIcon=true`.
- Figma: a component set that grows no longer covers the ones below it. An Engine set that overlaps another component or set moves down below it, from the top of the page, and the preview lists it as an update of its position. Sets that overlap nothing stay where they are. A set whose variants a design or token change makes larger is laid out again, so they no longer overlap each other or spill out of it.
- Figma: a variant or layer gets its Engine id as soon as it's created, so a sync that fails partway no longer leaves variants the next sync can't find. A variant's name, the variant properties Figma derives from the names, and the horizontal padding stored by earlier syncs are no longer reported as edits made in Figma.
- Figma: an overlay is placed against its anchor on every sync, so Select's list follows a trigger that a design or token change makes wider or narrower. It was placed only when the overlay itself changed, and the sync reported it as not read back as applied.
- Figma: strokes take no space in auto layout, as the inset box-shadow they are in CSS, so the 2 px stroke of an invalid Select or Input no longer moves its content 1 px. The preview lists frames that include their strokes in layout as updates.
- Figma: a slot's placeholder items are named after their component, such as `Option` in Select's list, as Figma names an item added to the slot or duplicated in it. They were numbered after the slot, such as `options-1`, so the first sync renames them.
- Every event payload field of the Engine's components has a description, which the agent index, `llms.txt` and `describeRuntime` show. Select's contract is 0.4.1, and Menu's, Input's and Dialog's are 0.1.1.
- `pnpm block:check` proves a token override file in a project outside the workspace: generation is deterministic, the manifest resolves what the site's editor shows, the CSS covers every mode, a Figma plan changes only what the file overrides, and the editor exports the file it imports unchanged.

The site:

- Component, block and token pages are a three-column workspace. Every component and block page has a workbench generated from its definitions: a preview with its own theme and density, controls for props, slots and state, forced visual states, an event log, the JSX and the spec for what's shown, and the tokens each part uses with where their values come from.
- The token page at `https://uiuxengine.com/tokens/` lists every token in every mode with what it reaches, and has an editor that points theme and density tokens at primitives, creates and renames project colors and dimensions, previews them on its stage and the workbenches, or on the whole site while the docs keep AA contrast, and imports and exports the override file. `?reset-tokens` on any page clears what it saved.
- The [gap log](docs/GAPS.md) records what the site and other consumers work around, and decides what the Engine builds next.

## 0.4.0

Menu, decided in [ADR 0032](docs/adr/0032-menu.md), Input and Field, decided in [ADR 0033](docs/adr/0033-input-and-field.md), and Dialog, decided in [ADR 0034](docs/adr/0034-dialog.md), native Figma slots ([ADR 0037](docs/adr/0037-native-figma-slots.md)), and the fixes from the [audit before 0.4.0](docs/reviews/pre-0.4.0.md).

Accessibility: Menu, Input, Field and Dialog pass the automated accessibility checks in Chromium, Firefox and WebKit, but haven't been tested with a screen reader. Select has passed with VoiceOver and Safari, not with NVDA. No component has been tested with a mobile screen reader. Test these components with the screen readers your users rely on before you depend on them.

Breaking changes:

- **An agent's spec binds only actions agents may call** ([ADR 0031](docs/adr/0031-action-provenance-and-binding.md)). `SpecRenderer` treats a spec as written by an agent unless it gets `author="host"`, and an agent's spec that binds an action without `allowAgent: true` is rejected, with the same `unknown_action` issue as a missing action. A host whose own code writes specs passes `author="host"`; a host that lets agents bind an action marks it `allowAgent: true`. Dispatch refuses `author: "agent"` for other actions too, and handlers receive `author`. `describeRuntime` lists only the actions its `author` may bind, `"agent"` by default.
- **Spec version 3.** An event field that may be left out no longer fits an action field that is required ([ADR 0030](docs/adr/0030-runtime-state-lifecycle.md)), and an agent's spec can be rejected for the actions it binds, so `SPEC_VERSION` is 3 and the spec schema's id is `urn:uiuxengine:spec@3`. The schema lists a component's alias as well as its id.
- **`SpecRegistry` is built with `specRegistry`.** `hasAction` and `actionPayload` are replaced by `action(name)`, which returns `{ allowAgent, payload }`, and `author`. `specRegistry({ components, icons, actions, author })` builds one from lists or lookups and rejects a component registered twice.
- **`ActionRegistry.get` replaces `has` and `payload`**, and returns the action's `allowAgent` and `payload`.
- **Core's entry point is smaller.** Collections, selection, navigation, typeahead and the keyboard contracts move to `@uiuxengine/core/behavior`. `firstEnabled` and `lastEnabled` are gone: `moveActive`'s `first` and `last` moves follow the navigation policy. Helpers nothing outside core used are no longer exported: `ARIA_STATES`, `ariaStateProblem`, `effectiveStates`, `emptyStateValue`, `findNode`, `forcedStateAttributes`, `iconRefSchema`, `identityIssues`, `isIconRef`, `NAMESPACE_PATTERN`, `orderByDependency`, `payloadFitProblem`, `presenceProps`, `propSchema`, `resolveRename`, `restValue`, `ruleMatches`, `stateAttributes`, `stateLabel`, `stateValueSchema` and `suppressorsOf`.
- **`validateDesign` needs the `component` lookup.** Without it, owned instances and slot items went unchecked.
- **Button's `onPress` takes no arguments**, as its contract's `press` event has no payload. `onClick` still receives the browser's event.
- **CLI paths stay in the project.** `blocks` and `output` in `engine.config.ts`, and `engine figma --icon-keys`, are rejected when they point outside the project. `engine upgrade` checks an item's `requires`, as `engine add` does.
- **The MCP server's `validate_spec` takes actions as objects**, `{ name, allowAgent, payload }`, and an `author`. Without `actions`, it rejects every binding, where it used to accept any name. `list_definitions` leaves out components that specs can't use.
- **Content slots are native Figma slots** ([ADR 0037](docs/adr/0037-native-figma-slots.md)). Every content slot is a SLOT property that allows only the components it accepts, so a designer can add, remove and reorder items on a placed instance. On the next sync, Select's options frame and other multiple slots are replaced by slots holding the same items, and placed instances stay linked. The Empty State's `action` was an instance swap, and Figma can't change a property's type: the sync stops on that set and says to delete it in Figma and sync again, and its placed instances lose their link.
- **The Figma plugin no longer migrates a 0.2.0 Button set** ([ADR 0029](docs/adr/0029-figma-variant-budget.md)). Sync a file still at 0.2.0 once with a 0.3.0 plugin first. The sync report lists limitations, what Figma can't express, apart from warnings, what a definition could change.

New:

- `@uiuxengine/components` and `@uiuxengine/react`: `Menu` and `MenuItem`. A Menu is a Button that opens a list of commands in the top layer. Focus moves into the list, disabled items stay focusable, and arrow keys wrap. Pressing an item focuses the trigger, fires `onItemPress` with the item's `value` and then asks to close, so a dialog opened from it returns focus to the trigger. A menu holds no value. Its `open` state is controllable with `open`, `defaultOpen` and `onOpenChange`, and its trigger takes Button's `variant`, `size`, `label`, `accessibleLabel`, `disabled` and an `icon`. Menu hasn't been tested with NVDA yet.
- Specs, `describeRuntime`, the agent index, `llms.txt` and the site include Menu and MenuItem. An agent's spec can bind `itemPress` to an action marked `allowAgent`.
- `@uiuxengine/core`: a navigation policy for `moveActive`, `repairActive` and `typeahead`, with `LISTBOX_NAVIGATION` as the default and `MENU_NAVIGATION`; the keyboard contracts `menuTriggerKeyAction` and `menuKeyAction`; semantics on an owned instance part, such as a trigger that is a Button; `aria-haspopup` on a button that controls a menu, listbox, tree, grid or dialog; and an instance's icon slot bound to its parent's icon slot.
- `@uiuxengine/react`: a part binding on an owned instance merges its props, handlers and ref into the instance. An overlay that closes with focus inside it returns focus to its trigger.
- Figma: a sync adds a Menu set, with its Button trigger as a nested instance and its list as an overlay layer, and a MenuItem set with four variants. `MANIFEST_VERSION` stays 2, so a 0.3 plugin syncs them too.
- `@uiuxengine/components` and `@uiuxengine/react`: `Input`, a single line of text in a native `<input>` of type `text`, `email`, `url` or `tel`. Its `value` is controllable with `value`, `defaultValue` and `onValueChange`, and `onValueCommit` reports when a person leaves the field after an edit or presses Enter. Text composed with an input method is reported once, when the composition ends. It takes `name`, `autocomplete`, `required`, `minLength`, `maxLength`, `readOnly`, `disabled`, `invalid`, a `placeholder` and a `leadingIcon`, submits with its form and returns to its first value on a reset. Native constraints block a submission, but only the host marks it invalid.
- `@uiuxengine/components` and `@uiuxengine/react`: `Field`, a visible label, a description and an error message around one Input or Select. The label names the control and focuses it, the description and the shown error describe it, and `invalid` marks it invalid. A spec can use Field with an Input or a Select, which then needs no `accessibleLabel`. Input is in specs, and `valueCommit` is the event to bind. Field labels any control its slot accepts whose contract declares `semantics.labelable`.
- `@uiuxengine/core`: `semantics.labelable`, the element a component is labelled by, and `semantics.slots`, the label, descriptions and states an owner gives its slot's item, with `slotAriaAttributes`. A spec item that its owner labels needs no label prop of its own.
- `@uiuxengine/tokens`: `color.invalid.fg`, for error text, at 4.5:1 on the canvas and on surfaces in both themes.
- `@uiuxengine/cli`: an agent index example puts a component specs can use where a design's placeholder has one they can't.
- Figma: a sync adds an Input set with eight variants and a Field set with two, whose control is a slot that accepts Input and Select.
- Select's guideline and its development warning say to name it with a Field.
- `@uiuxengine/components` and `@uiuxengine/react`: `Dialog`, a modal native `<dialog>` with a title, an optional description, content, actions and a close button, in three sizes. The browser makes the page inert and focuses the first focusable element, the close button by default, or the one `initialFocus` gives. Escape and the close button ask to close with `onOpenChange`, which a host can refuse; when the browser closes it anyway, it stays closed until the host changes `open`. Focus returns to the element that opened it, or to the one `returnFocus` gives when that element is gone, with a development warning when there is neither. `dismissible={false}` hides the close button and ignores Escape. A backdrop click doesn't close it, and the page doesn't scroll while it's open. Dialog isn't in specs: its contract sets `specs: false`. Dialog hasn't been tested with a screen reader yet.
- `@uiuxengine/core`: `labelledBy` and `describedBy` on a component's root semantics, with `rootRelationAttributes`, which leaves out a part that isn't shown. An owned instance's literal props can be icon references, as Dialog's close button's `x`. A design's `previewState` names the state its previews hold, `{ open: true }` for Dialog, so `previewCases` shows it open, in place.
- `@uiuxengine/tokens`: `color.backdrop`, translucent black in both themes.
- Figma: a sync adds a Dialog set with three variants, one per size, with the close button as a nested Button instance and `dismissible` as a BOOLEAN property. It has no backdrop.

Fixes from the [review of 0.3.0](docs/reviews/0.3.0.md), decided in [ADR 0030](docs/adr/0030-runtime-state-lifecycle.md). They were prepared as 0.3.1, which was never released:

- **Runtime.** A spec that fails validation no longer discards the state the runtime holds. When the spec is valid again, each Select still shows what the person chose.
- **Runtime.** A spec's `state: { value: null }` starts empty instead of at the contract's `initial`.
- **Runtime.** An action bound in a spec receives only the fields its event declares. A Button's press used to forward fields of the browser's click event, such as `type` and `detail`, to an action that declared them.
- **React.** `defaultValue={null}` starts empty. A form reset returns a Select that was first rendered with `value={null}` to `null`.
- **Select.** A value that no option has is still kept, but it no longer submits and it fails `required`, as its placeholder suggests. Once an option with that value returns, it submits again.
- **Select.** In a disabled fieldset, a Select now looks disabled, can't open, even with `defaultOpen`, and can't be changed.
- **Select.** When a host refuses a request and a person repeats it, for example a second Escape on a list the host keeps open, the request is reported again.
- **Select.** When the platform closes one Select's list because another opened, that Select reports `openChange` once and stays closed until the host changes `open` or a person opens it. Its trigger no longer says that a hidden list is expanded.

From the [audit before 0.4.0](docs/reviews/pre-0.4.0.md):

- `@uiuxengine/core`: `specs: false` on a contract keeps a component out of specs, and `inSpecs(contract)` is the check every spec consumer uses ([ADR 0036](docs/adr/0036-spec-eligibility.md)). `validateSpec` rejects such a component whatever registry it's given, so a host can't make Dialog spec-renderable by registering it.
- `@uiuxengine/react`: `onActionOutcome` on `SpecRenderer` hears how each dispatch settles, numbered in dispatch order and with the node that caused it. Without it, a failed dispatch is logged in development ([ADR 0030](docs/adr/0030-runtime-state-lifecycle.md)).
- **Button and Menu.** In a disabled fieldset, a Button looks disabled, and a Menu looks disabled and doesn't open, even with `defaultOpen`, as Select and Input already did.
- **Menu.** Its focus effect runs only when the menu opens or the active item changes, not after every render.
- `@uiuxengine/cli`: a block's `dependencies` include packages imported with single quotes, side-effect imports and `import()`.
- Figma: a component set that fails to apply no longer stops the sync. Each failure is reported with its set. The plugin checks a manifest's contracts and designs with core before planning, and reports that overlays don't flip in Figma.

Also fixed:

- **Previews of open overlays.** A forced open Select or Menu, as in the site's preview matrix and the playground, shows its list 4px below the trigger, as the live popover does, instead of touching it, and a Select's list is at least as wide as its trigger.

## 0.3.0

The interaction foundation: component state, typed events, keyed collections, part semantics, overlays and runtime state, with Select and Option as the components that prove it ([ADR 0023](docs/adr/0023-interaction-architecture.md) to [ADR 0029](docs/adr/0029-figma-variant-budget.md)).

Breaking changes:

- **Manifest version 2.** Manifests describe component state, overlays and scrolling, which a 0.2.0 Figma plugin would misread, so it refuses them and says so. Update the plugin before syncing a 0.3.0 manifest.
- **Spec version 2.** A spec node may have a `key` and initial `state`, such as `{ "component": "select", "key": "period", "state": { "value": "month" } }`. A 0.2.0 validator rejects both. Every version 1 spec is still valid. The spec schema's id is `urn:uiuxengine:spec@2`.
- **Actions without a payload refuse one.** An action used to receive whatever was dispatched to it. Now it declares a `payload` schema, every dispatch is validated against it whatever its source, and an action without a schema returns `invalid_payload` for any payload. A host that dispatches payloads adds a schema, for example `payload: { value: prop.text({ nullable: true }) }`.
- **`RuntimeDescription` lists events as objects.** A component's `events` were names. They are now `{ name, description, payload }`, so `events.map((event) => event.name)` gives the old list.
- **Button's Figma set has 72 variants instead of 120.** `focus` is a BOOLEAN property that shows the ring, no longer a VARIANT. The next sync migrates a set made by 0.2.0 in place and lists the migration in the preview: unfocused variants keep their layers, instances of focused variants in the same file move to the unfocused variant with `focus` on, and the 48 focused variants are removed. Instances in other files that use a published library keep their last appearance until they are swapped, so publish the library again after syncing.

New:

- `@uiuxengine/components` and `@uiuxengine/react`: `Select` and `Option`. A Select is a combobox button with a listbox in the top layer, controlled or uncontrolled (`value`, `defaultValue`, `onValueChange`, and `open`, `defaultOpen`, `onOpenChange`). It follows the select-only combobox keyboard pattern, where Tab closes the list without choosing, and has typeahead. It's named by `accessibleLabel`, a `<label for>` or `aria-labelledby`, and takes part in forms with `name`, `required` and reset. Focus stays on the trigger. A submission blocked by an empty required Select focuses its trigger, and the browser's own message doesn't show, so the host shows one with `invalid` and `aria-describedby`. Select hasn't been tested with NVDA yet.
- `@uiuxengine/core`: contract `state`, event payloads, item descriptors, `keyOf` constraints and part semantics, and in designs, state dimensions, overlays, scrolling and text that shows the selected item. Collections, selection, navigation, typeahead and the keyboard contracts are pure functions, `createCollection`, `selectItem`, `moveActive`, `typeahead`, `selectKeyAction` and the rest, which run without a DOM.
- `@uiuxengine/react`: `renderParts` takes part bindings for elements, attributes, handlers and refs, and keys slot items by their item key. An Empty State installed from 0.1.0 or 0.2.0 renders as before.
- Runtime: the spec renderer holds each node's state by its identity, keeps it across spec replacement and disposes it when the node goes. `validateSpec` checks that an event's payload fits the action it's bound to. `maxNodes` defaults to 500, up from 100, and counts options.
- Agents: `describeRuntime`, the agent index, `llms.txt` and the MCP server list each component's events with their payloads and the state a spec may set.
- `@uiuxengine/tokens`: `color.item.bg-active`, `color.item.indicator`, `color.invalid.border` and `shadow.overlay`. `color.border.strong` is darker, `palette.neutral.500` in both themes, so a control's boundary has 3:1 contrast.
- The Figma plugin draws overlays as absolute layers against their anchors, and scrolling frames with a maximum height.
- Browser support: the current Chrome, Edge, Firefox and Safari. The Engine uses a feature once it's Baseline newly available and ships no polyfills. The newest it relies on are CSS anchor positioning, Baseline since January 2026, and the `source` option of `showPopover()`. Without anchor positioning a Select's list opens centred.

## 0.2.0

The registry has its own format, item format 2, with JSON Schemas at `https://uiuxengine.com/schema/v2/`.

- Breaking: the CLI and the MCP server read item format 2 only, so they no longer read the 0.1.0 registry. In format 2 every field is at the top level, file paths are relative to the block's folder, and the content hash covers only what a project installs. The registry format guide at `https://uiuxengine.com/docs/registry/` specifies the fields, the hash and the validation.
- `@uiuxengine/cli` exports the schemas as `registryItemSchema` and `registryIndexSchema`, and the checks it runs on every item as `checkItem` and `checkIndex`.
- The Empty State is unchanged and stays 0.1.0. After updating the packages, `npx @uiuxengine/cli upgrade empty-state` records its new hash and leaves its files alone.

## 0.1.0

The first public preview. The architecture is proven with one component and one block. APIs may change in any minor version before 1.0.

- `@uiuxengine/tokens`: design tokens with light and dark themes and compact, standard and comfortable density, as CSS variables and DTCG files.
- `@uiuxengine/core`: serializable component contracts and design definitions, the manifest, spec validation, and CSS generated from designs.
- `@uiuxengine/components`: the Button, its generated CSS and the Engine's `engine.manifest.json`.
- `@uiuxengine/react`: the React Button with UI/UX Icons, and `SpecRenderer` for validated declarative specs.
- `@uiuxengine/cli`: `add` and `upgrade` blocks from a registry with a lockfile that keeps your edits, `generate` a project's CSS and manifest, and `figma` to sync a project into Figma.
- `@uiuxengine/mcp`: a read-only MCP server that shows coding agents a project's definitions and the registry's blocks, and validates specs.
- The registry at `https://uiuxengine.com/r/` with one block, the Empty State.
