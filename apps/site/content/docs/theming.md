# Theming and density

Colors, radius, type, spacing and motion are design tokens, published as CSS variables. Every component follows them, in React and in Figma. You choose between their values in three ways:

- **Color mode** is light or dark, and only changes colors.
- **Density** is how tightly your application is set.
- **Theme** is the whole look: colors, radius, strokes, fonts, motion and icon style. The Engine has one, and [your own values](#your-own-theme-and-density) change it.

Try the switches at the top of this page: they set the same attributes on this site.

## Color mode

```html
<html data-uiux-color-mode="light">
<html data-uiux-color-mode="dark">
```

Without `data-uiux-color-mode`, colors follow the system preference (`prefers-color-scheme`). The attribute works on any element, so a panel can be dark inside a light page:

```html
<aside data-uiux-color-mode="dark">…</aside>
```

## Density

Density is a property of the application, not of a component. It changes control heights, padding, gaps, font sizes, line heights and icon sizes together:

```html
<html data-uiux-density="compact">
<html data-uiux-density="standard">
<html data-uiux-density="comfortable">
```

Without `data-uiux-density`, density is `standard`. Like the color mode, it applies to the subtree of the element that sets it, so a dense table can sit in a standard page.

Text sizes come from one type ramp that each density shifts by a step: body and control text at `md` is 13/18 in compact, 14/20 in standard and 16/24 in comfortable. Components use text styles by role, such as `text.body.md`, `text.control.md` and `text.heading.md`, rather than font sizes.

A component's `size` (`sm`, `md`, `lg`) stays local and combines with density: a medium Button is 24 px high in compact, 28 px in standard and 32 px in comfortable. A small control is 20 px high in compact, the least any control may be, and every other one is at least 24 px. WCAG 2.2 asks for targets of 24 px, or smaller ones spaced so that a 24 px circle on each touches no other target ([2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)), so leave at least 4 px around small controls in compact.

## Tokens

Variables are named `--uiux-` and the token's path with dashes, for example:

| Token                     | Variable                         |
| ------------------------- | -------------------------------- |
| `color.action.primary.bg` | `--uiux-color-action-primary-bg` |
| `color.fg.muted`          | `--uiux-color-fg-muted`          |
| `radius.control`          | `--uiux-radius-control`          |
| `control.height.md`       | `--uiux-control-height-md`       |

Tokens come in five collections: `primitives` (the raw palette and scales), `color-mode` (semantic colors, in light and dark), `theme` (radius, strokes, fonts, icon style and motion), `density` (sizes, in three densities) and `styles` (composite typography and shadows). Components only use semantic tokens, never primitives, so changing a semantic token changes every component that uses it.

Use the variables in your own CSS to match the Engine:

```css
.panel {
  background: var(--uiux-color-bg-surface);
  color: var(--uiux-color-fg-default);
  border-radius: var(--uiux-radius-control);
  box-shadow: inset 0 0 0 1px var(--uiux-color-border-default);
}
```

The tokens are also published without components: `@uiuxengine/tokens/tokens.css` for CSS, and DTCG files in `@uiuxengine/tokens/dtcg/` for other tools.

## Your own theme and density

A token override file changes color, theme and density tokens for your whole project: its CSS, its manifest, and the Figma variables the plugin syncs. Make one in the [token editor](/tokens/), which previews every change on sample components and on each component's page, and exports `uiuxengine.tokens.json`:

```json
{
  "$schema": "https://uiuxengine.com/schema/tokens-v3/token-overrides.json",
  "tokenOverridesVersion": 3,
  "engineVersion": "0.13.0",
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
        "control": { "height": { "md": { "$type": "dimension", "$value": "{size.32}" } } }
      }
    },
    "theme": {
      "default": {
        "duration": { "movement": { "$type": "duration", "$value": "{duration.fast}" } }
      }
    }
  }
}
```

Name it in `uiuxengine.config.ts` and generate:

```ts
export default defineConfig({ tokens: "uiuxengine.tokens.json" });
```

```sh
npx @uiuxengine/cli generate
```

What the file can say:

- **Overrides** point a `color-mode`, `theme` or `density` token, in one mode, at a primitive of the same type: one of the Engine's, such as `palette.blue.700` or `size.32`, or one of yours. They never hold a value of their own, so every value has a name designers can find in Figma.
- **Your primitives** are colors (`#rrggbb` or `#rrggbbaa`), pixel dimensions and durations in milliseconds, under your namespace. The Engine's primitives can't be changed, because every Engine token that points at one would change with it.
- **Checks.** `generate` refuses a token or primitive that doesn't exist, a value of the wrong type, and a control height below 20 px. It follows a token the Engine renamed and says so. It warns when text or an indicator drops below AA contrast.

Your primitives become the variables `--acme-brand-600` and so on, and the overrides follow the Engine's CSS in the generated file, in every mode they name, including the system's dark mode. In Figma, the plugin updates the Engine's variables in place and adds your primitives as an "Acme primitives" collection, hidden from publishing like the Engine's. Remove an override and the next sync puts the Engine's value back.

`theme` has one mode, `default`. More themes and densities aren't supported yet.

## Motion

Two theme tokens set how long a change takes: `duration.feedback` for a control's answer to the pointer, and `duration.movement` for something that moves, such as the underline of a tab list. People who ask their system for reduced motion get no transitions, whatever you set.

## Changing tokens in CSS

For a change in your app only, override a semantic variable after the Engine's stylesheet. This selector applies the value in light and dark, whether the page or the system chooses:

```css
:root:not([data-uiux-color-mode]),
[data-uiux-color-mode] {
  --uiux-color-action-primary-bg: #6d28d9;
  --uiux-color-action-primary-bg-hover: #5b21b6;
  --uiux-color-action-primary-bg-pressed: #4c1d95;
}
```

To set a color for one mode only, use `[data-uiux-color-mode="dark"]`, and for the system's dark mode, `:root:not([data-uiux-color-mode])` inside `@media (prefers-color-scheme: dark)`.

CSS overrides change your app, not your Figma file, which keeps the Engine's tokens. To change both, use a token override file.

## Changing a component's CSS

Generated component CSS wraps every variant and state condition in `:where()`, so a component's root rules have the specificity of one class, and its part rules one class and one attribute. Your own rules with the same specificity, loaded later, win:

```css
.uiux-button {
  border-radius: 999px;
}

.uiux-button > [data-uiux-part="label"] {
  letter-spacing: 0.01em;
}
```

Part names, such as `label`, are stable: they're listed in each component's design, appear as `data-uiux-part` in the DOM, and are stored on the matching Figma layers. Like token overrides, component CSS doesn't reach Figma. To change a component everywhere, change its definition: see [Your own components](/docs/own-components/).
