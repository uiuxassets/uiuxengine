# Changelog

The six published packages share one version ([ADR 0009](docs/adr/0009-version-policy.md)). Before 1.0, a minor version may break things and a patch doesn't. Each release has a registry snapshot at `https://uiuxengine.com/r/v/<version>/` that never changes ([ADR 0020](docs/adr/0020-registry-snapshots.md)).

## 0.3.0

The interaction foundation: component state, typed events, keyed collections, part semantics, overlays and runtime state, with Select and Option as the components that prove it ([ADR 0023](docs/adr/0023-interaction-architecture.md) to [ADR 0029](docs/adr/0029-figma-variant-budget.md)).

Breaking changes:

- **Manifest version 2.** Manifests describe component state, overlays and scrolling, which a 0.2.0 Figma plugin would misread, so it refuses them and says so. Update the plugin before syncing a 0.3.0 manifest.
- **Spec version 2.** A spec node may have a `key` and initial `state`, such as `{ "component": "select", "key": "period", "state": { "value": "month" } }`. A 0.2.0 validator rejects both. Every version 1 spec is still valid. The spec schema's id is `urn:uiuxengine:spec@2`.
- **Actions without a payload refuse one.** An action used to receive whatever was dispatched to it. Now it declares a `payload` schema, every dispatch is validated against it whatever its source, and an action without a schema returns `invalid_payload` for any payload. A host that dispatches payloads adds a schema, for example `payload: { value: prop.text({ nullable: true }) }`.
- **`RuntimeDescription` lists events as objects.** A component's `events` were names. They are now `{ name, description, payload }`, so `events.map((event) => event.name)` gives the old list.
- **Button's Figma set has 72 variants instead of 120.** `focus` is a BOOLEAN property that shows the ring, no longer a VARIANT. The next sync migrates a set made by 0.2.0 in place and lists the migration in the preview: unfocused variants keep their layers, instances of focused variants in the same file move to the unfocused variant with `focus` on, and the 48 focused variants are removed. Instances in other files that use a published library keep their last appearance until they are swapped, so publish the library again after syncing.

New:

- `@uiuxengine/components` and `@uiuxengine/react`: `Select` and `Option`. A Select is a combobox button with a listbox in the top layer, controlled or uncontrolled (`value`, `defaultValue`, `onValueChange`, and `open`, `defaultOpen`, `onOpenChange`). It follows the select-only combobox keyboard pattern, where Tab closes the list without choosing, and has typeahead. It's named by `accessibleLabel`, a `<label for>` or `aria-labelledby`, and takes part in forms with `name`, `required` and reset. Focus stays on the trigger. A submission blocked by an empty required Select focuses its trigger, and the browser's own message doesn't show, so the host shows one with `invalid` and `aria-describedby`. Select hasn't been tested with NVDA yet.
- `@uiuxengine/core`: contract `state`, event payloads, item descriptors, `keyOf` constraints and part semantics, and in designs, state dimensions, overlays, scrolling and text that shows the selected item. Collections, selection, navigation, typeahead and the keyboard contracts are pure functions, `createCollection`, `selectItem`, `moveActive`, `typeahead`, `selectKeyAction` and the rest, which run without a DOM.
- `@uiuxengine/react`: `renderParts` takes part bindings for elements, attributes, handlers and refs, and keys slot items by their item key. An Empty State installed from 0.1.0 or 0.2.0 renders as before.
- Runtime: the spec renderer holds each node's state by its identity, keeps it across spec replacement and disposes it when the node goes. `validateSpec` checks that an event's payload fits the action it's bound to. `maxNodes` defaults to 500, up from 100, and counts options.
- Agents: `describeRuntime`, the agent index, `llms.txt` and the MCP server list each component's events with their payloads and the state a spec may set.
- `@uiuxengine/tokens`: `color.item.bg-active`, `color.item.indicator`, `color.invalid.border` and `shadow.overlay`. `color.border.strong` is darker, `palette.neutral.500` in both themes, so a control's boundary has 3:1 contrast.
- The Figma plugin draws overlays as absolute layers against their anchors, and scrolling frames with a maximum height.
- Browser support: the current Chrome, Edge, Firefox and Safari. The Engine uses a feature once it's Baseline newly available and ships no polyfills. The newest it relies on are CSS anchor positioning, Baseline since January 2026, and the `source` option of `showPopover()`. Without anchor positioning a Select's list opens centred.

## 0.2.0

The registry has its own format, item format 2, with JSON Schemas at `https://uiuxengine.com/schema/v2/`.

- Breaking: the CLI and the MCP server read item format 2 only, so they no longer read the 0.1.0 registry. In format 2 every field is at the top level, file paths are relative to the block's folder, and the content hash covers only what a project installs. The registry format guide at `https://uiuxengine.com/docs/registry/` specifies the fields, the hash and the validation.
- `@uiuxengine/cli` exports the schemas as `registryItemSchema` and `registryIndexSchema`, and the checks it runs on every item as `checkItem` and `checkIndex`.
- The Empty State is unchanged and stays 0.1.0. After updating the packages, `npx @uiuxengine/cli upgrade empty-state` records its new hash and leaves its files alone.

## 0.1.0

The first public preview. The architecture is proven with one component and one block. APIs may change in any minor version before 1.0.

- `@uiuxengine/tokens`: design tokens with light and dark themes and compact, standard and comfortable density, as CSS variables and DTCG files.
- `@uiuxengine/core`: serializable component contracts and design definitions, the manifest, spec validation, and CSS generated from designs.
- `@uiuxengine/components`: the Button, its generated CSS and the Engine's `engine.manifest.json`.
- `@uiuxengine/react`: the React Button with UI/UX Icons, and `SpecRenderer` for validated declarative specs.
- `@uiuxengine/cli`: `add` and `upgrade` blocks from a registry with a lockfile that keeps your edits, `generate` a project's CSS and manifest, and `figma` to sync a project into Figma.
- `@uiuxengine/mcp`: a read-only MCP server that shows coding agents a project's definitions and the registry's blocks, and validates specs.
- The registry at `https://uiuxengine.com/r/` with one block, the Empty State.
