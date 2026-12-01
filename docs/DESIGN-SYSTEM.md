# Design system

## Tokens (Implemented)

Tokens are authored in TypeScript in the shape of the [Design Tokens Community Group format](https://www.designtokens.org/) (`$type`, `$value`, aliases as `{path}`), and emitted as CSS variables, DTCG JSON files and Figma variables.

Tokens are organized in four collections:

| Collection   | Modes                                | Contents                                                                                      |
| ------------ | ------------------------------------ | --------------------------------------------------------------------------------------------- |
| `primitives` | one                                  | Raw palette, size scale, font families, font weights                                          |
| `theme`      | `light`, `dark`                      | Semantic colors, radius, typography family and weight, icon style and weight                  |
| `density`    | `compact`, `standard`, `comfortable` | Control heights, padding, gaps, font sizes, line heights, icon sizes                          |
| `styles`     | none of its own                      | Composite typography (`text.control.*`, `text.body.md`), `shadow.raised` and `shadow.overlay` |

Rules:

- Single tokens use only types Figma variables can hold: `color`, `dimension`, `number`, `fontWeight`, `fontFamily`, `string`, `duration`.
- Composite tokens are `typography` (font family, size, line height and weight) and `shadow` (a list of layers with color, offsets, blur and spread). Every field is an alias, so a composite follows the theme and density of the tokens it refers to; it can't refer to different tokens in different modes. They become Figma text and effect styles with every field bound to its variable. See [ADR 0013](adr/0013-composite-tokens.md).
- Semantic color and dimension tokens must alias primitives.
- Every mode of a collection defines exactly the same tokens. Tests enforce this.
- Components bind to semantic tokens. Component-level tokens will be added only when a real customization need appears.

Interaction tokens, which Select, Input, Field and Dialog use:

| Token                  | Used for                                                      |
| ---------------------- | ------------------------------------------------------------- |
| `color.border.strong`  | The boundary of a control people type or choose into          |
| `color.invalid.border` | The stroke of a control marked invalid                        |
| `color.invalid.fg`     | The text of an error message, such as a field's               |
| `color.item.bg-active` | The option the keyboard or pointer is on                      |
| `color.item.indicator` | The mark on a selected option                                 |
| `color.backdrop`       | The translucent layer behind a modal dialog, over the page    |
| `shadow.overlay`       | A layer above everything, such as a select's list or a dialog |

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

Tests check WCAG AA in both themes: 4.5:1 for text on every button variant, on surfaces and on the active option, and for error text on the canvas and on surfaces, and 3:1 for what identifies a control or its state, such as a control's boundary, the invalid stroke and the selected indicator.

## System preferences

Platform CSS, not the design, answers the system's preferences, because they exist only on the web:

- **Reduced motion.** Transitions stop under `prefers-reduced-motion: reduce`.
- **Forced colors.** The browser replaces colors and removes box shadows, which draw strokes, so platform CSS draws them again with system colors: a `ButtonText` border on a select's trigger and a `FieldText` border on an input, dashed when invalid, `GrayText` when disabled, a `Highlight` outline on the active option and a `Highlight` selected indicator.

Browser tests emulate both and check the computed styles in every engine.
