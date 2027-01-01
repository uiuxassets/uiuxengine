# 0039: Project token overrides

## Status

Accepted for 0.5.0. It is stage 2 of Milestone 7 ([ADR 0038](0038-reference-application.md)). [ADR 0053](0053-one-brand-prefix.md) replaces the variable names: a project's primitives are `--{namespace}-…`, and the file is `uiuxengine.tokens.json`.

## Context

A project can't change the Engine's colors, theme or density in a way that reaches every environment. `mergeDefinitionSets` rejects a second `color-mode`, `theme` or `density` collection, and `EngineConfig` has no token field. The only option is overriding CSS variables, which never reaches the manifest, so Figma, agents and the MCP server keep seeing the Engine's defaults.

The site's token pages show what a project would want to change and what each change would reach. They need a file format to write to, and `uiuxengine generate` needs one to read, and the two must give the same result.

## Decision

### The file

A project names one JSON file in `uiuxengine.config.ts`, as `tokens: "uiuxengine.tokens.json"`:

```json
{
  "$schema": "https://uiuxengine.com/schema/tokens-v3/token-overrides.json",
  "tokenOverridesVersion": 3,
  "engineVersion": "0.11.0",
  "namespace": "acme",
  "primitives": {
    "acme": {
      "brand": {
        "600": {
          "$type": "color",
          "$value": {
            "colorSpace": "srgb",
            "components": [0.3569, 0.2392, 0.9608],
            "alpha": 1,
            "hex": "#5b3df5"
          }
        }
      }
    }
  },
  "overrides": {
    "color-mode": {
      "light": {
        "color": {
          "action": { "primary": { "bg": { "$type": "color", "$value": "{acme.brand.600}" } } }
        }
      }
    },
    "density": {
      "compact": {
        "control": { "height": { "md": { "$type": "dimension", "$value": "{size.28}" } } }
      }
    }
  }
}
```

- **The envelope.** `tokenOverridesVersion` is the version of the file's format, under the rules of [ADR 0009](0009-version-policy.md). The check refuses any other version, and any field it doesn't know. `engineVersion` is the Engine version the file was written for, which the check compares with the installed one. `namespace` follows the definition-set rule (`NAMESPACE_PATTERN`). `$schema` is optional.
- **DTCG inside.** `primitives`, and each mode section of `overrides`, is a DTCG group shaped like the files `emitDtcgFiles` writes, with `$type`, `$value`, `{alias}`, `$description` and `$extensions.uiuxengine.key`. Values use the same objects: a color is `{colorSpace: "srgb", components, alpha, hex}`, a dimension is `{value, unit: "px"}`, and a duration is `{value, unit: "ms"}`. The file as a whole isn't a DTCG theming document. If DTCG's work on themes and modes becomes the standard, an adapter can read and write it.
- **A JSON Schema per version.** `@uiuxengine/tokens` exports `tokenOverridesSchema`, and `pnpm generate` writes it to `registry/schema/tokens-v3/token-overrides.json`, which the site serves at `/schema/tokens-v3/`. The number in the folder is `tokenOverridesVersion`, so a later version gets a folder of its own, apart from the item format's `v<n>` folders.

### Terms

The API, the CLI and the site's editor use the same words:

- **Default:** the Engine's value for a path and mode.
- **Override:** the project's alias for that path and mode.
- **Reference:** the primitive an override or a default points to.
- **Resolved value:** the literal at the end of the chain.
- **Dependents:** the tokens, composites and component parts a token reaches.

### What a file may change

- **Semantic tokens in `color-mode`, `theme` and `density`, in their existing modes.** `theme` has one, `default` ([ADR 0058](0058-color-mode-and-theme.md)). Each override is an alias of a primitive with the same `$type` as the Engine's token, never a literal.
- **Engine primitives are read-only.** Changing `palette.blue.600` would change what an Engine primitive means and the Engine's own Figma variables. A project adds its own primitive instead.
- **Deferred:** composites in `styles`, new modes, and other sets' collections. Each needs its own rules, such as a typography override's fields or a mode Figma doesn't have yet.

### Project primitives

