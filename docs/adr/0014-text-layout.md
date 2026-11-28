# 0014: Text layout

## Status

Proposed. Nothing is implemented. This is the next architectural milestone before production components ([ROADMAP.md](../ROADMAP.md)).

## Context

A text part has content and type properties, and nothing about how it takes space:

- CSS emits `white-space: nowrap` for every text part, so text never wraps.
- Figma text nodes get `textAutoResize = "WIDTH_AND_HEIGHT"`, which hugs the content and doesn't wrap either.
- A contract can cap a text prop with `maxLength`, but that limits content, not layout. The Card's description at a 320px maximum width already shows the gap: the longer the text, the wider the card, up to its maximum width, where the text overflows.

Production components need wrapping body text, labels that truncate in narrow containers, and a fixed number of lines in list rows and table cells. Each of these has to mean the same in CSS, in Figma and for specs, and the model must not become CSS.

Typography tokens hold type properties only ([ADR 0013](0013-composite-tokens.md)). Wrapping and truncation belong to the part, because the same text style wraps in a card and truncates in a row.

## Decision (proposed)

### Model

A text node gains optional layout fields. Leaving them out keeps today's behavior:

```ts
{
  kind: "text",
  id: "description",
  content: { prop: "description" },
  wrap: "words",            // "none" (default) or "words"
  maxLines: 2,              // with wrap "words"; 1 with wrap "none" means a single truncated line
  truncate: "end",          // "none" (default) or "end", an ellipsis where the text is cut
  layout: { width: "fill", minWidth: 0 },
}
```

- `wrap: "words"` breaks between words. A word longer than the line breaks anywhere, so text can't push its container wider.
- `maxLines` limits the lines shown. Without `truncate: "end"` the rest is clipped, which is rarely wanted, so validation may require `truncate` with `maxLines`.
- Text sizing uses the frame vocabulary: `hug`, `fill` or `{ fixed }`, and min and max widths. A text part that wraps or truncates needs a width that its container decides: `fill`, `fixed` or a `maxWidth`. Validation reports a wrapping text that hugs inside a parent that hugs, because nothing limits its width.
- Frames gain `clip: true` for content that must not draw outside them. It is separate from text truncation.
- Rules can change all of these, like any other override.

### Projections

| Model                  | CSS                                                                     | Figma                                                  |
| ---------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------ |
| `wrap: "none"`         | `white-space: nowrap`                                                   | `textAutoResize = "WIDTH_AND_HEIGHT"`                  |
| `wrap: "words"`        | `white-space: normal; overflow-wrap: anywhere`                          | `textAutoResize = "HEIGHT"` with a fill or fixed width |
| One truncated line     | `overflow: hidden; text-overflow: ellipsis`, and `min-width: 0` on fill | `textTruncation = "ENDING"`, `maxLines = 1`            |
| `maxLines: n` with end | `-webkit-line-clamp: n` with `display: -webkit-box`, or `line-clamp`    | `textTruncation = "ENDING"`, `maxLines = n`            |
| Text sizing            | Flex item sizing, as for frames                                         | `layoutSizingHorizontal`, `minWidth`, `maxWidth`       |
| Frame `clip`           | `overflow: hidden`                                                      | `clipsContent = true`                                  |

- Specs carry content only. A spec can't change how a part wraps, because layout is design data. `maxLength` stays the contract's content limit. `describeRuntime` already reports it in each component's schema, so agents can write text that fits.
- Figma's sample text is the placeholder, so a design can set a long placeholder to show wrapping.

### To verify before acceptance

- In Figma: whether a text that fills inside an auto layout frame that hugs and has a `maxWidth` wraps at that width; whether `maxLines` truncates text bound to a TEXT component property after an instance overrides it; and how truncated text reads back.
- In CSS: that a filling text in a flex row truncates only with `min-width: 0`, and that line clamping matches the line height of the typography token in every density.
- A fixture: the Card's description wraps at the card's maximum width and stops at 3 lines, and a list item's label truncates to one line in a narrow list. The three conformance suites compare them, and the self-test checks the Figma side.

## Consequences

- The new fields are optional and default to today's behavior, so the manifest version stays 1 ([ADR 0009](0009-version-policy.md)) and existing designs don't change.
- `white-space: nowrap` becomes the explicit default of `wrap: "none"` rather than a fixed rule in the CSS generator.
- Measuring text is still the platform's job. Core decides what may wrap and where it may stop, never where lines break.
- Hyphenation, balanced wrapping, vertical text and right-to-left layout are out of scope until a component needs them.
