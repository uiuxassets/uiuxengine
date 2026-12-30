# Blocks and the CLI

A block is a composition, such as the Empty State, that comes as source: a contract, a design and a React file that the CLI copies into your project. Once installed, the files are yours to edit, and the CLI upgrades them later without overwriting your edits.

Components come from npm and stay identical to their definition and their Figma component. Blocks are meant to be changed, so they're copied instead.

## Install a block

```sh
npm install --save-dev @uiuxengine/cli
npx @uiuxengine/cli add empty-state
```

`add` writes the block's files to `src/blocks/empty-state/` and records each file's hash in `uiuxengine.lock.json`. Commit both.

It reads the registry released with your Engine version, `https://uiuxengine.com/r/v/<version>/`, where the version is the `@uiuxengine/core` your project has. A released registry never changes, so the same version always installs the same files.

Before writing anything, `add` checks the block's format and the Engine versions it supports, and refuses a block that's installed already or files that exist with other content. It installs no npm packages; it lists the ones the block imports that your project lacks.

## Generate the CSS and manifest

```sh
npx @uiuxengine/cli generate
```

`generate` writes `src/uiuxengine/uiuxengine.css` and `src/uiuxengine/uiuxengine.manifest.json` from the Engine, your installed blocks as their files define them now, and your own definitions. Import the CSS next to the Engine's:

```tsx
import "@uiuxengine/react/styles.css";
import "./uiuxengine/uiuxengine.css";
```

Run `generate` after you change a block's contract or design. `generate --check` writes nothing and fails if the files are out of date, which is useful in CI.

## Use it

```tsx
import { Button } from "@uiuxengine/react";
import { IconInbox } from "@uiuxicons/react/icons/inbox";
import { IconPlus } from "@uiuxicons/react/icons/plus";
import { EmptyState } from "./blocks/empty-state/empty-state.tsx";

<EmptyState
  title="No reports yet"
  description="Reports you create appear here."
  icon={IconInbox}
  action={<Button variant="primary" label="Create report" icon={IconPlus} />}
/>;
```

The [Empty State](/blocks/empty-state/) page shows its props, slots and a live spec.

## Edit it

What you change decides where to change it:

- **Behavior, wiring and copy**: edit the React file freely.
- **Structure and styling**, such as a new part, a spacing or a color: edit the contract or design, then run `generate`. React, the CSS, Figma and agents all follow the definition.

## Upgrade it

After you update the Engine's packages, bring the block to the version made for the new Engine:

```sh
npx @uiuxengine/cli upgrade empty-state
```

`upgrade` compares each file in three states: the hash in the lockfile, the file now and the new version.

| You edited it | The new version changed it | Result                                              |
| ------------- | -------------------------- | --------------------------------------------------- |
| no            | yes                        | `updated`                                           |
| yes           | no                         | `kept`: your edit stays                             |
| yes           | yes                        | `conflict`: left alone, unless `--overwrite <file>` |
| no            | removed it                 | `removed`                                           |
| yes           | removed it                 | `kept`, and no longer tracked                       |

It exits with an error while conflicts remain. Merge the new version into your file by hand, or take it with `--overwrite <file>`.

`upgrade` never replaces a version with an older one. If the registry offers an older version, for example because it withdrew yours, `upgrade` tells you and changes nothing. To go back, pass `--allow-older`.

## Configure it

Every setting is optional. Put them in `uiuxengine.config.ts` at the project root:

```ts
import { defineConfig } from "@uiuxengine/cli";

export default defineConfig({
  blocks: "src/blocks", // where add puts blocks
  output: "src/uiuxengine", // where generate writes
  registry: "https://example.com/r", // another registry, for add and upgrade
  tokens: "uiuxengine.tokens.json", // your token overrides
});
```

`tokens` is described in [Theming and density](/docs/theming/#your-own-theme-and-density). `--registry <dir|url>` on a command overrides the config, and `--cwd <dir>` runs it on another project.

## Registries

A registry is a folder of JSON files that the CLI installs blocks from, served from disk or over HTTP. Anyone can host one: the [registry format](/docs/registry/) and its JSON Schemas are public.

- `registry.json`, the index of every block.
- `<name>.json`, one block with its files.
- `agents.json` and `llms.txt`, what agents need to know about each definition.

The Engine's is at [`/r/`](/r/registry.json) for the latest release and `/r/v/<version>/` for each release. To install from another, set `registry` in `uiuxengine.config.ts` or pass `--registry`. `upgrade` uses the same setting before the place a block came from, so pass `--registry` to upgrade a block from a registry other than the one in your config.

### Sign in to a registry

Some registries check who may install from them. Sign in once, on each computer:

```sh
npx @uiuxengine/cli login https://example.com/r
```

`login` shows a page and a code, and opens the page in your browser. Approve the code there, and `add` and `upgrade` can install from that registry. Pass `--no-browser` to open the page yourself, for example on another device. Without a URL, `login` signs in to `https://uiuxengine.com/api/r`.

- **Your token stays out of your projects.** It is in `credentials.json` in your user configuration folder: `~/.config/uiuxengine/` on macOS and Linux, `%APPDATA%\uiuxengine\` on Windows. The CLI sends it only to URLs below the registry you signed in to.
- **`logout`** revokes the token and deletes it from your computer. If the registry can't be reached, it is only deleted, and `logout` tells you.
- **In CI,** set `UIUXENGINE_TOKEN` as a secret. It works for `https://uiuxengine.com/api/r` only, and the CLI uses it before a saved sign-in.
- **A URL with a token in it is refused,** since `uiuxengine.lock.json` records where each block came from.

### Security

A block is source code your app runs. Install blocks only from registries you trust, as you would npm packages.

Before it writes anything, the CLI checks each item: its format and fields, that its hash matches its content, and that every file stays inside the block's folder. It installs no npm packages.
