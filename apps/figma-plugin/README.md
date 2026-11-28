# UI/UX Engine Figma plugin

Syncs Engine tokens and components into a Figma file as native variables and component sets. It reads the same `engine.manifest.json` the React components and the spec runtime are built from, so a change to a design definition reaches Figma with one click.

Status: **Implemented.** Validated in Figma: in-place updates keep instance overrides, manual edits are reported and kept unless overwritten.

## Run it

1. Start the dev server from the repository root:

   ```sh
   pnpm figma:dev
   ```

   It rebuilds the plugin on change, regenerates the manifest when a definition in `packages/*/src` changes, and serves on `http://localhost:5174`:

   | Path                                 | Content                                                                     |
   | ------------------------------------ | --------------------------------------------------------------------------- |
   | `/manifest.json`                     | `packages/components/generated/engine.manifest.json`                        |
   | `/icon-keys.json`                    | `apps/figma-plugin/icon-keys.json` (GET, and POST from the capture command) |
   | `/icons/{style}-{weight}/{name}.svg` | SVGs from `@uiuxicons/core`, for fallbacks                                  |

2. In Figma desktop (development plugins don't run in the browser): **Plugins → Development → Import plugin from manifest…** and choose `apps/figma-plugin/manifest.json`.
3. Open the target file and run **Plugins → Development → UI/UX Engine**.
4. Click **Check for changes**, read the preview, then **Apply sync**.

Without the dev server, use **Or load a manifest file** with a copy of `engine.manifest.json`. Icons without library keys then fail, because their fallback SVGs come from the dev server.

## Icon keys

Button icons are instances of the UI/UX Icons library, set to `style=line, weight=regular` and exposed as instance-swap properties. The plugin imports each icon by its component key, so it needs a map from icon name to key. To create it once:

1. Run `pnpm figma:dev`.
2. Open the **UI/UX Icons library file** in Figma desktop and run the plugin there.
3. Click **Capture icon keys from this file**. The plugin saves `apps/figma-plugin/icon-keys.json` through the dev server.

The file is ignored by git: it holds the component keys of the UI/UX Icons Figma library, which stay out of the public repository. Each machine captures its own copy. The dev server listens on localhost only and answers only the Figma plugin and local tools: it refuses requests from web pages, which browsers mark with their origin. It rejects anything that isn't a well-formed key map, and caps it at 2 MB.

Icons without a key are created as local components from the published SVGs, placed in an "Engine fallback icons" frame and listed in the sync report.

## What a sync does

| Engine                                         | Figma                                                                                                                        |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Token collections (Primitives, Theme, Density) | Variable collections with modes (light/dark, compact/standard/comfortable)                                                   |
| Semantic tokens                                | Variables aliasing primitives, with scopes and `var(--ue-*)` code syntax. Primitives are hidden from pickers and publishing. |
| Enum props and design states                   | `variant`, `size` and `state` VARIANT properties: 4 × 3 × 5 = 60 components                                                  |
| Text props                                     | TEXT properties bound to the text layer                                                                                      |
| Icon slots                                     | INSTANCE_SWAP properties, plus a `show…` BOOLEAN for each optional part                                                      |
| Boolean props that show a part                 | BOOLEAN properties of the same name                                                                                          |
| Layout, colors, radius, stroke, type           | Auto layout, including min and max sizes, and variable bindings. A root that fills gets its max (or min) size.               |

- **Identity.** Every generated variable, collection and node stores its Engine id and the state last applied in shared plugin data (namespace `uiuxengine`). Sync finds them by id, never by name, so renaming or moving them in Figma is safe.
- **In-place updates.** Existing nodes are updated, never recreated, so instances placed in files stay linked and keep their text and icon overrides.
- **Conflicts.** If a generated node was edited in Figma since the last sync, the preview lists it with the edited fields. It is kept unless you tick **Overwrite edits made in Figma**.
- **Stale colors.** Figma draws a cached copy of a variable-bound color and doesn't always refresh it on existing nodes. The plugin writes the resolved color with each binding, and reports a cache that no longer matches its variable as an update.
- **Verification.** After applying, the plugin reads the document back and compares it with the manifest again. Anything that didn't come out as applied, apart from the edits you chose to keep, is listed as an error.
- **Nothing to do.** When Figma already matches the manifest, the preview says so and Apply is disabled.
- **Not synced.** The preview lists what Figma can't express, such as layout rules that depend on a prop being absent (icon-only buttons) and browser-only styles from `*.platform.css`.
- **Obsolete objects.** Generated objects that are no longer in the manifest are listed and left in place, unless you tick **Remove objects no longer in the manifest**. Removing a component breaks instances of it in other files, so it's never automatic.
- **Layout.** Variants sit in a grid with one column per state and one row per combination of the other properties. A variant added later goes into its own cell, and a new component set is placed below everything else on the page.

## Self-test

**Run self-test** checks the sync against the real Figma API, which unit tests can't reach. It loads the test-only fixture definitions from `/fixtures.manifest.json` on the dev server, syncs them onto a scratch page and checks that:

- they read back exactly as applied, including nested and vertical frames, parts that fill, min and max sizes, boolean properties and a component with no axes;
- a re-check right after creating them reports nothing to do;
- a design change updates every variant in place, and a placed instance stays linked, keeps its text override and picks up the change;
- a manual edit is reported as a conflict, kept by a normal sync and restored by overwrite;
- an obsolete variant is kept by default and deleted only on request, and a variant added later gets its own place in the grid.

It then removes the page. It writes no variables, so it refuses to run until the Engine manifest is synced, and it never touches Engine components. Run it after changing anything in `src/figma/`.

## Structure

- `src/plan/`: pure, unit-tested logic. Manifest to desired variables and component sets, and the three-way diff of desired, last applied and actual state.
- `src/figma/`: the thin layer that reads the document into the same normalized shapes and applies the plan, and the self-test.
- `src/code.ts` and `src/ui.ts`: plugin entry and UI, bundled by esbuild (ES2017) into `build/`.
