# Design system

## Tokens (Implemented)

Tokens are authored in TypeScript in the shape of the [Design Tokens Community Group format](https://www.designtokens.org/) (`$type`, `$value`, aliases as `{path}`), and emitted as CSS variables, DTCG JSON files and Figma variables.

Tokens are organized in five collections:

| Collection   | Modes                                | Contents                                                                    |
| ------------ | ------------------------------------ | --------------------------------------------------------------------------- |
| `primitives` | one                                  | Raw palette, size scale, font families, font weights, durations             |
| `color-mode` | `light`, `dark`                      | Semantic colors                                                             |
| `theme`      | `default`                            | Radius, strokes, font families and weights, icon variant and weight, motion |
| `density`    | `compact`, `standard`, `comfortable` | Control heights, padding, gaps, the type ramp, icon sizes                   |
| `styles`     | none of its own                      | [Text styles](#text-styles), `shadow.raised` and `shadow.overlay`           |

- **Color mode** is light or dark, and only changes colors.
- **Theme** is the whole look: colors, radius, strokes, fonts, motion and icon style. There is one theme, `default`, whose colors are the ones in `color-mode`.
- **Density** is how tightly an application is set.

[ADR 0058](adr/0058-color-mode-and-theme.md) says why these three, and why these words.

Rules:

- Single tokens use only types Figma variables can hold: `color`, `dimension`, `number`, `fontWeight`, `fontFamily`, `string`, `duration`.
- Composite tokens are `typography` (font family, size, line height and weight) and `shadow` (a list of layers with color, offsets, blur and spread). Every field is an alias, so a composite follows the color mode, theme and density of the tokens it refers to; it can't refer to different tokens in different modes. They become Figma text and effect styles with every field bound to its variable. See [ADR 0013](adr/0013-composite-tokens.md).
- Semantic color, dimension and duration tokens must alias primitives.
- Every mode of a collection defines exactly the same tokens. Tests enforce this.
- Components bind to semantic tokens, in their designs and in their platform CSS. Only a shadow's layers may use size primitives ([ADR 0013](adr/0013-composite-tokens.md)). There are no component-level tokens: a project customizes one component with entries in its token override file, which point one binding at another token ([ADR 0045](adr/0045-component-customization.md)).

Interaction tokens, which Input, Select, Checkbox, Field and Dialog use:

| Token                  | Used for                                                      |
| ---------------------- | ------------------------------------------------------------- |
| `color.field.bg`       | The fill of a control people type into, and of an empty box   |
| `color.field.border`   | The boundary of a control people type into                    |
| `color.border.strong`  | A boundary that has to be seen on its own, such as Checkbox's |
| `color.invalid.border` | The stroke of a control marked invalid                        |
| `color.invalid.fg`     | The text of an error message, such as a field's               |
| `color.item.bg-active` | The option the keyboard or pointer is on                      |
| `color.item.indicator` | The mark on a selected option                                 |
| `color.backdrop`       | The translucent layer behind a modal dialog, over the page    |
| `shadow.overlay`       | A layer above everything, such as a select's list or a dialog |

Select's trigger looks like the button it is, with the `color.action.secondary.*` tokens ([ADR 0073](adr/0073-field-colors.md)).

`color.fg.link` and `color.fg.link-hover` color text links: Link's, and those in an application's own text, as on uiuxengine.com.

## CSS variables

The Engine's tokens are variables named `--uiux-{path}` with dots replaced by dashes, for example `--uiux-color-action-primary-bg`. A project's own tokens start with its namespace instead, so `acme.brand.600` is `--acme-brand-600` ([ADR 0053](adr/0053-one-brand-prefix.md)). The color mode and the density are selected with attributes on any element:

```html
<html data-uiux-color-mode="dark" data-uiux-density="compact"></html>
```

Without `data-uiux-color-mode`, colors follow `prefers-color-scheme`. Without `data-uiux-density`, density is `standard`. `data-uiux-theme` is reserved for choosing a theme and does nothing yet.

## Density

Density is a property of the application context, never a per-component prop. It changes control heights, padding, gaps, font sizes, line heights and icon sizes through semantic tokens. Component `size` (`sm`, `md`, `lg`) stays local and is resolved together with density, so `size=md` is 24 px in compact, 28 px in standard and 32 px in comfortable.

A small control is 20 px high in compact, the least any control may be, and every other one is at least 24 px. WCAG 2.2 asks for targets of 24 px, or smaller ones spaced so that a 24 px circle on each touches no other target ([2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)), so leave at least 4 px around small controls in compact.

Type follows one ramp of font size and line height pairs: 11/16, 12/16, 13/18, 14/20, 16/24, 18/24, 20/28, 24/32 and 28/36. Each density names seven steps in a row, `font.size.{xs,sm,md,lg,xl,2xl,3xl}` with matching `font.line-height.*`, starting one step further up the ramp than the density below it. `md` is 13/18 in compact, 14/20 in standard and 16/24 in comfortable ([ADR 0042](adr/0042-type-ramp.md)).

`control.padding-icon.*` is the padding on a side of a control that starts or ends with an icon: `(control.height - icon.size) / 2`, the same distance an icon-only control centers its icon at. It is 5, 6 and 7 px for `sm`, `md` and `lg` in standard, 4, 5 and 6 px in compact, and 6, 7 and 8 px in comfortable. A side with a label keeps `control.padding-x.*`. Button uses both ([ADR 0041](adr/0041-icon-side-padding.md)).

`radius.control-inner` is the radius of a control inside a track, such as a segment in a segmented control: `max(0, radius.control - CONTROL_TRACK_INSET)`, where `CONTROL_TRACK_INSET` is the track's 2 px padding, exported from `@uiuxengine/tokens`. Its corners then follow the track's: 1 px inside 3 px ([ADR 0048](adr/0048-composite-navigation.md#sliding-indicators)).

## Text styles

Text styles are typography composites grouped by role, with a size suffix where a role has more than one. Components bind to a style rather than to font sizes.

| Style                         | Ramp steps               | Weight   | Use                                       |
| ----------------------------- | ------------------------ | -------- | ----------------------------------------- |
| `text.caption`                | `xs`                     | regular  | Meta and helper text                      |
| `text.body.{sm,md,lg}`        | `sm`, `md`, `lg`         | regular  | Text that may wrap, such as a description |
| `text.body-strong.{sm,md,lg}` | `sm`, `md`, `lg`         | semibold | Body text that stands out, such as a name |
| `text.control.{sm,md,lg}`     | `sm`, `md`, `lg`         | medium   | Text in a control, a label or a value     |
| `text.heading.{sm,md,lg,xl}`  | `md`, `lg`, `2xl`, `3xl` | semibold | Titles of dialogs, panels and sections    |
| `text.code`                   | `sm`, in the mono family | regular  | Code and values a person may copy         |

Weights and families are theme tokens: `font.weight.body`, `font.weight.control`, `font.weight.heading`, `font.weight.strong`, `font.family.ui` and `font.family.code`.

## Motion

Two theme tokens say how long a change takes:

| Token               | Default           | Used for                                             |
| ------------------- | ----------------- | ---------------------------------------------------- |
| `duration.feedback` | `{duration.none}` | A control's answer to the pointer, such as hover     |
| `duration.movement` | `{duration.none}` | Something that moves, such as a tab list's underline |

Both are 0 ms, so everything answers at once ([ADR 0058](adr/0058-color-mode-and-theme.md#motion-is-part-of-the-theme)). A project that wants motion points them at `duration.fast` and `duration.normal`, or at durations of its own, in its token override file. No token decides whether anything moves: that is the person's [reduced motion setting](#system-preferences).

## Layout vocabulary

Direction, align, justify, gap, padding, sizing (`hug`, `fill`, fixed), min and max dimensions, and `wraps`, which lets a row continue on another line with its gap between lines. Each concept maps to flexbox and to Figma auto layout. Arbitrary CSS layout is intentionally not part of the shared model.

`layout.gap.sm`, `md` and `lg` are the spaces between components on a screen, 8, 12 and 16 px at standard density, and follow density. Stack uses them ([ADR 0062](adr/0062-layout-container.md)). `control.gap` is the space inside a control.

## Composite tokens in CSS

A typography token expands to the variables of its fields. A shadow becomes one `box-shadow` together with the part's stroke, so a rule that changes one keeps the other. Focus rings are `outline`s bound to `color.focus.ring`, `stroke.focus` and `stroke.focus-offset`, so they never take part in that `box-shadow`.

## Customization

- **Synchronized customization:** a project's token override file ([ADR 0039](adr/0039-project-token-overrides.md)) points `color-mode`, `theme` and `density` tokens, per mode, at Engine primitives or at the project's own colors, dimensions and durations. `uiuxengine generate` applies it to the CSS and the manifest, and the Figma plugin updates the variables in place, so React and Figma change together. Adding themes or densities as new modes is deferred. Component entries in the same file, which change one binding of one component, are decided for Milestone 10 ([ADR 0045](adr/0045-component-customization.md)).
- **Platform customization:** add CSS for `.uiux-button` or `[data-uiux-part]`. Generated variant and state conditions are wrapped in `:where()`. Root rules therefore have the specificity of one class, and part rules one class plus one attribute, whatever the variant or state. Customer CSS with the same specificity, loaded later, overrides them. Platform customization doesn't reach Figma.

## Color contrast

Tests check WCAG AA in both color modes: 4.5:1 for text on every button variant, on surfaces and on the active option, and for error and link text on the canvas and on surfaces, and 3:1 for what identifies a control or its state, such as a Checkbox's boundary, the invalid stroke and the selected indicator.

The pairs are public data in `@uiuxengine/tokens`, as `contrastPairs`, with `contrastRatio` and `contrastProblems`. `uiuxengine generate` uses them to warn when a project's overrides break a pair, and the site's token editor uses them, with the site's own pairs, to decide whether overrides may apply to the whole site.

### Field borders

**By default, the border of Input, Textarea, Search Field and Select is under 3:1,** about 1.5:1 in light and 1.8:1 in dark. In a dense application stronger ones outweigh the text. So give every field a visible label, which Field does. People who ask their system for more contrast get `color.border.strong`, which is above 3:1.

If your product needs 3:1 for everyone ([WCAG 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)), point the tokens at the steps `color.border.strong` uses in your [token override file](#project-token-overrides): `{palette.neutral.450}` in `light` and `{palette.neutral.550}` in `dark`, for `color.field.border` and for `color.action.secondary.border`, which Select shares with the secondary Button.

## Project token overrides

A project overrides tokens in one JSON file, named by `tokens` in `uiuxengine.config.ts` ([ADR 0039](adr/0039-project-token-overrides.md)):

- The file has its `tokenOverridesVersion`, the `engineVersion` it was written for, the project's `namespace`, its `primitives` and its `overrides`, keyed by collection and mode. Each section is a DTCG group, and a published JSON Schema describes the file.
- Overrides alias primitives of the same type and never hold literals. Project primitives are colors, pixel dimensions and durations in milliseconds under the namespace, which can't be an Engine token root, and their paths can't exist in another collection. A rename keeps a primitive's `$extensions.uiuxengine.key`.
- `checkTokenOverrides` checks a file against the installed Engine's collections and rename records, and returns its canonical form, issues and warnings. Unknown or removed paths are issues, so generation fails closed. Every `control.height.*` must stay at least 20 px. Overrides that change `control.height.*` or `icon.size.*` without `control.padding-icon.*` get a warning, because icons next to a label would stop lining up with icon-only controls. So do overrides that change `radius.control` without `radius.control-inner`, because a track's controls would stop following its corners.
- `applyTokenOverrides` returns the collections with the overrides and the project's single-mode `<namespace>.primitives` collection, and `emitTokenOverridesCSS` writes the CSS that follows the Engine's, in every mode the file names. The manifest records each overridden token's Engine values in `defaults`.

## System preferences

Platform CSS, not the design, answers the system's preferences, because they exist only on the web:

- **Reduced motion.** Transitions and sliding indicators stop under `prefers-reduced-motion: reduce`, whatever the duration tokens say, so no theme or override brings motion back. Button's spinner slows to one turn in 2400 ms instead of stopping, because it shows that something is happening.
- **More contrast.** Under `prefers-contrast: more`, the border of Input, Textarea, Search Field and Select is `color.border.strong` ([ADR 0073](adr/0073-field-colors.md)).
- **Forced colors.** The browser replaces colors and removes box shadows, which draw strokes, so platform CSS draws them again with system colors: a `ButtonText` border on a select's trigger and a `FieldText` border on an input, dashed when invalid, `GrayText` when disabled, a `Highlight` outline on the active option and a `Highlight` selected indicator.

Browser tests emulate all three and check the computed styles in every engine.
