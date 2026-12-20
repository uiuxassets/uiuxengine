# 0042: One type ramp, shifted by density, and text styles by role

## Status

Accepted for 0.5.0. It amends [ADR 0013](0013-composite-tokens.md): the `styles` collection has the text styles below instead of `text.control.*` and `text.body.md` alone.

## Context

The Engine had two text styles, `text.control.{sm,md,lg}` and `text.body.md`. They read `control.font-size.*` and `control.line-height.*`, which each density set on its own:

| Density     | `sm`  | `md`  | `lg`  |
| ----------- | ----- | ----- | ----- |
| compact     | 12/16 | 13/18 | 13/18 |
| standard    | 13/18 | 14/20 | 16/24 |
| comfortable | 14/20 | 16/24 | 16/24 |

Three problems followed:

- **No headings.** Dialog and Empty State titles borrowed `text.control.lg`, so a compact Dialog's title was 13/18, the same as its body.
- **Flat steps.** Compact `md` and `lg` were the same, as were comfortable `md` and `lg`, so a size prop changed a control's height but not its text.
- **A fixed set of names.** Anything beyond the three control sizes, such as a caption or a section title, had no token to bind to.

### What applications do

We read the type tokens of fifteen systems built for applications rather than marketing pages, from their shipped CSS, token packages and docs.

| System         | Default UI text        | Single-line vs multi-line                     | Density changes type?                           |
| -------------- | ---------------------- | --------------------------------------------- | ----------------------------------------------- |
| Carbon         | 14/18 compact, 14/20   | Yes: `body-compact-01` 14/18, `body-01` 14/20 | No                                              |
| Fluent 2 (web) | 14/20                  | No                                            | No; per-platform ramps (macOS 13/16, iOS 13/18) |
| Primer         | 14/20 (14/21 in 11.10) | Partly: `caption` is single-line              | No                                              |
| Atlassian      | 14/20                  | No                                            | No                                              |
| Polaris admin  | 13/20                  | No                                            | No                                              |
| Material 3     | 14/20                  | No; label and body differ by weight           | No                                              |
| Spectrum 2     | 14/18 component text   | Yes: component text vs body at 1.5            | Desktop vs mobile scale, about 1.2×             |
| Ant Design     | 14/22                  | No                                            | Yes: `compactAlgorithm` starts the ramp at 12   |
| Geist          | 14/20                  | Yes: label 13/16 vs copy 13/18                | No                                              |
| Linear         | 13 (about 13/19.5)     | Not as tokens                                 | A font size setting scales the whole UI         |
| Figma          | 12/16 and 14/20        | Yes: `-paragraph` adds 2 px                   | Interface scale zooms the whole UI              |
| macOS          | 13/16                  | No                                            | Control size: 13, 11, 9                         |
| VS Code        | 13 at about 18         | No                                            | Zoom only                                       |
| Radix Themes   | 14/20 at size 2        | Headings 2 px tighter                         | `scaling` multiplies type and spacing together  |
| shadcn/ui      | 14 (`text-sm`)         | No                                            | No; only the smallest Button drops to 12        |

What they agree on:

- **Base size.** 14 px is the default UI text almost everywhere. 13 px is for dense, desktop-like tools: Linear, VS Code's workbench, macOS, Polaris admin. 16 px is for content and touch.
- **Pairs.** 12/16, 13/18, 14/20 and 16/24 are the common pairs, on a 4 px grid except 13/18. Compact and heading styles step by 2 px (18, 22, 26) where a system separates them.
- **Controls.** Medium and large controls often share text: Carbon uses one size for every Button size, and Primer and shadcn use 14 px for both. The smallest size is the one that drops.
- **Density.** Most systems keep type fixed and change heights and padding. Where type does change, it's a whole-UI scale: Linear's font size setting, Radix `scaling`, Spectrum's platform scale, Ant's compact algorithm.
- **Roles.** Every system groups styles by role (heading, body, label or control, caption, code) with a size suffix, and uses 6 to 8 sizes between 12 and 32 px.

