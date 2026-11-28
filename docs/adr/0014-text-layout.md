# 0014: Text layout

## Status

Accepted. Core, CSS and React tests verify it, including real wrapping and truncation in a browser. The Figma projection is implemented and covered by planner tests and by the self-test, which checks it in Figma desktop.

## Context

A text part has content and type properties, and nothing about how it takes space:

- CSS emits `white-space: nowrap` for every text part, so text never wraps.
- Figma text nodes get `textAutoResize = "WIDTH_AND_HEIGHT"`, which hugs the content and doesn't wrap either.
- A contract can cap a text prop with `maxLength`, but that limits content, not layout. The Card's description at a 320px maximum width already shows the gap: the longer the text, the wider the card, up to its maximum width, where the text overflows.

Production components need wrapping body text, labels that truncate in narrow containers, and a fixed number of lines in list rows and table cells. Each of these has to mean the same in CSS, in Figma and for specs, and the model must not become CSS.

Typography tokens hold type properties only ([ADR 0013](0013-composite-tokens.md)). Wrapping and truncation belong to the part, because the same text style wraps in a card and truncates in a row.

## Decision

### Model

A text node takes an optional `layout`. Leaving it out keeps one line that hugs its content:

```ts
{
  kind: "text",
  id: "description",
  content: { prop: "description" },
  layout: {
    wrap: "words",     // "none" (default) or "words"
    truncate: "end",   // "none" (default) or "end", an ellipsis where the text is cut
    maxLines: 3,       // with truncate "end"; more than 1 needs wrap "words"
    width: "fill",     // hug (default), fill or { fixed }, plus minWidth and maxWidth
  },
}
```

- `wrap: "words"` breaks between words. A word longer than the line breaks anywhere, so text can't push its container wider.
- `truncate: "end"` cuts the text with an ellipsis: on its one line when it doesn't wrap, or on line `maxLines` when it does.
- Rules change these through `layout`, like any other override: `set: { body: { layout: { maxLines: 2 } } }`.

### Validation

Each rule is checked against the layout it produces, so the result means the same on every platform:

- Text that wraps or truncates needs a width its container decides: `fill` or fixed.
- Text that neither wraps nor truncates hugs: no `fill`, fixed or maximum width. Figma wraps any text with a set width, so such a text would wrap in Figma and overflow in CSS.
- `maxLines` is a whole number of at least 1 and needs `truncate: "end"`. More than one line needs `wrap: "words"`, and a text that wraps and truncates needs `maxLines`.

### Projections

| Model                   | CSS                                                                         | Figma                                                   |
| ----------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------- |
| No layout               | `white-space: nowrap`                                                       | `textAutoResize = "WIDTH_AND_HEIGHT"`                   |
| `wrap: "words"`         | `white-space: normal; overflow-wrap: anywhere`                              | `textAutoResize = "HEIGHT"` with a fill or fixed width  |
| `truncate: "end"`       | `overflow: hidden; text-overflow: ellipsis`                                 | `textTruncation = "ENDING"`, `maxLines = 1` unless set  |
| `maxLines: n`, wrapping | `display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: n` | `maxLines = n`                                          |
| `width`, limits         | flex item sizing, as for frames; `fill` along the row adds `min-width: 0`   | `layoutSizingHorizontal`, `minWidth`, `maxWidth`, bound |

- An override sets only the groups it changes (wrapping, truncation, line clamp, sizing), each in full, so rules combine through the cascade.
- In the plugin, a text's width, limits and line count are present only when the design sets them, so existing text nodes read back unchanged and files synced before this change show no updates.
- Specs carry content only. A spec can't change how a part wraps, because layout is design data. `maxLength` stays the contract's content limit, and `describeRuntime` reports it in each component's schema, so agents can write text that fits.
- Figma's sample text is the placeholder, so a design can set a long placeholder to show wrapping.

### Deferred

Frame `clip` is not part of this decision. Figma frames clip by default and the plugin doesn't manage clipping today, so adding it would change the state of every existing frame. It comes with the first component that needs it.

### Tests

- Core: CSS for each projection, overrides, resolution and every validation rule.
- React: every text part in every preview case has the computed wrapping, truncation, line clamp and fill its design describes. With long text, the fixture Card's description wraps at the card's 320px width and stops at three lines, and the fixture list item's label stays on one truncated line inside a 240px row.
- Figma: the planner gives only those two texts a width and a line limit. The self-test checks their resize mode, sizing and truncation in Figma, and that long text gives three lines in the card and one in the list item without making either wider.

## Consequences

- The new fields are optional and default to today's behavior, so the manifest version stays 1 ([ADR 0009](0009-version-policy.md)) and existing designs don't change.
- `white-space: nowrap` becomes the explicit default of a text without layout rather than a fixed rule in the CSS generator.
- Measuring text is still the platform's job. Core decides what may wrap and where it may stop, never where lines break.
- Hyphenation, balanced wrapping, vertical text and right-to-left layout are out of scope until a component needs them.
