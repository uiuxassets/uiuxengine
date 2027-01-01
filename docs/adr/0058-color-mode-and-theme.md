# 0058: Color mode, theme and density

## Status

Accepted for 0.11.0.

## Context

An application makes three separate choices about how the Engine looks: whether it is light or dark, how tightly it is set, and what its look is. When light and dark are the modes of a collection called `theme`, two of those choices share one word:

- **A second look has nowhere to go.** A theme called Luna would be a mode next to `light` and `dark`, though it needs a light and a dark version of its own.
- **Values that don't differ are written twice.** Radius, strokes, fonts and the icon defaults are the same in light and dark, but every mode of a collection defines the same tokens, so both modes hold them, and an override has to be made in both.

Motion had no place at all. Components used the primitives `duration.fast` and `duration.normal`, so a project couldn't change how its components move, though everything else about their look is a semantic token.

## Decision

### Three words

- **Color mode** is `light` or `dark`. It only changes colors.
- **Theme** is the whole look: colors, radius, strokes, fonts, motion and icon style. There is one theme, `default`.
- **Density** is `compact`, `standard` or `comfortable`. It changes sizes and spacing.

```html
<html data-uiux-color-mode="dark" data-uiux-density="compact"></html>
```

- **`color-mode`** is a collection with the modes `light` and `dark`, and holds `color.*`. Without `data-uiux-color-mode`, colors follow `prefers-color-scheme`.
- **`theme`** is a collection with the mode `default`, and holds `radius.*`, `stroke.*`, `font.*`, `icon.*` and `duration.*`. It has no attribute.
- **`data-uiux-theme` is reserved** for choosing a theme, and does nothing. `theme`, `colorMode` and `density` can't be names of props, slots or states.
- **A theme isn't only its colors.** Radius, fonts and motion belong to it, and a project overrides single values of it in its token override file ([ADR 0039](0039-project-token-overrides.md)). A separate word for them, such as style, would make a project combine two choices that are designed together.

Token paths and variables don't name their collection, so `--uiux-color-*` and `--uiux-radius-*` don't depend on this.

### Motion is part of the theme

- **`duration.feedback`** is a control's answer to the pointer, such as hover. **`duration.movement`** is something that moves, such as a sliding indicator ([ADR 0048](0048-composite-navigation.md#sliding-indicators)).
- **Both are 0 ms,** the primitive `duration.none`. An interface that people work in all day answers at once: a hover that fades in looks slow, and a selection that slides is still moving when the next key comes. A project that wants motion points them at `duration.fast` and `duration.normal`, and every component moves.
- **Components use only these,** in platform CSS as in designs. A test reads every component's CSS for primitives, and allows them only in a shadow's layers.
- **A project's primitives can be durations,** in milliseconds, so an override isn't limited to the Engine's own speeds.
- **Reduced motion isn't a token.** It is a person's setting, so platform CSS answers it whatever the tokens say, and no theme or override can bring motion back. A test gives every component five-second durations and checks that nothing transitions when motion is reduced. Button's spinner slows down instead of stopping, because it says that something is happening.

## Alternatives considered

- **`appearance`.** Radix Themes and Apple use it for light and dark. In CSS, `appearance` is the property that turns off native control styling, and in plain English it could as well mean the theme.
- **`color-scheme`.** It is CSS's own word, for the property and the media query. In Material Design a color scheme is the whole set of color roles, so it could be read as the palette, and `data-uiux-color-scheme` next to the `color-scheme` property would suggest that one sets the other.
- **`mode`.** Density has modes too, and so does every Figma collection.
- **Light and dark as themes.** Each new look would then add two themes, and switching to dark would mean knowing which theme is the dark version of the current one.

## Compatibility

- **Attributes.** `data-uiux-theme` no longer selects light or dark. Pages set `data-uiux-color-mode`.
- **Token override files** key colors by `color-mode` and everything else in the look by `theme.default`, so `tokenOverridesVersion` is 3, with its own schema folder.
- **Figma.** Collections are recreated: "Color mode" has the modes light and dark, and "Theme" has one.
- **`@uiuxengine/tokens`** exports `colorMode` and the types `ColorMode` and `ColorModeTokenPath`.

## Consequences

- Choosing dark, choosing a density and, later, choosing a theme are independent, in CSS and in Figma.
- A radius or a font is written and overridden once.
- Themes need their own decision, on how a theme's colors combine with light and dark in CSS, Figma and override files. The likely shape is that each theme holds its light and dark colors, and the color mode picks between them.
