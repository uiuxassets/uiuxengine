# 0053: One brand prefix

## Status

Accepted. UI/UX Icons uses the same names from its 0.9.0 release. [ADR 0057](0057-uiux-namespace.md) makes `uiux` the namespace of official definitions too.

## Context

UI/UX Engine and UI/UX Icons both put names in a page's CSS, and named the same things differently:

- The Engine's classes and variables started with `ue-`, its data attributes had no prefix (`data-variant`, `data-part`), and other namespaces' classes were `ue-acme_data-grid`.
- UI/UX Icons' font used `uiuxicon` and `uiux-{glyph}`, its style classes were `uiux-line` and `uiux-bold`, and its accent was `--uiux-accent`.
- The icon axis was `style` in Engine references, tokens, the manifest and Figma, and `variant` in the icon packages.

A page that uses both products needs one rule for who owns a name, where a project's own names go, and which words the two products share.

## Decision

### Every name starts with its owner's prefix

UI/UX's prefix is `uiux`. A project's prefix is its namespace. Neither is configurable: a prefix that changed per project would change every class, variable and Figma code syntax with it.

- **Classes say what an element is:** `uiux-button`, `uiux-icon-gear`, `acme-data-grid`.
- **Attributes say how it is configured, which state it is in, and which part it is:** `data-uiux-variant="primary"`, `data-uiux-open`, `data-uiux-part="label"`.
- **Variables carry values:** `--uiux-color-fg-default` for system tokens, `--acme-brand-600` for a project's tokens, and `--_uiux-*` for private properties.
- **Keyframes are named like classes:** `uiux-button-spin`.

`uiux` and not `u` or `ui`: a one- or two-letter prefix is likely to be taken by a page's own CSS, and `uiux` is the brand both products already carry.

### Attribute kinds

| Kind            | Form                          | Example                                     |
| --------------- | ----------------------------- | ------------------------------------------- |
| Configuration   | `data-uiux-{prop}="{value}"`  | `data-uiux-variant="primary"`               |
| Boolean state   | `data-uiux-{state}`           | `data-uiux-open`, present or absent         |
| State dimension | `data-uiux-{dimension}="{v}"` | `data-uiux-pointer="hover"`                 |
| Presence        | `data-uiux-has-{prop}`        | `data-uiux-has-label`                       |
| Anatomy         | `data-uiux-part="{part}"`     | `data-uiux-part="label"`                    |
| Modes           | `data-uiux-{mode}`            | `data-uiux-color-mode`, `data-uiux-density` |

A component emits each attribute name once. `part`, `indicator`, `node`, `theme`, `colorMode` and `density`, and names starting with `has` followed by a capital, are reserved, so no prop, state or dimension can take them.

A shared attribute is read only together with an identity class, on the element or from its root: `.uiux-icon[data-uiux-weight="bold"]`, never `[data-uiux-weight="bold"] .uiux-icon`. Only the modes are read from ancestors. That is what lets two products share the vocabulary.

### Who owns a word inside `uiux-`

The first word of a name has one owner, matched as a whole word:

- `icon` belongs to UI/UX Icons: a name that is `icon` or starts with `icon-`. Every `uiux-icon-*` class is a glyph, so an icon-only button is `uiux-button` with a property, never `uiux-icon-button`. `iconography` is the Engine's.
- `chart` belongs to UI/UX Charts, by the same rule.
- Every other word belongs to the Engine, including its blocks and Pro blocks.

A test checks the Engine's components and blocks against these words ([ADR 0057](0057-uiux-namespace.md)). Variables are a separate CSS name space, so `--uiux-icon-size-md` (Engine) can't collide with `.uiux-icon-gear` (Icons).

### Projects use their own prefix

A project's component `acme.data-grid` has the class `acme-data-grid`. Under `uiux-` it would collide: a project with namespace `data` and the Engine's future `data-grid` would both be `uiux-data-grid`. With its own prefix, a project can't collide with UI/UX names, because `uiux` is UI/UX's own namespace. It still shares the vocabulary: `data-uiux-*` attributes and `--uiux-*` system tokens.

For the class to parse back to its id, namespaces are one word (`[a-z][a-z0-9]*`) and ids are `{namespace}.{name}`, with the name in kebab-case. `acme-data-grid` is `acme.data-grid` and nothing else. A namespace can't be a system token root, and `uiux` is UI/UX's. Several sets may still share a namespace, as the Engine, its free blocks and its Pro blocks share `uiux`.

