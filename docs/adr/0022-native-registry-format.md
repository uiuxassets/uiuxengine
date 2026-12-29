# 0022: The Engine's own registry format

## Status

Accepted. `pnpm generate` writes items in format 3 and the JSON Schemas in `registry/schema/v3/`, the CLI and the MCP server read format 3 only, and tests check that the schemas and the CLI agree on structure and that a released schema never changes.

## Context

Items first took their shape from an existing format: fields named for it (`type`, `registryDependencies`, a `target` per file) at the top level, and everything the Engine needs nested in `meta`. The Engine already owned the behavior, with its own format number, validator, hash, lockfile and snapshots, but the format wasn't written down anywhere a registry host or another tool could read it.

The hash covered the whole item except `access`. A corrected description or a wider Engine range changed it, so under the rule that a new hash means a new version ([ADR 0017](0017-registry-items.md)) each needed a new item version though nothing a project installs had changed.

## Decision

- **Item format 3.** Every field is at the top level: `$schema` (optional), `itemFormat: 3`, `kind: "block"`, `name`, `id`, `version`, `title`, `description`, `engineRange`, `license`, `access`, `hash`, `dependencies` (npm packages), `requires` (other items, by name), `icons`, `definition` (the files exporting the contract and the design) and `files`. A file is `{ path, content }`, with `path` relative to the item's folder; `add` writes it to `<blocks>/<name>/<path>`. The index, `registry.json`, has `$schema`, `name`, `homepage` and `items`, each item without `$schema` and file contents.
- **The hash covers what a project installs.** It is the SHA-256, as lowercase hex, of the UTF-8 JSON of `kind`, `name`, `id`, `version`, `license`, `dependencies`, `requires`, `icons`, `definition` and `files` (`path` and `content`), with keys, lists and files (by path) sorted by UTF-16 code unit and no whitespace. It leaves out `$schema`, `itemFormat`, `title`, `description`, `engineRange` and `access`, so metadata can be corrected without a new version. The [registry format guide](../../apps/site/content/docs/registry.md) specifies it with a test vector, which a test checks.
- **Items are closed.** The schemas and the CLI refuse a field they don't know, in an item, an index, an entry, `definition` and a file, so a misspelled or outdated key is an error instead of a silent loss. Any new field therefore raises `itemFormat`. There is no field for extensions until something needs one.
- **Ids are the manifest's.** `id` follows `COMPONENT_ID_PATTERN` ([ADR 0053](0053-one-brand-prefix.md)), so an id an item passes with can't fail later, when the project generates.
- **`engineRange` states tested compatibility.** An item declares only Engine versions it has been run with. Widening the range after testing doesn't change the hash.
- **Two layers of validation.** Structure: fields, types, values, patterns (names, ids, packages, icon ids, plain paths of at most 200 characters) and lists without duplicates. The JSON Schemas and the CLI both check it, from the same patterns, and a test runs a table of faults through both. Meaning, which a schema can't express, is the CLI's alone: `engineRange` parses as a range, no two files share a destination ignoring case, `definition` names shipped files, and the hash matches. `add` also checks that every destination is inside the item's folder.
- **Three numbers, three meanings.** `itemFormat` is the file's format and goes up when a reader of the previous format would misread or refuse the new one. `version` is the item's and goes up when its hash changes. `engineRange` is the Engine versions it works with. The CLI reads one format and names both when an item is in another: "it is in item format 2; this CLI reads item format 3".
- **Published, immutable schemas.** `@uiuxengine/cli` exports `registryItemSchema` and `registryIndexSchema`, JSON Schema 2020-12 data. `pnpm generate` writes them to `registry/schema/v<itemFormat>/`, and the site serves that folder at `https://uiuxengine.com/schema/`. A released schema never changes: a test compares each with its copy at every release tag, and the live check stops a deploy that would serve a different one. A new format gets a new folder. A schema a snapshot names is kept forever ([ADR 0009](0009-version-policy.md)).
- **Upgrades follow the content.** The MCP server reports `upgradeAvailable` when the registry's hash differs from the lockfile's, which now means the installable content differs.
- **One format per CLI.** Each CLI installs from its own release's snapshot, so it only needs the format of that release. Snapshots stay in the format they were released in.
- **Hashes compare while the hashed fields are the same.** ADR 0017's rule, that a new hash means a new version, holds between formats that hash the same fields, as formats 2 and 3 do. A test compares every item with the latest snapshot in such a format, and fails when there is none.

`access` stays registry metadata, as ADR 0017 decided: no definition, manifest, CSS or Figma node sees it, and the hash leaves it out.

## Consequences

- Anyone can host a registry, and any tool can validate one with a JSON Schema validator, without reading the CLI's code.
- A registry can correct a title or description, widen a tested Engine range or change access without publishing a new item version.
- Raising `itemFormat` for a new field costs little for free blocks, since each CLI reads its own release's snapshot. A third-party registry publishes its items again.
- A format change means a new `itemFormat`, a new schema folder and a changelog entry.
- A Pro item version never changes once it is published. From the first Pro item on, a CLI that raises `itemFormat` must therefore also read the formats those items are in. No such reader exists yet, because there are no such items.
