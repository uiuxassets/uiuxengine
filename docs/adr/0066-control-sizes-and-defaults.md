# 0066: One size scale for controls, and smaller defaults

## Status

Accepted for 0.14.0. The values were chosen in the Engine's Figma file, in a design of uiuxengine.com made from the defaults alone.

## Context

An interface made from the Engine's defaults should look finished without overrides. Designing uiuxengine.com that way showed where it didn't:

- A Button had three sizes, and an Input, a Select and a Segmented Control next to it had one, so a small toolbar couldn't hold them.
- Controls were larger than a dense application wants, and a fourth, smaller size would have left four names to learn for one scale.
- A Link had a minimum height, which pushed a row of them apart, and only the accent color, which is too loud for a footer.
- Body text had no strong style, so "Early preview" in a footer was text taken off its style.

## Decision

### The scale

`control.*` and `icon.size` keep three steps, `sm`, `md` and `lg`. In px, small, medium and large:

| Token                  | Compact    | Standard   | Comfortable |
| ---------------------- | ---------- | ---------- | ----------- |
| `control.height`       | 20, 24, 28 | 24, 28, 32 | 28, 32, 36  |
| `control.padding-x`    | 4, 6, 8    | 6, 8, 10   | 8, 10, 12   |
| `control.padding-icon` | 4, 5, 6    | 5, 6, 7    | 6, 7, 8     |
| `control.gap`          | 2, 3, 4    | 4, 5, 6    | 5, 6, 7     |
| `icon.size`            | 12, 14, 16 | 14, 16, 18 | 16, 18, 20  |
| `layout.gap`           | 4, 8, 12   | 8, 12, 16  | 12, 16, 20  |

`radius.control` is 3 px, and `radius.control-inner` is 1 px, which keeps a track's corners concentric ([ADR 0048](0048-composite-navigation.md)). The primitives gain `size.3` and `size.7`.

**No `xs`.** A step of a density is the next density's smaller one, so compact `sm` is the extra small control. An application that is dense everywhere picks compact, and doesn't write `xs` on every control.

**The least height is 20 px.** That is under the 24 px target of WCAG 2.2, which allows it when a 24 px circle on each target touches no other ([2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)). So small controls in compact need 4 px around them. uiuxengine.com is checked with axe's `target-size` rule. A Splitter's drag area is 24 px in every density, because it lies next to other targets ([ADR 0049](0049-splitter.md)).

### `size` on every control

Button, LinkButton, Input, Select, Segmented Control and Textarea have `size`, `md` by default, from one definition in `packages/components/src/control.ts`. Controls of one size are equally high in every density, and a browser test measures them in a row.

- **Input and Select** have a Button's height, padding, gap and icon size. A side with an icon uses `control.padding-icon`, as a Button's does ([ADR 0041](0041-icon-side-padding.md)). A Select's list keeps one size: it is a menu over the page, not a control in the row.
- **A Segmented Control's track** has the height, and its segments fill what the 2 px inset leaves.
- **A Textarea** takes the padding and the text size. Its height is its lines'.

### A prop the owner sets

A segment's size is its control's. Written on each segment it could disagree, so nobody writes it there:

```ts
// segment.contract.ts
size: prop.enum(CONTROL_SIZES, { default: "md", setBy: "owner" });

// segmented-control.design.ts, on the slot
itemProps: { size: "size" },
```

- **`setBy: "owner"`** on an enum or a boolean prop says that the component holding this one sets it, as a state without an event is set ([ADR 0024](0024-component-state-and-events.md)). It needs a default, is in no JSON Schema, and a spec that sets it is rejected.
- **`itemProps`** on a slot gives every item a value from an enum prop of the owner. Every component the slot accepts must have that prop, set by its owner, with each of the owner's values, and a slot can't leave one out. So a slot that takes `"any"` has no `itemProps`.
- **A boolean is off unless the slot sets it.** Its default is `false`, and only some of the items need to have it: Nav's `iconOnly` is a prop of its items, and not of its groups.
- **In React** the owner passes the value through its context. **In Figma** each variant of the owner holds items of its own size.
- **An indicator allows such an axis,** because every item has the same value, so one layer still has one look. No rule on the prop may change the fill, stroke, shadow or radius that the layer draws.

### Link

- **No minimum height.** A link is as high as its text, and the space between links is the layout's. Its guideline asks for 24 px from one to the next.
- **`tone`:** `accent`, the link color, or `muted`, which is `color.fg.muted` and turns to `color.fg.default` on hover.
- **`size`:** `sm` or `md`, the body text style of a link on its own. An inline link keeps its sentence's font.

### Text

- **`size`:** `sm` or `md`.
- **`weight`:** `regular` or `strong`, on the styles `text.body-strong.{sm,md,lg}`, which use a new theme token, `font.weight.strong`, 600 by default.

## Alternatives considered

- **`xs` on every control.** Four names for a scale whose smallest step exists in compact.
- **A Segmented Control taller than a Button,** with segments of a Button's height. They wouldn't line up in a row.
- **The size in the segment's state.** A state is what a component is in, and may change on its own. Its look would be a state dimension, which multiplies Figma's variants the same way and says less.
- **CSS alone,** with `.uiux-segmented-control[data-uiux-size] .uiux-segment`. Figma and specs wouldn't know it.
- **`weight` with four values.** One strong weight is enough for body text, and a heading is another component.

## Compatibility

- **`manifestVersion` goes from 6 to 7.** A reader of 6 would ignore `itemProps` and draw every item at its default.
- **Every control is smaller,** and so are radii and gaps. A project that wants the earlier sizes sets them in its token override file ([ADR 0039](0039-project-token-overrides.md)).
- **A link on its own has body text's font in the browser too,** not the font around it. A link in a heading or a caption is `inline`.

## Consequences

- A row of controls lines up by giving them one `size`.
- The size of an item is never written twice, and other components with items can use the same binding.
- A Select has 30 variants in Figma, a segment 18 and a link 24.