A project picks a distinctive namespace, since it becomes its CSS prefix.

### Token ownership is validated, not inferred

A variable is `--uiux-{path}` when the path's root is a system token root (the first segment of an Engine token: `palette`, `color`, `size` and the others), and `--{path}` otherwise. Validation makes sure every other root is the namespace of the set or project that defines it:

- a namespace can't be a system token root;
- a set outside `uiux` defines tokens only under its own namespace;
- a project's primitives sit in one group named after its namespace ([ADR 0039](0039-project-token-overrides.md)).

So an unknown root is an error, never a new owner. A new system root that equals a project's namespace fails that project's generation with a message that names it; it can't silently change the project's variables. Adding a system root is a breaking change.

Every emitted variable name is unique: active tokens, set collections, project primitives, and the old names that rename records keep as aliases. A rename whose old and new paths give one variable is rejected, since it would emit `--x: var(--x)`.

### Identities and specializations

- **Classes are identities, never modifiers.** A specialization gets its own id only when the component model needs one, and is then one class alone: `class="uiux-button-group"`, not `uiux-button uiux-button-group`.
- **An element carries one component identity.** Icons' base class and glyph class count as one. A consumer's own classes and utilities, passed through `className`, are fine next to it. To combine two identities, nest them.

### The icon words

The icon axis is `variant` (line, duotone, solid) everywhere, next to `weight` (light, regular, bold):

```
font       <span class="uiux-icon uiux-icon-gear" data-uiux-variant="duotone" data-uiux-weight="bold"></span>
component  <IconGear variant="duotone" weight="bold" />
Engine     { "type": "icon", "id": "gear", "variant": "duotone", "weight": "bold" }
Figma      variant=duotone, weight=bold
```

Components have `variant` props too, but an icon reference is its own object ([ADR 0005](0005-icon-references-and-uiuxicons.md)), so the words never meet, and one word for one axis in every format matters more. A combination of variant and weight has no name of its own; readers combine the two lists.

### The accent is a contract between products

UI/UX Icons reads `--uiux-color-icon-accent`, with `currentColor` as the fallback. The Engine's colors set it, and a page without the Engine sets it in `:root`. The Engine never removes `color.icon.accent`, a rename keeps the old variable as an alias, and a test checks that the icons read the variable the Engine generates.

### What doesn't change

Product identifiers are one word, `uiuxengine` and `uiuxicons`, and independent of the CSS prefix: repositories, npm scopes, project files (`uiuxengine.config.ts`), commands (`uiuxengine`, `uiuxengine-mcp`), Figma plugin ids and plugin-data namespaces. Spec aliases (`button` for `uiux.button`) and the token architecture stay as they are.

## Compatibility

- **The Engine's CSS.** Every class, variable and data attribute changes. Projects regenerate and update their own CSS.
- **Project files and commands** are named after the product: `uiuxengine.*`, `src/uiuxengine`, `uiuxengine` and `uiuxengine-mcp`.
- **Format versions** ([ADR 0009](0009-version-policy.md)). The manifest's icon defaults say `variant`, so `MANIFEST_VERSION` is 4. An icon reference with `style` is invalid, so `SPEC_VERSION` goes up. The token is `icon.variant`.
- **Released snapshots and schemas** keep the names they were released with.
- **Mixed versions.** The 0.8 icon font's glyph classes are `uiux-{glyph}`, so its `uiux-menu` and `uiux-link` match Engine components. A page with Engine CSS uses UI/UX Icons 0.9 or later.

## Alternatives considered

- **Third parties under `uiux-` (`uiux-acme-data-grid`).** A project's namespace and an Engine component family would share one space, as `data` and `data-grid` show.
- **A product segment (`uiux-engine-button`, `uiuxengine-button`).** Longer names for every class, and a product boundary in CSS that a component moving between products would cross.
- **A configurable prefix.** It would make every generated file, Figma code syntax and doc example depend on configuration, for no case that needs it.

## Consequences

- One prefix on a page for everything UI/UX makes, with names that say who owns them.
- A project's classes and variables read as its own and can't collide with the Engine's, Icons' or Charts'.
- Engine and Icons share one attribute vocabulary and one accent variable.
- No Engine component is called `icon…` or `chart…`.