Sources: [Carbon type sets](https://carbondesignsystem.com/elements/typography/type-sets/) and [styles.ts](https://github.com/carbon-design-system/carbon/blob/main/packages/type/src/styles.ts); [Fluent 2 typography](https://fluent2.microsoft.design/typography) and [fonts.ts](https://github.com/microsoft/fluentui/blob/master/packages/tokens/src/global/fonts.ts); [Primer typography tokens](https://github.com/primer/primitives/blob/main/src/tokens/functional/typography/typography.json5); [Atlassian typography](https://atlassian.design/foundations/typography); [Polaris text tokens](https://github.com/Shopify/polaris/blob/main/polaris-tokens/src/themes/base/text.ts); [Material 3 type scale tokens](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/TypeScaleTokens.kt); [Spectrum design data](https://opensource.adobe.com/spectrum-design-data/tokens/typography/); [Ant Design font sizes](https://github.com/ant-design/ant-design/blob/master/components/theme/themes/shared/genFontSizes.ts) and [compact algorithm](https://github.com/ant-design/ant-design/blob/master/components/theme/themes/compact/index.ts); [Geist typography](https://vercel.com/geist/typography); [How we redesigned the Linear UI](https://linear.app/now/how-we-redesigned-the-linear-ui); [Adjust the scale of the Figma UI](https://help.figma.com/hc/en-us/articles/360049549913-Adjust-the-scale-of-the-Figma-UI); [Apple HIG typography](https://developer.apple.com/design/human-interface-guidelines/typography); [VS Code #519](https://github.com/microsoft/vscode/issues/519); [Radix Themes typography](https://www.radix-ui.com/themes/docs/theme/typography); [shadcn/ui components](https://github.com/shadcn-ui/ui/tree/main/apps/v4/registry/new-york-v4/ui).

## Decision

### One ramp

The ramp has nine steps: 11/16, 12/16, 13/18, 14/20, 16/24, 18/24, 20/28, 24/32 and 28/36. Each density names seven of them in a row, `xs` to `3xl`, in `font.size.*` and `font.line-height.*`:

| Density     | `xs`  | `sm`  | `md`  | `lg`  | `xl`  | `2xl` | `3xl` |
| ----------- | ----- | ----- | ----- | ----- | ----- | ----- | ----- |
| compact     | 11/16 | 12/16 | 13/18 | 14/20 | 16/24 | 18/24 | 20/28 |
| standard    | 12/16 | 13/18 | 14/20 | 16/24 | 18/24 | 20/28 | 24/32 |
| comfortable | 13/18 | 14/20 | 16/24 | 18/24 | 20/28 | 24/32 | 28/36 |

Density stays the Engine's UI scale, as Linear's font size setting and Radix's `scaling` are, but every density uses the same ramp shifted by a step. The three densities line up with the three base sizes applications use: 13 for dense tools, 14 for most applications, 16 for content and touch. `density.ts` writes the ramp once, with an offset per density, so no density can drift from the others.

### Roles

| Style                        | Steps                    | Weight                | Use                                    |
| ---------------------------- | ------------------------ | --------------------- | -------------------------------------- |
| `text.caption`               | `xs`                     | `font.weight.body`    | Meta and helper text                   |
| `text.body.{sm,md,lg}`       | `sm`, `md`, `lg`         | `font.weight.body`    | Text that may wrap                     |
| `text.control.{sm,md,lg}`    | `sm`, `md`, `lg`         | `font.weight.control` | Text in a control                      |
| `text.heading.{sm,md,lg,xl}` | `md`, `lg`, `2xl`, `3xl` | `font.weight.heading` | Titles of dialogs, panels and sections |
| `text.code`                  | `sm`, `font.family.code` | `font.weight.body`    | Code and copyable values               |

In standard, headings are 14, 16, 20 and 24 px. A heading is always a step larger than body text at the same suffix, and semibold, so a title stands out from its body in every density.

The theme gains `font.weight.heading` (semibold) and `font.family.code` (the mono family), in both themes.

### Renames

`control.font-size.{sm,md,lg}` and `control.line-height.{sm,md,lg}` become `font.size.{sm,md,lg}` and `font.line-height.{sm,md,lg}`. They keep their old keys, and `tokenRecords` has a rename record for each, `since: "0.5.0"` ([ADR 0012](0012-rename-identity.md)).

### Components

Dialog's title is `text.heading.md`. Empty State's title is `text.heading.md`, and `text.heading.sm` at its `sm` size. Every other part keeps its style.

### Not done

- **Separate single-line line heights.** Carbon and Spectrum give component text 14/18 next to 14/20 body. The Engine's controls center one line in a fixed height, so their line height doesn't change their size, and one line height per step keeps the ramp to two tokens per step.
- **Letter spacing.** Carbon and Material track small text slightly, and most systems tighten large headings. A `letterSpacing` field is additive to typography tokens (ADR 0013) once a style needs it.

## Compatibility

- **CSS.** `--uiux-font-size-*` and `--uiux-font-line-height-*` are new. `--uiux-control-font-size-*` and `--uiux-control-line-height-*` stay as aliases of the new variables, marked deprecated, for the window ADR 0012 gives.
- **Control text.** Standard is unchanged. Compact `lg` goes from 13/18 to 14/20, and comfortable `lg` from 16/24 to 18/24, so a large control's text is larger than a medium one's in every density.
- **Titles.** Dialog and Empty State titles are semibold and a step larger in every density: in standard, the Dialog's title goes from 16/24 medium to 16/24 semibold, and in compact from 13/18 to 14/20.
- **Token override files.** An override of a renamed token is followed to its new path with a warning, as for any rename.
- **Figma files.** The first sync renames the six font variables in place, because their keys don't change, so text bound to them stays bound. It adds the new variables and the caption, body, heading and code text styles. `text.code` needs JetBrains Mono, which Figma's Google Fonts include.

## Consequences

- Text sizes come from one table, and a density is a single number: where on the ramp it starts.
- A component can bind to a heading, a caption or code without a new token.
- Density shifts type as well as heights and padding. A team that wants fixed type and denser controls overrides `font.size.*` and `font.line-height.*` in its token file.
