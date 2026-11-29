# 0022: The Engine's own registry format

## Status

Accepted. `pnpm generate` writes items in format 2 and the JSON Schemas in `registry/schema/v2/`, the CLI and the MCP server read format 2 only, and tests check that the schemas and the CLI agree on structure and that a released schema never changes.

## Context

[ADR 0017](0017-registry-items.md) shaped items after an existing format: fields named for it (`type`, `registryDependencies`, a `target` per file) at the top level, and everything the Engine needs nested in `meta`. The Engine already owned the behavior, with its own format number, validator, hash, lockfile and snapshots, but the format wasn't written down anywhere a registry host or another tool could read it.

The hash covered the whole item except `access`. A corrected description or a wider Engine range changed it, so under ADR 0017's rule each needed a new item version though nothing a project installs had changed.

Nobody installs from the 0.1.0 registry yet ([ADR 0009](0009-version-policy.md)), so this is the cheapest moment to change the format.

## Decision

- **Item format 2.** Every field is at the top level: `$schema` (optional), `itemFormat: 2`, `kind: "block"`, `name`, `id`, `version`, `title`, `description`, `engine`, `license`, `access`, `hash`, `dependencies` (npm packages), `requires` (other items, by name), `icons`, `definition` (the files exporting the contract and the design) and `files`. A file is `{ path, content }`, with `path` relative to the item's folder; `add` writes it to `<blocks>/<name>/<path>`. The index, `registry.json`, has `$schema`, `name`, `homepage` and `items`, each item without `$schema` and file contents.
- **The hash covers what a project installs.** It is the SHA-256, as lowercase hex, of the UTF-8 JSON of `kind`, `name`, `id`, `version`, `license`, `dependencies`, `requires`, `icons`, `definition` and `files` (`path` and `content`), with keys, lists and files (by path) sorted by UTF-16 code unit and no whitespace. It leaves out `$schema`, `itemFormat`, `title`, `description`, `engine` and `access`, so metadata can be corrected without a new version. The [registry format guide](../../apps/site/content/docs/registry.md) specifies it with a test vector, which a test checks.
- **`engine` states tested compatibility.** An item declares only Engine versions it has been run with. Widening the range after testing doesn't change the hash.
- **Two layers of validation.** Structure: fields, types, values, patterns (names, ids, packages, icon ids, plain paths of at most 200 characters) and lists without duplicates. The JSON Schemas and the CLI both check it, from the same patterns, and a test runs a table of faults through both. Meaning, which a schema can't express, is the CLI's alone: `engine` parses as a range, no two files share a destination ignoring case, `definition` names shipped files, and the hash matches. `add` also checks that every destination is inside the item's folder.
- **Three numbers, three meanings.** `itemFormat` is the file's format and goes up when a reader of the previous format would misread the new one. `version` is the item's and goes up when its hash changes. `engine` is the Engine range. The CLI reads one format and names both when an item is in another: "it is in item format 1; this CLI reads item format 2".
- **Published, immutable schemas.** `@uiuxengine/cli` exports `registryItemSchema` and `registryIndexSchema`, JSON Schema 2020-12 data. `pnpm generate` writes them to `registry/schema/v<itemFormat>/`, and the site serves that folder at `https://uiuxengine.com/schema/`. A released schema never changes: a test compares each with its copy at every release tag, and the live check stops a deploy that would serve a different one. A new format gets a new folder; the old ones stay.
- **Upgrades follow the content.** The MCP server reports `upgradeAvailable` when the registry's hash differs from the lockfile's, which now means the installable content differs.
- **No compatibility reader.** CLI 0.2.0 reads format 2 only. `registry/releases/0.1.0/` and `/r/v/0.1.0/` stay as released, in format 1.
- **Hashes compare within one format.** ADR 0017's rule, that a new hash means a new version, holds between items of the same format. Format 2 hashes different fields, so every hash changed once without any content changing. The Empty State's files, packages, icons, license and definition files are byte for byte those of 0.1.0, so it stays 0.1.0. A test checks the rule against the latest snapshot in the same format.

`access` stays registry metadata, as ADR 0017 decided: no definition, manifest, CSS or Figma node sees it, and the hash leaves it out.

## Consequences

- Anyone can host a registry, and any tool can validate one with a JSON Schema validator, without reading the CLI's code.
- A registry can correct a title or description, widen a tested Engine range or change access without publishing a new item version.
- Projects on 0.1.0 update the packages and run `upgrade`: the lockfile format is unchanged, and an item whose files are unchanged only records its new hash.
- A future format change means a new `itemFormat`, a new schema folder and a changelog entry. Whether it gets a compatibility reader depends on who uses the old format then.
