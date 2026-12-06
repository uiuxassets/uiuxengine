# UI/UX Engine Figma plugin

Syncs Engine tokens and components into a Figma file as native variables and component sets. It reads the same `engine.manifest.json` the React components and the spec runtime are built from, so a change to a design definition reaches Figma with one click.

Status: **Implemented.** Validated in Figma: in-place updates keep instance overrides, manual edits are reported and kept unless overwritten.

## Run it

1. Start the dev server from the repository root:

   ```sh
   pnpm figma:dev
   ```

   It rebuilds the plugin on change, regenerates the manifest when a definition in `packages/*/src` changes, and prints the URL it serves on: `http://localhost:5174/<secret>/`. Every path is under that secret:

   | Path                                | Content                                                                     |
   | ----------------------------------- | --------------------------------------------------------------------------- |
   | `manifest.json`                     | `packages/components/generated/engine.manifest.json`                        |
   | `icon-keys.json`                    | `apps/figma-plugin/icon-keys.json` (GET, and POST from the capture command) |
   | `icons/{style}-{weight}/{name}.svg` | SVGs from `@uiuxicons/core`, for fallbacks                                  |

2. In Figma desktop (development plugins don't run in the browser): **Plugins → Development → Import plugin from manifest…** and choose `apps/figma-plugin/manifest.json`.
3. Open the target file and run **Plugins → Development → UI/UX Engine**.
4. Paste the printed URL into the server field once, click **Check for changes**, read the preview, then **Apply sync**. The plugin keeps the URL in Figma's client storage on this machine, not in the file.

Without the dev server, use **Or import a bundle** with a file from `engine figma`, below. A bare `engine.manifest.json` works too, but icons without library keys then fail, because their fallback SVGs come from a server.

## Sync any project

The plugin syncs any project that uses the Engine, not only this repo. The Engine CLI gives it the project's manifest: the Engine, the blocks the project installed, and its own definitions ([DISTRIBUTION.md](../../docs/DISTRIBUTION.md)).

- **A bundle file, no network.** `engine figma` writes `engine.figma.json`: the manifest and the SVG of every icon it references. In the plugin, choose it under **Or import a bundle**, then **Apply sync**. `--icon-keys <file>` adds UI/UX Icons library keys, so icons become library instances instead of fallbacks.
- **A localhost server.** `engine figma --serve` serves the project on `http://localhost:5174/<secret>/`, with the same paths as the dev server, and rebuilds the manifest from the project's definitions on every check. `--icon-keys <file>` serves keys and saves captured ones there.

Both read installed blocks from the project's own files, so a block edited in the project syncs as edited.

## Icon keys

Button icons are instances of the UI/UX Icons library, set to `style=line, weight=regular` and exposed as instance-swap properties. The plugin imports each icon by its component key, so it needs a map from icon name to key. To create it once:

1. Run `pnpm figma:dev`.
2. Open the **UI/UX Icons library file** in Figma desktop and run the plugin there.
3. Click **Capture icon keys from this file**. The plugin saves `apps/figma-plugin/icon-keys.json` through the dev server.

The file is ignored by git: it holds the component keys of the UI/UX Icons Figma library, which stay out of the public repository. Each machine captures its own copy. The dev server and `engine figma --serve` listen on localhost only. They refuse requests that name another host or carry a web page's origin, and answer only paths under a random secret, kept in `node_modules/.cache/uiuxengine/figma-server-secret`. The secret matters because a web page can send the same `null` origin as the plugin from a sandboxed iframe; it can't guess the path. The server rejects anything that isn't a well-formed key map, and caps it at 2 MB.

Icons without a key are created as local components from the published SVGs, placed in an "Engine fallback icons" frame and listed in the sync report.

## What a sync does

| Engine                                         | Figma                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Token collections (Primitives, Theme, Density) | Variable collections with modes (light/dark, compact/standard/comfortable)                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Semantic tokens                                | Variables aliasing primitives, with scopes and `var(--ue-*)` code syntax. Primitives are hidden from pickers and publishing.                                                                                                                                                                                                                                                                                                                                                                                                       |
| A project's token overrides                    | The Engine's variables updated in place with the project's values, and the project's primitives in a collection of their own, hidden from pickers and publishing ([ADR 0039](../../docs/adr/0039-project-token-overrides.md)).                                                                                                                                                                                                                                                                                                     |
| Enum props and state dimensions                | `variant` and `size`, and one VARIANT property per state dimension: `pointer`, `disabled`, `loading`, and for Select `open` and `invalid`. Combinations that suppression rules out have no variant, so Button has 4 × 3 × 5 × 6 = 360 components.                                                                                                                                                                                                                                                                                  |
| Props a layout rule needs present or absent    | A `has…` VARIANT property, such as Button's `hasLabel`, `hasLeadingIcon` and `hasTrailingIcon`, so the rule applies as in code: an icon-only Button is square, as wide as `control.height`, and a side with an icon is inset by `control.padding-icon`. Combinations the contract rules out aren't planned, so an icon-only Button shows its leading icon ([ADR 0040](../../docs/adr/0040-absence-in-figma.md), [ADR 0041](../../docs/adr/0041-icon-side-padding.md)).                                                             |
| Text props                                     | TEXT properties bound to the text layer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Icon slots                                     | INSTANCE_SWAP properties, plus a `show…` BOOLEAN for each optional part, unless a rule depends on it                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Owned parts (`instance` nodes)                 | Exposed nested instances of the child's matching variant, with overrides for the bound props                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Content slots                                  | SLOT properties that allow only the accepted component sets, with at least one item when the slot is required and at most one when it isn't multiple. In each variant the slot is a SLOT node named after it, of the set's one property, with the placeholder items as its default content. An optional slot with placeholder items is shown by default, as in previews, so a Dialog shows its actions. Figma flags a slot that breaks these limits but doesn't refuse it ([ADR 0037](../../docs/adr/0037-native-figma-slots.md)). |
| Boolean props that show a part                 | BOOLEAN properties of the same name                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Layout, colors, radius, stroke, type           | Auto layout, including min and max sizes, and variable bindings. A root that fills gets its max (or min) size.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Typography and shadow tokens                   | Text and effect styles, with every field bound to its variable. They are tracked like variables, with their own change kind in the diff.                                                                                                                                                                                                                                                                                                                                                                                           |
| Focus rings                                    | A `focus-ring` layer, the frame's last child: no fill, an outside stroke bound to the ring's color and width, positioned absolutely at the ring offset outside the frame and stretching with it. The frame doesn't clip content, and keeps its own effect style. When focus changes nothing but rings, a `focus` BOOLEAN property shows them instead of a VARIANT that doubles the set ([ADR 0029](../../docs/adr/0029-figma-variant-budget.md)).                                                                                  |
| Overlays                                       | An absolutely positioned layer against its anchor, such as Select's list below its trigger, shown in the variants where it's open. It's as wide as the anchor when the design says so, and clips and scrolls past its maximum height.                                                                                                                                                                                                                                                                                              |
| Component sets                                 | A background bound to `color.bg.canvas`, so variants without a fill, such as ghost buttons, show as they do in an app and follow the set's theme mode.                                                                                                                                                                                                                                                                                                                                                                             |

- **Identity.** Every generated variable, style, collection and node stores its Engine id and the state last applied in shared plugin data (namespace `uiuxengine`). Sync finds them by id, never by name, so renaming or moving them in Figma is safe. Engine ids are built from keys that default to names ([ADR 0012](../../docs/adr/0012-rename-identity.md)), so renaming a token, prop, value or part in a definition updates the Figma object in place, and component properties are edited in place, which keeps instance overrides.
- **In-place updates.** Existing nodes are updated, never recreated, so instances placed in files stay linked and keep their text and icon overrides.
- **Conflicts.** If a generated node was edited in Figma since the last sync, the preview lists it with the edited fields. It is kept unless you tick **Overwrite edits made in Figma**.
- **Stale values.** Figma draws a cached copy of a variable-bound color and doesn't always refresh it on existing nodes. The plugin writes the resolved values with each binding, and reports a cache that no longer matches its variable as an update. Effects set on a frame itself, and a ring layer that no longer surrounds its frame or is clipped by it, are reported as updates too.
- **Verification.** After applying, the plugin reads the document back and compares it with the manifest again. Anything that didn't come out as applied, apart from the edits you chose to keep, is listed as an error.
- **Nothing to do.** When Figma already matches the manifest, the preview says so and Apply is disabled.
- **Not synced.** The preview lists what Figma can't express, such as overlays that flip to the other side when there's no room, and browser-only styles from `*.platform.css`.
- **Warnings.** Separately, the preview lists what a definition could change to sync better: a root that fills its container without a size limit, unless every slot and part it's placed in makes it fill, an overlay that isn't placed against a sibling, or focus that changes more than rings.
- **Partial failures.** A component set that fails to apply doesn't stop the others. Each failure is listed with its set, and the read-back reports what it left undone.
- **Manifest checks.** Before planning, the plugin checks the manifest's shape and runs core's contract and design validation against the manifest's own tokens and components, so a hand-edited or truncated manifest fails with the first problems instead of partway through a sync.
- **Obsolete objects.** Generated objects that are no longer in the manifest are listed and left in place, unless you tick **Remove objects no longer in the manifest**. Removing a component breaks instances of it in other files, so it's never automatic.
- **Layout.** Variants sit in a grid with one column per combination of state values and one row per combination of the other properties, so Button is 6 columns by 60 rows. Rows make room for an open overlay. A variant added later goes into its own cell, and a new component set is placed below everything else on the page. A set is laid out again when variants are added or when they no longer sit apart inside it, such as after a design or token change makes them larger. An Engine set that overlaps another component or set beside it, such as the ones below a set that grew, moves down below it, and the preview lists it as an update of its position. Sets that overlap nothing stay where you put them, and nothing but Engine sets moves.

## Verified in Figma

Facts about the Figma API that the planner relies on, from the plugin typings and confirmed by the self-test:

- **Text styles** can bind `fontFamily`, `fontSize`, `fontStyle`, `fontWeight`, `letterSpacing`, `lineHeight`, `paragraphSpacing` and `paragraphIndent`. The plugin binds family, size, line height and weight.
- **Shadow layers** bind every field the format uses: `color`, `offsetX`, `offsetY`, `radius` (blur) and `spread`.
- **Bound effect numbers.** `setBoundVariableForEffect` returns the bound number as 0. Figma stores the variable's value only when a binding is new: an effect rewritten with the same binding keeps the 0. The plugin writes an effect style's layers unbound first, then bound.
- **Bound stroke weight.** A stroke weight bound to a variable is reported on each side's weight (`strokeTopWeight` and the others), not on `strokeWeight`.
- **Styled nodes read back the same.** Every part with a text or effect style uses it and reads back as applied, and an instance inside a frame with explicit theme and density modes shows the values of those modes.
- **Variants.** Every axis and state dimension is a VARIANT property, except a focus dimension that only shows rings, and a set has exactly the planned variants, without the combinations that suppression rules out.
- **Focus rings.** Every ring layer is an absolutely positioned, stretched, unfilled outside stroke bound to the ring's variables, exactly the offset outside a frame that doesn't clip it. An instance keeps its ring around it when its text changes and when it's resized. A drop shadow can't show the offset, because its spread starts at the edge, which is why the ring is a layer. Positions and corner radii can't be bound to variables, so the offset and the ring's radius (the frame's radius plus the offset) are numbers, resolved at sync.
- **Composition.** Owned parts are exposed instances and read back with the overrides that were written. Overrides on a placed instance's nested instances survive updates to the parent and the child.
- **Instance sizes.** An instance resized to its main component's number keeps that number when the variable behind it changes or a frame switches mode. So a nested instance that keeps its child's size is bound to the child's size variable instead, which Figma accepts inside slots too.
- **Slots.** A SLOT property can be defined on a component set, not on one of its variants. A frame that references it reads back as a frame at first, then later becomes a slot with a property of its own. So the plugin makes each variant's slot with `createSlot()`, points it at the set's property through `slotContentId` and deletes the property `createSlot()` added, and replaces a frame that should be a slot. A slot and its property have one name. A layer inside a slot can't take property references or be exposed, and Figma refuses any write of references there, even one that changes nothing, so the plugin writes references only when they change. Slot limits and preferred values are flagged in `limitViolations`, never refused, and a slot's default content can't be edited through the property.

## Self-test

**Run self-test** checks the sync against the real Figma API, which unit tests can't reach. It loads the test-only fixture definitions (Badge, ListItem, List and Card, in several revisions) and the Empty State block from `/fixtures.manifest.json` on the dev server, syncs them onto a scratch page and checks that:

- they read back exactly as applied, including nested and vertical frames, parts that fill, min and max sizes, boolean properties and a component with no axes, and a re-check reports nothing to do;
- text and effect styles bind every field, styled parts use them, and they follow explicit modes on a frame;
- component sets are drawn on the canvas color, state dimensions are VARIANT properties with the planned variants, focus rings are bound layers that surround their frames and that the `focus` property shows, and overlays such as Select's list sit against their anchors and clip at their maximum height;
- owned parts are exposed instances, slot items carry no property references, and nested overrides survive changes to the parent and the child;
- every slot is a SLOT node of its set's SLOT property, the properties read back with their preferred sets and limits, a placed List's slot takes another item but flags a Button, and a placed Card's slot flags a second List;
- a design change updates every variant in place, and a placed instance stays linked, keeps its text override and picks up the change;
- a manual edit is reported as a conflict, kept by a normal sync and restored by overwrite;
- an obsolete variant is kept by default and deleted only on request, and a variant added later gets its own place in the grid;
- renames of tokens, props, values and parts, including a chained rename, a swap and a reused former name, apply in place, keep instance overrides under the renamed property, and give the same result for a file two renames behind as step by step;
- the Empty State follows a revision of its title placeholder and text gap in place: its placed instance stays linked and keeps its title, its Button keeps its label override, every text color stays bound, and the Button shows its focus ring bound to the ring color;
- a project's token overrides update only the overridden Engine variables, in place with their Figma ids, and add the project's primitives, and removing them restores the Engine's values and removes the primitives;
- the Engine's icon-only Button variants (`hasLabel=false`) are square, as wide as `control.height` and show their leading icon, every labelled Button pads a side with an icon or the spinner by `control.padding-icon` and a side with the label by `control.padding-x`, a placed Button switched to `hasLeadingIcon=true` stays linked and shows its icon, and one can't drop its label alone, a combination that has no variant, but switched to `hasLabel=false` with `hasLeadingIcon=true` it lands on the icon-only variant.

The self-test syncs the Empty State as `fixture.empty-state`, so it never writes the file's own `engine.empty-state`.

The token renames run on a scratch collection, `Fixture`, that the self-test creates. Card contains the Engine Button, so the self-test also needs the Engine's components. It refuses to run until the Engine variables, styles and components are synced, and records each Engine set's variant count. It places one Engine Button on the scratch page and writes none of the Engine's components or variables, except the two variables the token override revision changes, which it restores. Afterwards it removes the scratch page and the scratch collection. Run it after changing anything in `src/figma/`.

## Structure

- `src/plan/`: pure, unit-tested logic. Manifest to desired variables and component sets, and the three-way diff of desired, last applied and actual state.
- `src/figma/`: the thin layer that reads the document into the same normalized shapes and applies the plan, and the self-test.
- `src/code.ts` and `src/ui.ts`: plugin entry and UI, bundled by esbuild (ES2017) into `build/`.
