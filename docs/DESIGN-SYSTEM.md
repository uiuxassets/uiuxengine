# Design system

## Tokens (Implemented)

Tokens are authored in TypeScript in the shape of the [Design Tokens Community Group format](https://www.designtokens.org/) (`$type`, `$value`, aliases as `{path}`), and emitted as CSS variables, DTCG JSON files and Figma variables.

Tokens are organized in four collections:

| Collection   | Modes                                | Contents                                                                     |
| ------------ | ------------------------------------ | ---------------------------------------------------------------------------- |
| `primitives` | one                                  | Raw palette, size scale, font families, font weights                         |
| `theme`      | `light`, `dark`                      | Semantic colors, radius, typography family and weight, icon style and weight |
| `density`    | `compact`, `standard`, `comfortable` | Control heights, padding, gaps, font sizes, line heights, icon sizes         |
| `styles`     | none of its own                      | Composite typography (`text.control.*`, `text.body.md`) and `shadow.raised`  |

Rules:

- Single tokens use only types Figma variables can hold: `color`, `dimension`, `number`, `fontWeight`, `fontFamily`, `string`, `duration`.
- Composite tokens are `typography` (font family, size, line height and weight) and `shadow` (a list of layers with color, offsets, blur and spread). Every field is an alias, so a composite follows the theme and density of the tokens it refers to; it can't refer to different tokens in different modes. They become Figma text and effect styles with every field bound to its variable. See [ADR 0013](adr/0013-composite-tokens.md).
- Semantic color and dimension tokens must alias primitives.
- Every mode of a collection defines exactly the same tokens. Tests enforce this.
- Components bind to semantic tokens. Component-level tokens will be added only when a real customization need appears.

## CSS variables

Variables are named `--ue-{path}` with dots replaced by dashes, for example `--ue-color-action-primary-bg`. Themes and densities are selected with attributes on any element:

```html
<html data-theme="dark" data-density="compact">
```

Without `data-theme`, the theme follows `prefers-color-scheme`. Without `data-density`, density is `standard`.

## Density

Density is a property of the application context, never a per-component prop. It changes control heights, padding, gaps, font sizes, line heights and icon sizes through semantic tokens. Component `size` (`sm`, `md`, `lg`) stays local and is resolved together with density, so `size=md` is 24 px in compact, 32 px in standard and 40 px in comfortable.

Compact controls are at least 24 px high, which meets the WCAG 2.2 target size minimum.

## Layout vocabulary

Direction, align, justify, gap, padding, sizing (`hug`, `fill`, fixed), and min and max dimensions. Each concept maps to flexbox and to Figma auto layout. Arbitrary CSS layout is intentionally not part of the shared model.

## Composite tokens in CSS

A typography token expands to the variables of its fields. A shadow becomes one `box-shadow` together with the part's stroke, so a rule that changes one keeps the other. Focus rings are `outline`s bound to `color.focus.ring`, `stroke.focus` and `stroke.focus-offset`, so they never take part in that `box-shadow`.

## Customization

- **Synchronized customization:** override semantic tokens or add themes. This changes React and Figma together.
- **Platform customization:** add CSS for `.ue-button` or `[data-part]`. Generated variant and state conditions are wrapped in `:where()`. Root rules therefore have the specificity of one class, and part rules one class plus one attribute, whatever the variant or state. Customer CSS with the same specificity, loaded later, overrides them. Platform customization doesn't reach Figma.

## Color contrast

Tests check that text on every button variant meets WCAG AA (4.5:1) in both themes.