- **Literal colors, dimensions and durations.** Colors go through `parseHex`: sRGB, with alpha, and the components must match the hex. Dimensions are px and durations are ms, and neither can be negative. Primitives never alias, so a file has no cycles by construction, and the merged collections are resolved again anyway.
- **Under the namespace.** `primitives` has one group, named after the namespace, so every path starts with `<namespace>.`. A namespace that is the first segment of a system token path (`palette`, `color`, `size` and the others) or `uiux` is rejected, and so is any path that already exists in any collection, including those of added sets.
- **A collection the project owns.** The primitives become a single-mode collection with the id `<namespace>.primitives`, and its CSS variables start with the namespace (`--acme-brand-600`, [ADR 0053](0053-one-brand-prefix.md)). Figma treats any collection whose id is `primitives` or ends in `.primitives` as primitives: hidden from publishing, with no scopes.
- **Identity is the path.** A rename keeps `$extensions.uiuxengine.key` with the old path, as Engine tokens do ([ADR 0012](0012-rename-identity.md)), so the Figma variable is renamed instead of replaced.

### Checking, applying and emitting

`@uiuxengine/tokens` has one public API, which `uiuxengine generate` and the site both call, so what the site previews and what a project generates can't drift apart:

- **`checkTokenOverrides(file, {collections, records})`** returns the issues and warnings, and the file in canonical form when there are no issues. Every issue names the path in the file.
- **`applyTokenOverrides(collections, overrides)`** returns the collections with the overrides applied and the project's collection added.
- **`emitTokenOverridesCSS(collections, overrides)`** returns the CSS for the project's primitives and for each overridden path and mode. It uses the selectors `emitTokensCSS` uses, including the block for the system's dark mode, so loading it after the Engine's styles is enough.

The rules:

- **The installed Engine decides.** References and paths are checked against the installed Engine's tokens. A renamed path or reference is followed through the Engine's rename records (`renamedTokens`), and the check warns. A removed or unknown path is an issue, and `uiuxengine generate` fails. It fails closed rather than dropping an override.
- **Density.** Every `control.height.*` resolves to at least 20 px in every density, `MIN_CONTROL_HEIGHT` ([ADR 0066](0066-control-sizes-and-defaults.md)). The Engine's own tokens get the same test.
- **Contrast is a warning.** `contrastPairs` and `contrastRatio` are public, moved from the tokens tests. The check warns for each pair the overrides take below its minimum, 4.5 for text and 3 for strokes and indicators, in each color mode. Contrast depends on use, so it doesn't fail a build; the site's whole-site preview requires it.
- **Deterministic.** The merge order is fixed: Engine collections, then the sets' collections, then the project's primitives, then the overrides. The canonical form sorts every group, so two files that differ only in key order generate byte-identical CSS and manifests.

### What reaches other tools

- **The manifest is the merged one.** `buildManifest` takes the checked file, and an overridden token records the Engine's values for those modes as `defaults`. It's a new optional field, so `manifestVersion` stays 2. The MCP server reads the project manifest and needs no change.
- **Figma updates in place.** Overridden variables are updated by their Engine id, and the project's primitives become a new collection. An edit made in Figma since the last sync shows as a conflict, as it does today. Removing an override is an update back to the default. A removed primitive is reported as obsolete and left in place.

## Alternatives considered

- **A second `theme` collection from a definition set.** Two collections would then define one path. Figma would get a second variable for it, and the CSS order would decide which value wins.
- **Overriding primitives.** It's simpler to write, but it would change what an Engine primitive means everywhere, including the Engine's own Figma variables, and a project couldn't tell its colors from the Engine's.
- **Literal values in overrides.** That would make every override its own primitive, invisible in Figma's primitive collection and impossible to reuse. Typing a value in the editor creates a named project primitive instead.
- **A DTCG resolver document.** DTCG's work on themes and modes isn't final yet. The groups inside the file are DTCG, so an adapter can follow the standard.
- **Failing the build on contrast.** A pair's minimum depends on how a project uses it. A warning that names the pair is enough for `uiuxengine generate`, and the site applies the stricter gate where it matters.

## Compatibility

- **Additive.** `tokens` is optional in `uiuxengine.config.ts`, and a project without it generates exactly what it did. The new exports are listed in `scripts/api-surface.txt`.
- **The manifest.** A token may have `defaults`. `manifestVersion` stays 2, because a reader that ignores it reads the values the project uses.

## Consequences

- One file changes a project's colors, theme and density for React, the manifest, Figma and agents, and the site's editor writes it.
- A project's colors have names and a namespace, and they reach Figma as variables designers can see.
- A file written for an older Engine keeps working through renames and fails clearly on removals.
- Token paths still have no namespace of their own. Project primitives get one by convention, which the check enforces.
