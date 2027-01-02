# Architecture decision records

Each record states a decision, its context and its consequences. Status is **Proposed** until the decision is reviewed and implemented for a release, then **Accepted**, noting the release when it hasn't shipped yet. When a decision changes, its record is rewritten in place to say what is true now; Git has the earlier text. From 1.0 ([ADR 0009](0009-version-policy.md)), a shipped record is superseded instead: it stays in place with a link to its replacement.

| ADR                                                          | Decision                                                          | Status   |
| ------------------------------------------------------------ | ----------------------------------------------------------------- | -------- |
| [0001](0001-monorepo-and-tooling.md)                         | pnpm monorepo, strict ESM TypeScript, Biome, Vitest               | Accepted |
| [0002](0002-package-boundaries.md)                           | Four packages: tokens, core, components, react                    | Accepted |
| [0003](0003-own-contract-vocabulary.md)                      | A small, owned contract vocabulary instead of a schema library    | Accepted |
| [0004](0004-design-definitions-generate-css.md)              | Design definitions generate component CSS                         | Accepted |
| [0005](0005-icon-references-and-uiuxicons.md)                | Serializable icon references, UI/UX Icons by default              | Accepted |
| [0006](0006-dtcg-tokens-as-css-variables.md)                 | DTCG-shaped tokens emitted as CSS variables and Figma variables   | Accepted |
| [0007](0007-npm-for-components-registry-for-compositions.md) | npm for components, source registry for compositions              | Accepted |
| [0008](0008-one-serializable-manifest.md)                    | One serializable manifest for Figma, runtime and agents           | Accepted |
| [0009](0009-version-policy.md)                               | One version for all packages, rules for format versions           | Accepted |
| [0010](0010-composition.md)                                  | Components inside components, in designs, specs and Figma         | Accepted |
| [0011](0011-state-model.md)                                  | Independent state dimensions, focus rings, ARIA states            | Accepted |
| [0012](0012-rename-identity.md)                              | Keys that default to names keep Figma objects through renames     | Accepted |
| [0013](0013-composite-tokens.md)                             | Typography and shadow tokens as Figma text and effect styles      | Accepted |
| [0014](0014-text-layout.md)                                  | Wrapping, truncation and text sizing as design data               | Accepted |
| [0015](0015-canonical-identity.md)                           | Full ids are canonical, definition sets own namespaces            | Accepted |
| [0016](0016-blocks.md)                                       | Blocks are definitions distributed as source                      | Accepted |
| [0017](0017-registry-items.md)                               | Registry items, with access as metadata only                      | Accepted |
| [0018](0018-agent-access.md)                                 | Derived agent indexes and a read-only local MCP server            | Accepted |
| [0019](0019-releases.md)                                     | Releases from tags, a person's first publish, trusted publishing  | Accepted |
| [0020](0020-registry-snapshots.md)                           | Immutable registry snapshots for each release                     | Accepted |
| [0021](0021-site.md)                                         | uiuxengine.com, a static site built from the definitions          | Accepted |
| [0022](0022-native-registry-format.md)                       | The Engine's own registry format, with published JSON Schemas     | Accepted |
| [0023](0023-interaction-architecture.md)                     | Interaction architecture and browser support policy               | Accepted |
| [0024](0024-component-state-and-events.md)                   | Component state and typed events                                  | Accepted |
| [0025](0025-collections-and-selection.md)                    | Keyed collections and selection                                   | Accepted |
| [0026](0026-semantics-forms-focus-keyboard.md)               | Part semantics, labelling, forms, focus and keyboard              | Accepted |
| [0027](0027-overlays.md)                                     | Overlays as intent, delivered by the platform                     | Accepted |
| [0028](0028-runtime-state-and-actions.md)                    | Runtime state, node identity and action payloads                  | Accepted |
| [0029](0029-figma-variant-budget.md)                         | Figma variant budget and the focus ring toggle                    | Accepted |
| [0030](0030-runtime-state-lifecycle.md)                      | Runtime state lifecycle and action outcomes                       | Accepted |
| [0031](0031-action-provenance-and-binding.md)                | Action provenance and binding authorization                       | Accepted |
| [0032](0032-menu.md)                                         | Menu: real focus, an owned Button trigger, a navigation policy    | Accepted |
| [0033](0033-input-and-field.md)                              | Input and Field: editing, commit, relationships across components | Accepted |
| [0034](0034-dialog.md)                                       | Dialog: native modality, focus restoration, dismissal as request  | Accepted |
| [0035](0035-reactive-runtime.md)                             | Reactive runtime boundaries (boundaries only, nothing built)      | Proposed |
| [0036](0036-spec-eligibility.md)                             | Spec eligibility is declared on the contract                      | Accepted |
| [0037](0037-native-figma-slots.md)                           | Content slots are native Figma slots                              | Accepted |
| [0038](0038-reference-application.md)                        | The documentation site is the reference application               | Accepted |
| [0039](0039-project-token-overrides.md)                      | Project token overrides                                           | Accepted |
| [0040](0040-absence-in-figma.md)                             | Absent props in Figma are a `has…` variant property               | Accepted |
| [0041](0041-icon-side-padding.md)                            | Icon-side padding, rules on present props, padding per side       | Accepted |
| [0042](0042-type-ramp.md)                                    | One type ramp, shifted by density, and text styles by role        | Accepted |
| [0043](0043-control-widths.md)                               | Controls take their container's width                             | Accepted |
| [0044](0044-application-shell.md)                            | The reference application's state, and the site without script    | Accepted |
| [0045](0045-component-customization.md)                      | Component customization: entries in the token override file       | Accepted |
| [0046](0046-visual-regression.md)                            | Visual regression: Chromium on Linux, references made on CI       | Accepted |
| [0047](0047-checkbox.md)                                     | Checkbox: a native checkbox that covers the box the design draws  | Accepted |
| [0048](0048-composite-navigation.md)                         | Composite navigation: a segmented control, Tabs and Toolbar       | Accepted |
| [0049](0049-splitter.md)                                     | Splitter, and a number state                                      | Accepted |
| [0050](0050-link.md)                                         | Link, LinkButton, and destinations in specs                       | Accepted |
| [0051](0051-license-and-commercial-boundaries.md)            | One open foundation and one Pro, Figma as Pro, tiers, sign-offs   | Accepted |
| [0052](0052-figma-planner-package.md)                        | The Figma planner as a package, unstable, published from 0.7.1    | Accepted |
| [0053](0053-one-brand-prefix.md)                             | One brand prefix, `uiux-`, and projects use their own namespace   | Accepted |
| [0054](0054-site-on-cloudflare.md)                           | uiuxengine.com on Cloudflare Workers: headers, reserved paths     | Accepted |
| [0055](0055-registry-credentials.md)                         | Signing in to a registry: credentials in the CLI, and their scope | Accepted |
| [0056](0056-sign-in-on-the-site.md)                          | A "Sign in" link in the top bar, switched on by the build         | Accepted |
| [0057](0057-uiux-namespace.md)                               | `uiux` is the brand's namespace, shared by official products      | Accepted |
| [0058](0058-color-mode-and-theme.md)                         | Color mode, theme and density, and motion as part of the theme    | Accepted |
| [0059](0059-pro-items-on-the-site.md)                        | Pro items in the site's lists, from a catalogue                   | Accepted |
| [0060](0060-older-and-withdrawn-versions.md)                 | Upgrades that never go back, and a notice for withdrawn versions  | Accepted |
| [0061](0061-content-components.md)                           | Badge, Textarea, Disclosure, Code Block and number inputs         | Accepted |
| [0062](0062-layout-container.md)                             | A layout container, and slots that take any component             | Accepted |
| [0063](0063-shared-state.md)                                 | State shared between nodes in a spec                              | Accepted |
| [0064](0064-heading-and-text.md)                             | Heading and Text                                                  | Accepted |
| [0065](0065-short-notation.md)                               | A short notation for specs                                        | Accepted |
| [0066](0066-control-sizes-and-defaults.md)                   | One size scale for controls, and smaller defaults                 | Accepted |
| [0067](0067-document-tabs.md)                                | Document tabs: open, preview, keep and close                      | Accepted |
| [0068](0068-application-parts.md)                            | The parts of an application: navigation, panels, bars, a tooltip  | Accepted |
| [0069](0069-site-as-an-application.md)                       | uiuxengine.com as an application, with pages in tabs              | Accepted |
| [0070](0070-popover-and-search.md)                           | Popover, and a search field with its results                      | Accepted |
| [0071](0071-node-markers.md)                                 | Finding the element a spec's node rendered                        | Accepted |
| [0072](0072-screen-guide.md)                                 | How agents learn to put a whole screen together                   | Accepted |
| [0073](0073-field-colors.md)                                 | Colors of fields, and how strong their borders are                | Accepted |

New records use the next number and the same headings: Status, Context, Decision, Compatibility when they change something published, Consequences.
