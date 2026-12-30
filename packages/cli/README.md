# @uiuxengine/cli

The `uiuxengine` command of [UI/UX Engine](https://uiuxengine.com). It installs blocks into your project as source you own, upgrades them without overwriting your edits, and generates your project's CSS, manifest and Figma bundle.

> Early preview. APIs may change before 1.0.

```sh
npm install @uiuxengine/react @uiuxicons/react react react-dom
npm install --save-dev @uiuxengine/cli

npx @uiuxengine/cli add empty-state
npx @uiuxengine/cli generate
```

- **`add <item>`** copies a block's files into `src/blocks/` and records their hashes in `uiuxengine.lock.json`. By default it reads the registry released with your Engine version, at `https://uiuxengine.com/r/v/<version>/`.
- **`upgrade <item>`** updates untouched files, keeps your edits and reports conflicts. It never overwrites an edit silently, and never goes back to an older version unless you pass `--allow-older`.
- **`generate`** writes `src/uiuxengine/uiuxengine.css` and `uiuxengine.manifest.json` from the Engine, your installed blocks and your own definition sets. `--check` fails when they are stale.
- **`figma`** writes a bundle the UI/UX Engine Figma plugin imports, or serves it on localhost with `--serve`.
- **`login [registry]`** and **`logout [registry]`** sign in to a registry that asks for it. The token stays in your user configuration folder, never in the project. In CI, set `UIUXENGINE_TOKEN` for uiuxengine.com.

A block is source code your app runs. Install blocks from registries you trust, as you would npm packages.

See [Blocks and the CLI](https://uiuxengine.com/docs/blocks/).

MIT licensed. "UI/UX Engine" is a trademark of UI/UX Assets; see [TRADEMARKS.md](https://github.com/uiuxassets/uiuxengine/blob/main/TRADEMARKS.md).
