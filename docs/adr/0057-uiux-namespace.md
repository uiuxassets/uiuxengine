# 0057: `uiux` is the brand's namespace

## Status

Accepted. The names of keys and format numbers ship in 0.10.0.

## Context

A namespace says who publishes a definition, and becomes its CSS prefix: `acme.notice` has the class `acme-notice` ([ADR 0015](0015-canonical-identity.md), [ADR 0053](0053-one-brand-prefix.md)). The Engine's own components were the exception. Their ids said `engine` and their classes said `uiux`, so the class rule had a special case, both words had to be reserved, and `engine.button` named the product a component ships with, not its publisher.

UI/UX has more than one product. If each had its own namespace, a component that moves between products would change identity in every spec, lockfile and Figma file, and a page would show several names for one publisher.

## Decision

### Two words

- **`uiux` is the brand.** It is the namespace of every official definition, and the prefix of every official class, variable and data attribute.
- **`uiux<product>` is a product.** It names what someone installs, runs or visits: npm scopes, project files, commands, repositories and domains, such as `@uiuxengine/cli`, `uiuxengine.config.ts` and uiuxicons.com.

A project uses its own namespace for its definitions and tokens.

### Names outside our files, and keys inside them

1. **A name that shares a space with names we don't control carries the brand or the product.** `uiux` is for definitions, classes, variables and attributes. `uiuxengine` is for packages, commands, project files, environment variables, URNs and Figma plugin data.
2. **A key inside our own file is a plain word that says what the value means.** The file already says whose it is, so a key doesn't repeat it.
3. **`engineVersion` is one exact Engine version, recorded. `engineRange` is the Engine versions something works with, and a reader enforces it.** No key ever means both. The manifest, the agent index, the lockfile and token override files record an `engineVersion`; a registry item has an `engineRange`, which `add` and `upgrade` check.
4. **A format number is named after its file:** `manifestVersion`, `lockVersion`, `agentIndexVersion`, `figmaBundleVersion` and `tokenOverridesVersion`. The one exception is a registry item's `itemFormat`, because an item has a `version` of its own.

### One rule for classes

A class is the id with its dot replaced by a hyphen, for every namespace: `uiux.button` is `uiux-button`, and `acme.data-grid` is `acme-data-grid`. `UIUX_NAMESPACE`, exported by `@uiuxengine/tokens`, is the only place the word is defined.

Specs may still leave the namespace out for official components: `"component": "button"` means `uiux.button`.

### How official products share the namespace

A product owns a first word, matched as a whole word:

| First word | Owner                                        |
| ---------- | -------------------------------------------- |
| `icon`     | UI/UX Icons                                  |
| `chart`    | UI/UX Charts                                 |
| any other  | UI/UX Engine, with its free blocks and Pro's |

- **Components** are a definition set of the product's own, in the `uiux` namespace: `uiux.chart-bar`, with the class `uiux-chart-bar`.
- **Tokens** are a collection in that set, under `uiux.<word>`: `uiux.chart.axis`, with the variable `--uiux-chart-axis`.
- **A new product claims its word in an ADR,** before anything uses it. The word must be free, and specific to the product. `grid` isn't reserved: it is a generic layout word, and the Engine may need it.

A test checks that no Engine component or block starts with another product's word. `createManifest` doesn't check it, because it can't tell which product a `uiux` set comes from, and a manifest may hold several.

### Who may use it

A project's token override file can't use `uiux` ([ADR 0039](0039-project-token-overrides.md)). For definition sets nothing in the code stops it, since official packages add theirs through the same entry points. The [trademark policy](../../TRADEMARKS.md) reserves it.

## Compatibility

- **Component ids** change from `engine.<name>` to `uiux.<name>`, so `SPEC_VERSION` is 5. Specs that use short names don't change. Classes, variables and attributes don't change.
- **Figma.** Component keys are ids, so component sets are created again under the new ids. Existing instances aren't moved.
- **Released snapshots and schemas** keep the ids they were released with.
- There is no alias or migration for the old ids ([ADR 0009](0009-version-policy.md)).

## Alternatives considered

- **Keep `engine`.** It is a generic word that says nothing about the publisher, and the special case stays.
- **`uiuxengine`.** It ties a component's identity to a product, and gives classes a second prefix or keeps the special case.
- **A namespace per product (`uiuxcharts.bar`).** A component that moves between products changes identity.
- **`engine` as a key, for both meanings.** A reader can't tell a record from a requirement without looking at the value: `engine` in an item would be a range, and in a lockfile one version.
- **`uiuxengine` as the key,** as a package name is in `dependencies`. A key there is a name from npm's shared space. In our own files it says whose product it is, which the file already says, and not whether the value is a version or a range.
- **An `engines` object,** as in `package.json`. It leaves room for other tools, and an item only ever needs the Engine.
- **`format` or `version` for every file's number.** The same word would then name a different number in each file, and an item already has a `version`.
- **A registry of products and their words in code.** Two words don't need one. A table here and a test are enough.

## Consequences

- A key's name says whether its value is a record or a requirement, and a format number's name says which file it belongs to.
- An id tells you its class, and a class its id, with no exception to remember.
- Official products can be used on one page, in one manifest and in one Figma file under one name.
- The first words are shared, so a product's word has to be agreed before its first release.
