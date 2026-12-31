# Distribution

Status: **Implemented** and published. Releases follow [RELEASING.md](RELEASING.md); publishing requires explicit approval.

## Two channels

| Channel               | Contents                                                                              | Why                                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| npm (`@uiuxengine/*`) | Tokens, core, component definitions, React components, CLI, MCP server, Figma planner | Foundational components must stay identical to their contract and Figma representation. Customization happens through tokens. |
| Source registry       | Blocks, later workspaces and templates                                                | Compositions are meant to be owned and edited. They import the npm components.                                                |

Copying foundational components into projects (`add button`) would break contract and Figma parity, so it is not the default. An explicit "eject" may be offered later. See [ADR 0007](adr/0007-npm-for-components-registry-for-compositions.md).

## Registry

A registry is a folder of JSON files, served from disk or over HTTP. This repo's is `registry/generated/`, written by `pnpm generate` from `registry/blocks/` ([ADR 0017](adr/0017-registry-items.md)):

- `<name>.json`: one item per block, with its files' contents.
- `registry.json`: the index, every item without file contents.
- `blocks.css` and `uiuxengine.manifest.json`: the CSS and manifest of the Engine with every block, for tools in this repo.
- `agents.json` and `llms.txt`: what agents need to know about every definition, so they can see a block before a project installs it ([ADR 0018](adr/0018-agent-access.md)).

Items are in item format 3, the Engine's own ([ADR 0022](adr/0022-native-registry-format.md)): the definition id, version, Engine range, license, access, content hash, npm packages, required items, icons, definition files and the files with their content, all at the top level. The hash covers only what a project installs, so metadata such as the description or the Engine range can be corrected without a new version. The JSON Schemas, `registry-item.json` and `registry.json`, are exported by `@uiuxengine/cli` and written by `pnpm generate` to `registry/schema/v3/`. A reader refuses fields it doesn't know. A released schema never changes. The [registry format guide](../apps/site/content/docs/registry.md) specifies the fields, the hash and the validation.

Free and Pro items share the format, and access never changes an id, class, hash or Figma node. Enforcing access is a registry server's job, and downloaded files work offline.

### Hosted registry and snapshots

uiuxengine.com serves the registry ([ADR 0021](adr/0021-site.md)):

- `https://uiuxengine.com/r/v/<version>/`: the registry of each release, copied from `registry/releases/<version>/`, which `pnpm release version` writes with a `hashes.json` of its files. A snapshot never changes; tests compare it with its hashes and its release tag, and a deploy stops if the site serves different hashes for a released version ([ADR 0020](adr/0020-registry-snapshots.md)).
- `https://uiuxengine.com/r/`: the latest release, for browsing and agents.
- `https://uiuxengine.com/schema/v<itemFormat>/`: the JSON Schemas of each item format, copied from `registry/schema/`. The live check stops a deploy that would serve a released schema with other content.
- `https://uiuxengine.com/llms.txt`: the latest registry's `llms.txt` and the site's guides.

Snapshots hold free items only. Pro items will come from their own registry ([COMMERCIAL.md](COMMERCIAL.md)).

## Engine CLI

`@uiuxengine/cli` installs blocks into a project and generates the project's CSS and manifest. Its command is `uiuxengine`; outside a project that has it installed, run it as `npx @uiuxengine/cli`. It installs no npm packages and reports the ones a block imports that the project lacks.

```sh
npx @uiuxengine/cli add empty-state
npx @uiuxengine/cli add empty-state --registry ../uiuxengine/registry/generated
npx @uiuxengine/cli upgrade empty-state
npx @uiuxengine/cli generate
npx @uiuxengine/cli generate --check
npx @uiuxengine/cli figma
npx @uiuxengine/cli figma --serve
npx @uiuxengine/cli login
npx @uiuxengine/cli logout
```

