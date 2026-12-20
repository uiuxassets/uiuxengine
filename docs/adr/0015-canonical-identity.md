# 0015: Canonical identity and definition sets

## Status

Accepted. Core, React and planner tests cover it, and the fixtures build as a separate set on public entry points only. [ADR 0053](0053-one-brand-prefix.md) replaces the class rule and the id grammar: namespaces are one word, ids have two segments, and a class is `uiux-{name}` for the Engine and `{namespace}-{name}` otherwise.

## Context

The Engine assumed one source of components:

- The CSS class came from the contract's name: `ue-${kebab(name)}`. Two definitions named `card` in different namespaces got the same class.
- A spec's `component` was the bare name, so a second package with a `button` would make every existing spec ambiguous.
- Rename records scoped props and parts by component name.
- `buildManifest` took one flat list of components and collections, and `SpecRenderer` and `describeRuntime` rendered only the Engine's own React components.

Blocks, other packages, a project's own components and Pro blocks later all add definitions next to the Engine's. Each of them needs an identity that can't collide, and the Engine must not care who publishes a definition or whether it is free.

## Decision

- **The full id is the identity.** `engine.button`, `fixture.card`, `acme.data-grid`: a namespace segment, then one or more lowercase, kebab-case segments (`COMPONENT_ID_PATTERN`). The manifest, specs, CSS generation, Figma node ids, rename records, the registry and the lockfile all use it. `contract.name` is a display name for the React component and the Figma component set, nothing more.
- **Short names are aliases, for the Engine only.** A spec may write `button` for `engine.button` (`resolveComponentId`). No other namespace has aliases, so adding a set can never make an existing spec ambiguous. Aliases are resolved on input and never stored: validated specs, the spec JSON Schema and `describeRuntime` carry full ids, and `describeRuntime` lists an Engine component's alias next to its id.
- **Classes map one to one from ids.** `engine.<name>` keeps `ue-<name>`. Every other id becomes `ue-` plus its segments joined by `_`: `acme.data-grid` is `ue-acme_data-grid` (`componentClass`). Ids can't contain `_`, so a class with no `_` comes only from `engine.<name>`, and any other class splits back into exactly one id. Hyphens alone couldn't do this, because segments contain them: `acme.button-x` and `acme-button.x` would both become `ue-acme-button-x`. A test generates classes for ids built to collide, and `createManifest` still rejects two components with the same class.
- **Definition sets.** A set is `{ namespace, components, collections?, records? }`: components from one publisher, the token collections they add, and records for their own renames. The Engine's components are the `engine` set (`engineSet`), and each block is a set of one. Sets may share a namespace: the Engine's components, its free blocks and its Pro blocks are all `engine`, so moving a block between tiers never changes its id. `mergeDefinitionSets` rejects a component or a rename record outside the set's namespace, and a collection two sets define. `createManifest` then rejects duplicate ids and classes, and an instance of a component no set provides, with the component and node in the message. Each manifest component carries its `namespace`.
- **`buildManifest({ sets })`** builds the Engine set plus the given sets. `engine` replaces the Engine set, for tests of the Engine's own changes.
- **Host components.** `SpecRenderer` and `describeRuntime` take a `components` list of `defineReactComponent` entries, added to the Engine's and keyed by id. Two entries with one id throw (`componentsById`).
- **Who publishes isn't access.** The namespace says who publishes a definition. Whether it is free or paid is distribution metadata outside definitions and the manifest ([ADR 0017](0017-registry-items.md)), so changing it can't change an id, a class or a Figma node.
- **Public extension only.** `@uiuxengine/fixtures` stands in for another package's set. It imports only entry points listed in its dependencies' `exports`, and `scripts/boundaries.test.ts` checks that. Blocks and Pro use the same entry points.

## Consequences

- The Button's CSS, Figma ids and specs are unchanged: its class is still `ue-button`, and `component: "button"` still validates.
- Fixture classes change from `ue-card` to `ue-fixture_card`. Specs for non-Engine components must use full ids.
- Records of component renames name ids: `{ kind: "component", from: "fixture.chip", to: "fixture.tag" }`.
- A project's `uiuxengine.config.ts` lists sets, and a block is a set of one ([ADR 0016](0016-blocks.md)).
