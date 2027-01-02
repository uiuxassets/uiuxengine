# 0073: Field colors

## Status

Accepted for 0.14.0.

## Context

Input, Textarea, Search Field, Select's trigger and Checkbox had the surface's fill and `color.border.strong`, a stroke of about 4:1. In an application with many of them, such as an inspector or a settings page, the strokes were the strongest thing on the screen, stronger than the text they hold.

They also looked alike, though they do different things. An Input is a place to type into. A Select is a button that opens a list.

A softer stroke has a cost. WCAG 2.2 asks for 3:1 for the visual information needed to identify a control ([1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)), and for a field without a visible label, that can be its boundary.

## Decision

### Two tokens for what a person types into

| Token                | Light         | Dark          | On the surface, light and dark |
| -------------------- | ------------- | ------------- | ------------------------------ |
| `color.field.bg`     | `neutral.50`  | `neutral.950` | Slightly darker                |
| `color.field.border` | `neutral.300` | `neutral.700` | 1.5:1 and 1.8:1                |

Input, Textarea and Search Field use them. A read-only Input or Textarea has `color.bg.surface` instead, so it lies flat and doesn't look like something to fill in.

### A Select looks like the button it is

Its trigger has the fill, the text color and the border of a secondary Button, `color.action.secondary.*`. In dark, `color.action.secondary.bg` is `neutral.850`, slightly lighter than the surface, so a button stands out from it and a field sinks into it.

`color.action.disabled.bg` is `neutral.900` in dark, the surface's own color. A disabled control must not be lighter than one that works.

### A Checkbox keeps the strong border

An empty box has nothing but its boundary to show that it is there, so it has the field's fill with `color.border.strong`. That token is `neutral.450` in light and `neutral.550` in dark, which is softer than `neutral.500` and still 3.2:1 on the surface.

### More contrast for those who ask

Under `prefers-contrast: more`, platform CSS gives the three fields and Select's trigger `color.border.strong`. The system's setting exists for this, and it needs nothing from the application.

### What is checked, and what isn't

`contrastPairs` has default and muted text on `color.field.bg` at 4.5:1, and `color.border.strong` at 3:1. It doesn't have `color.field.border`, because by default that is under 3:1. The docs say so, and say how a project gets the stronger border for everyone ([DESIGN-SYSTEM.md](../DESIGN-SYSTEM.md#field-borders)).

## Alternatives considered

- **The strong border, only softer.** At 3.2:1 it is still the strongest line in a dense panel.
- **No border, only a fill.** The fill differs from the surface by about 1.1:1, so a field would disappear on a poor screen.
- **The field tokens for Select too.** Then nothing says which control takes text and which opens a list.
- **Tokens named after components,** such as `color.input.bg`. Components bind to what a color means, and three of them share this one ([ADR 0045](0045-component-customization.md)).
- **A `contrast` mode in `color-mode`.** It would double the modes for one border. It can come when more than borders have to change.

## Consequences

- A field's default boundary doesn't meet 3:1. Each field should have a visible label, which Field gives it, and a product that has to meet 1.4.11 by the boundary alone points the token at a stronger color.
- Secondary Buttons and the chosen Segment are slightly lighter in dark, as they share the token.
- The palette has three more steps, `neutral.450`, `550` and `850`.
- A token override file that changed `color.border.strong` to restyle fields now changes Checkbox only, and needs the field tokens as well.
