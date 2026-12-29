# 0012: Identity across renames

## Status

Accepted. The Figma self-test passes with the rename revisions.

## Context

Names were identities:

- A token path was the CSS variable name, the Figma variable name and the Engine id stored on the variable.
- A Figma node id was the component id, the variant key and the part id: `uiux.button/variant=primary,size=md,state=default/label`. The variant key contains prop names and values.
- Figma component properties were matched by name (`label`, `showLabel`), and nodes referred to them by name.

Renaming any of them looked like a deletion plus a creation. The plugin created a new object and listed the old one as obsolete. Removing it would lose instance overrides in files that use the library, which Figma keys by node and property, and bindings to the deleted variable. Consumer CSS that set the old variable stopped working, and a spec with an old prop name was simply invalid.

## Options

1. **Names plus a rename log.** Names stay the ids. A list of `{ from, to }` records ships with the definitions, and the plugin re-keys objects before diffing. Readable, but identity then depends on replaying history: a file synced two versions ago needs both records in order, a swap of two names is ambiguous mid-replay, and a pruned record silently turns a rename back into delete-and-create.
2. **Opaque ids.** Every token, part, prop and value gets a generated id. Renames are free, but every definition carries noise, ids must be generated and reviewed, and diffs of definitions stop being readable.
3. **A key that defaults to the name.** Every item has an immutable key. It is the name until the first rename, when the definition declares the old name as its key. Nothing is generated, nothing changes for items that were never renamed, and identity never depends on history.

Option 3 is chosen.

## Decision

- **Keys.** Tokens, components, parts, props, enum values and slots have keys:

  | Item      | Where the key is declared                                                  | Default       |
  | --------- | -------------------------------------------------------------------------- | ------------- |
  | Token     | `$extensions.uiuxengine.key`, set with `withKey(token, key)` in every mode | its path      |
  | Component | contract `key`                                                             | contract `id` |
  | Prop      | `key` on the prop definition                                               | its name      |
  | Value     | `valueKeys: { current: key }` on the enum prop                             | the value     |
  | Slot      | `key` on the slot definition                                               | its name      |
  | Part      | `key` on the design node                                                   | its `id`      |

  Consumers keep using current names everywhere. Keys are unique per scope: tokens, components, the props and slots of a component (they share Figma's property namespace), the parts of a component, and the values of a prop. A new item that reuses a former name must declare its own key, and `createManifest` rejects duplicates.

- **Figma ids are built from keys.** Variable Engine ids are token keys, and aliases and bindings refer to them. Node ids use the component key, prop and value keys in the variant key, and part keys. A rename is then an ordinary update of a name in the three-way diff, with no separate rename step, and a manual edit made in Figma before the rename still shows as a conflict.
- **Properties are found by key.** Figma properties hold no plugin data, so each component set stores a map from key to Figma property name. Nodes refer to properties by key, so renaming a prop changes the set only. The plugin edits the property in place (`editComponentProperty`), which keeps its Figma id and with it every instance override. Renamed axes and values rewrite variant names. Renamed variables and properties first move to temporary names, so two can swap. A property that left the plan is deleted when the set itself is written.
- **Rename records are compatibility metadata only.** `{ kind, component?, prop?, from, to, since }`, or `removed: true` instead of `to`. Names are the ones consumers write: token paths, component ids ([ADR 0015](0015-canonical-identity.md)), part ids, prop, slot and value names. Records never affect Figma identity. They give:
  - CSS aliases: `--old: var(--new)` in every mode block of the target's collection, marked deprecated;
  - messages: `validateProps` and `validateSpec` report `"label" was renamed to "caption"` instead of an unknown prop;
  - chains resolve to the current name, and a record whose `from` is a live name is rejected. That makes a swap or a reused name impossible to describe with records, which is correct: an old name that means something else again can't be aliased.
- **The manifest** carries token keys (`key`, when it differs from the path) and the records (`records`). Contracts and designs carry their own keys.

## Lifecycle

- **The baseline** is `packages/components/identity.baseline.json`. `pnpm release version` writes it from `identityEntries` for each release.
- **`pnpm generate` compares the current identities with the baseline** and fails when a key disappears without a removal record, or a name changes without a rename record (`checkIdentity`). Things inside a removed component or prop are covered by that removal. So an identity never changes by accident.
- **Until there are outside users, a rename needs no key and no record** ([ADR 0009](0009-version-policy.md)). Delete the baseline, and the next release writes a new one, in which every key equals its name. Figma files are created again.
- **From the first outside users on, keys never change,** and a record stays for a deprecation window of at least one minor release.
- The guard is tested with fixture revisions as baselines, so its cases don't depend on real renames.

## Consequences

- Renaming is cheap for Figma users: objects, bindings and overrides survive, and the plugin needs no history. A file two versions behind syncs straight to the current version.
- Renames stay visible for code users through aliases and messages, and they stay breaking changes under [ADR 0009](0009-version-policy.md), because TypeScript props change.
- A swap of two names or a reused former name works for Figma but can't be described to code consumers. After a release it needs a removal and a new key instead.
- Tests: planner tests over three fixture revisions (a chained rename, a file synced two renames ago, a reused former name, a swap of two token names, a second sync that does nothing, a manual edit made before the rename that stays a conflict), and the same against Figma in the self-test, which also checks that a placed instance keeps its override under the renamed property. The token rename runs on a scratch collection the self-test creates and removes, so the Engine's own variables are never touched.
- This is a precondition for [ADR 0011](0011-state-model.md), which renames the Button's `state` variant property.
