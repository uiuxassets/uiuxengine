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

The file is ignored by git: it holds the component keys of the UI/UX Icons Figma library, which stay out of the public repository. Each machine captures its own copy.

Icons without a key are created as local components from the published SVGs, placed in an "Engine fallback icons" frame and listed in the sync report.

## What a sync does

| Engine                                         | Figma                                                                                                                        |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Token collections (Primitives, Theme, Density) | Variable collections with modes (light/dark, compact/standard/comfortable)                                                   |
| Semantic tokens                                | Variables aliasing primitives, with scopes and `var(--ue-*)` code syntax. Primitives are hidden from pickers and publishing. |
| Enum props and design states                   | `variant`, `size` and `state` VARIANT properties: 4 × 3 × 5 = 60 components                                                  |
| Text props                                     | TEXT properties bound to the text layer                                                                                      |
| Icon slots                                     | INSTANCE_SWAP properties, plus a `show…` BOOLEAN for each optional part                                                      |
| Layout, colors, radius, stroke, type           | Auto layout and variable bindings                                                                                            |

- **Identity.** Every generated variable, collection and node stores its Engine id and the state last applied in shared plugin data (namespace `uiuxengine`). Sync finds them by id, never by name, so renaming or moving them in Figma is safe.
- **In-place updates.** Existing nodes are updated, never recreated, so instances placed in files stay linked and keep their text and icon overrides.
- **Conflicts.** If a generated node was edited in Figma since the last sync, the preview lists it with the edited fields. It is kept unless you tick **Overwrite edits made in Figma**.
- **Stale colors.** Figma draws a cached copy of a variable-bound color and doesn't always refresh it on existing nodes. The plugin writes the resolved color with each binding, and reports a cache that no longer matches its variable as an update.
- **Nothing to do.** When Figma already matches the manifest, the preview says so and Apply is disabled.
- **Not synced.** The preview lists what Figma can't express, such as layout rules that depend on a prop being absent (icon-only buttons) and browser-only styles from `*.platform.css`.
- **Obsolete objects.** Generated objects that are no longer in the manifest are listed and left in place.

## Structure

- `src/plan/`: pure, unit-tested logic. Manifest to desired variables and component sets, and the three-way diff of desired, last applied and actual state.
- `src/figma/`: the thin layer that reads the document into the same normalized shapes and applies the plan.
- `src/code.ts` and `src/ui.ts`: plugin entry and UI, bundled by esbuild (ES2017) into `build/`.
