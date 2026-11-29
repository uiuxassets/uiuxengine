# Architecture decision records

Each record states a decision, its context and its consequences. Status is **Proposed** until milestone 1 proves the decision, then **Accepted**. Superseded records stay in place with a link to their replacement.

| ADR                                                          | Decision                                                         | Status   |
| ------------------------------------------------------------ | ---------------------------------------------------------------- | -------- |
| [0001](0001-monorepo-and-tooling.md)                         | pnpm monorepo, strict ESM TypeScript, Biome, Vitest              | Accepted |
| [0002](0002-package-boundaries.md)                           | Four packages: tokens, core, components, react                   | Accepted |
| [0003](0003-own-contract-vocabulary.md)                      | A small, owned contract vocabulary instead of a schema library   | Accepted |
| [0004](0004-design-definitions-generate-css.md)              | Design definitions generate component CSS                        | Accepted |
| [0005](0005-icon-references-and-uiux-icons.md)               | Serializable icon references, UI/UX Icons by default             | Accepted |
| [0006](0006-dtcg-tokens-as-css-variables.md)                 | DTCG-shaped tokens emitted as CSS variables and Figma variables  | Accepted |
| [0007](0007-npm-for-components-registry-for-compositions.md) | npm for components, source registry for compositions             | Accepted |
| [0008](0008-one-serializable-manifest.md)                    | One serializable manifest for Figma, runtime and agents          | Accepted |
| [0009](0009-version-policy.md)                               | One version for all packages, rules for format versions          | Accepted |
| [0010](0010-composition.md)                                  | Components inside components, in designs, specs and Figma        | Accepted |
| [0011](0011-state-model.md)                                  | Independent state dimensions, focus rings, ARIA states           | Accepted |
| [0012](0012-rename-identity.md)                              | Keys that default to names keep Figma objects through renames    | Accepted |
| [0013](0013-composite-tokens.md)                             | Typography and shadow tokens as Figma text and effect styles     | Accepted |
| [0014](0014-text-layout.md)                                  | Wrapping, truncation and text sizing as design data              | Accepted |
| [0015](0015-canonical-identity.md)                           | Full ids are canonical, definition sets own namespaces           | Accepted |
| [0016](0016-blocks.md)                                       | Blocks are definitions distributed as source                     | Accepted |
| [0017](0017-registry-items.md)                               | Registry items, with access as metadata only                     | Accepted |
| [0018](0018-agent-access.md)                                 | Derived agent indexes and a read-only local MCP server           | Accepted |
| [0019](0019-releases.md)                                     | Releases from tags, a person's first publish, trusted publishing | Accepted |
| [0020](0020-registry-snapshots.md)                           | Immutable registry snapshots for each release                    | Accepted |
| [0021](0021-site.md)                                         | uiuxengine.com, a static site built from the definitions         | Accepted |
| [0022](0022-native-registry-format.md)                       | The Engine's own registry format, with published JSON Schemas    | Accepted |

New records use the next number and the same headings: Status, Context, Decision, Consequences.