- **`add <item>`** copies the item's files into the blocks folder and records them in `uiuxengine.lock.json`. `<item>` is a name in the registry, a path to an item file, or a URL. Without `--registry` or `registry` in `uiuxengine.config.ts`, it reads `https://uiuxengine.com/r/v/<version>`, the snapshot of the project's `@uiuxengine/core` version. It refuses an item that is installed, one whose format or Engine range doesn't fit the project, and files that exist with other content.
- **`upgrade <item>`** reads the new version from `--registry`, or else `registry` in the config, or else the item's recorded source. So a project that sets `registry` passes `--registry` to upgrade an item from another one. Items installed from uiuxengine.com move to the snapshot of the project's Engine version, so upgrading a block is: update the Engine packages, then `upgrade`. It exits with 1 while conflicts remain. When the registry offers an older version than the installed one, it changes nothing and says so, unless `--allow-older` is passed ([ADR 0060](adr/0060-older-and-withdrawn-versions.md)).
- **`generate`** writes `uiuxengine.manifest.json` and `uiuxengine.css` to the output folder, from the Engine set, the installed blocks as the project's files now define them, and the project's own sets. `--check` writes nothing and fails when the files are stale. The Engine's own CSS stays in `@uiuxengine/react/styles.css`.
- **`figma`** writes `uiuxengine.figma.json`, the project's manifest with the SVG of every icon it uses, which a Figma plugin imports without a network. `--serve` serves the same to the plugin on `localhost:5174` and follows edits. Either way the plugin syncs the project's own definitions and installed blocks, not just the Engine's ([Figma](../apps/site/content/docs/figma.md)). The official plugin comes with Pro ([ADR 0051](adr/0051-license-and-commercial-boundaries.md#figma)), and the bundle's format is read by the Figma planner, `@uiuxengine/figma`.
- **`login [registry]`** and **`logout [registry]`** sign in to a registry that asks for it, by default `https://uiuxengine.com/api/r` ([below](#signing-in-to-a-registry)).

An upgrade compares three states of each file: its hash in the lockfile, the file now, and the new item.

| You edited it | The item changed it | Result                                              |
| ------------- | ------------------- | --------------------------------------------------- |
| no            | yes                 | `updated`                                           |
| yes           | no                  | `kept`: your edit stays                             |
| yes           | yes                 | `conflict`: left alone, unless `--overwrite <file>` |
| no            | removed it          | `removed`                                           |
| yes           | removed it          | `kept`, and no longer tracked                       |

The lockfile records new hashes only for files the upgrade wrote, so a conflict stays a conflict until it is resolved.

### Signing in to a registry

Any registry can ask for a credential by publishing an `auth.json` ([ADR 0055](adr/0055-registry-credentials.md)); the [registry format guide](../apps/site/content/docs/registry.md#sign-in) specifies it.

- **`login`** prints a page and a code, opens the page unless `--no-browser` is passed, and saves the registry's token once the person approves. Logging in again replaces the token.
- **The token is kept** in `credentials.json` in the user's configuration folder, never in the project, and only its owner can read it.
- **It is sent only by `add` and `upgrade`,** and only to URLs below the registry's base URL. A redirect that leaves the base fails. The MCP server never reads or sends it.
- **`UIUXENGINE_TOKEN`** is used instead of the file, for `https://uiuxengine.com/api/r/` only, which is how CI signs in.
- **`logout`** revokes the token and deletes it. When revoking fails, it still deletes it and says so.
- **The lockfile** never holds a credential: `add` and `upgrade` refuse a URL that carries one.

### `uiuxengine.config.ts`

```ts
import { defineConfig } from "@uiuxengine/cli";
import { acme } from "./src/acme/index.ts";

export default defineConfig({
  blocks: "src/blocks", // where add puts blocks
  output: "src/uiuxengine", // where generate writes
  registry: "http://localhost:4400/r", // instead of uiuxengine.com, for add and upgrade
  sets: [acme], // the project's own definitions, in their own namespace
  tokens: "uiuxengine.tokens.json", // the project's token overrides
});
```

Every field is optional. `tokens` names a token override file ([ADR 0039](adr/0039-project-token-overrides.md)). `uiuxengine generate` checks it against the installed Engine and fails on any issue, prints its warnings, such as text below AA contrast, and applies it to the CSS and the manifest, so the MCP server and the Figma plugin see the project's values too. Its JSON Schema is at `/schema/tokens-v3/token-overrides.json` on uiuxengine.com. Installed blocks come from the lockfile, not the config. Block files import each other with `.ts` extensions, so the project's TypeScript needs `allowImportingTsExtensions` or `rewriteRelativeImportExtensions`.

### `uiuxengine.lock.json`

```json
{
  "lockVersion": 2,
  "items": {
    "uiux.empty-state": {
      "name": "empty-state",
      "version": "0.2.0",
      "hash": "0306a0…",
      "source": "https://uiuxengine.com/r/v/0.11.1/empty-state.json",
      "engineVersion": "0.11.1",
      "contract": "src/blocks/empty-state/empty-state.contract.ts",
      "design": "src/blocks/empty-state/empty-state.design.ts",
      "files": { "src/blocks/empty-state/empty-state.tsx": "3f0c…" }
    }
  }
}
```

Items are keyed by definition id. `source` is where the item came from, and `engineVersion` the project's Engine version when the files were written. `lockVersion` is the file's format, and the CLI refuses another one, or a field it doesn't know ([ADR 0009](adr/0009-version-policy.md)).

## Agents

`@uiuxengine/mcp` is a read-only MCP server over stdio. Coding agents add it to their MCP config:

```json
{ "mcpServers": { "uiuxengine": { "command": "npx", "args": ["@uiuxengine/mcp", "--cwd", "."] } } }
```

It lists the project's definitions as `installed` and the registry's other items as `available`, returns any definition's schema, example spec and install command, reports edited files and upgrades, and validates specs against what is installed. A registry may have a `catalogue.json`, which describes definitions another registry serves; uiuxengine.com lists Pro blocks there ([ADR 0059](adr/0059-pro-items-on-the-site.md)). It never writes a file or installs anything; agents run the CLI commands it returns ([ADR 0018](adr/0018-agent-access.md)). It reads a registry only when the project names one, in `uiuxengine.config.ts` or with `--registry`, so it makes no network request by default ([ADR 0020](adr/0020-registry-snapshots.md)).

## Checked outside the workspace

`pnpm block:check`, run in CI after `pnpm build` and by `pnpm release publish` on the tarballs it is about to publish, packs every package and proves the Empty State in a new project built from the tarballs. After a release, `node scripts/block-check.ts --published <version>` does the same with the packages from npm and the snapshot on uiuxengine.com, with nothing from this repository:

- an item for another Engine version is refused, and writes nothing;
- `uiuxengine add` installs it, and a duplicate id or a component outside its set's namespace fails `uiuxengine generate`, while same-named components in two namespaces get distinct classes;
- two runs of `uiuxengine generate` write the same bytes, `--check` passes, and the project's own component is in the manifest and CSS;
- the installed block, the project's component and an app typecheck, bundle and render, directly and from specs by full id, and an unknown id renders nothing;
- the MCP server reports what is installed, and `uiuxengine figma` writes a bundle with the project's components and icons;
- an upgrade over edited files updates the untouched file, keeps an edit, reports a conflict, and records new hashes only for what it wrote;
- a token override file with a project primitive generates the same bytes twice, the manifest resolves every overridden token to what the site's token editor shows, the CSS covers every mode including the system's dark mode, a Figma plan against a file synced with the Engine updates only the overridden variables and adds only the project's collection, with nothing left after an apply, and the editor exports the file it imports unchanged.

## Versioning

- Packages follow semver and are released together at one version ([ADR 0009](adr/0009-version-policy.md)).
- Contracts carry their own `version`. Figma components store the version and hash they were synced from.
- Registry items declare the Engine versions they work with as `engineRange`, and the CLI refuses items outside it. Each release's registry is a snapshot that never changes.
- `itemFormat` is the format of an item file, and each format has its own schema folder. The CLI reads one format and names both when an item is in another ([ADR 0022](adr/0022-native-registry-format.md)).
- UI/UX Icons keeps its own release cycle. Engine declares a compatible range of `@uiuxicons/*`.
