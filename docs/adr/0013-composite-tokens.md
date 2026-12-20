# 0013: Composite tokens

## Status

Accepted. The Figma self-test passes with the styled card fixture.

- **Amended for 0.5.0 by [ADR 0042](0042-type-ramp.md).** The text styles are caption, body, control, heading and code, read from one type ramp in the `density` collection. `control.font-size.*` and `control.line-height.*` are renamed `font.size.*` and `font.line-height.*`.

## Context

`TokenType` in `packages/tokens/src/types.ts` held only values that a Figma variable can hold. Composite types, such as typography and shadows, were left out on purpose. As a result:

- Every text part bound font family, size, line height and weight one by one. The card and list item fixtures repeated the same bindings on each text part, and nothing kept them consistent.
- There was no elevation. A shadow couldn't be expressed, and a part with a shadow can also have a focus ring ([ADR 0011](0011-state-model.md)).
- Figma designers saw variables, but no text or effect styles, which is what they normally use.

Figma variables can't hold composites. Text styles and effect styles can, and their fields can be bound to variables, so styles still follow modes.

## Decision

### Format

- **Two composite types in DTCG format.**
  - `typography` holds `fontFamily`, `fontSize`, `lineHeight` and `fontWeight`. More fields, such as letter spacing, are additive.
  - `shadow` is always a list of layers, the first drawn on top. Each layer is `{ color, offsetX, offsetY, blur, spread, inset? }`.
- **Every field is an alias to a single-value token of the field's type.** `createTokenResolver` rejects literals, aliases to the wrong type, and a composite that is itself an alias. `inset: true` is part of the type but rejected until something needs an inner shadow.
- **Composites live in a mode-less `styles` collection.** They follow theme and density through the tokens they refer to. A composite can't refer to different tokens in different modes; when that's needed, add a mode-dependent single-value token and refer to it.
- `resolveComposite(path, modes)` resolves every field. A test resolves each composite for every theme and density combination.

### Design definitions

- A text style gains `typography: token("text.body.md")`. A part that uses it sets none of the font fields, in its base style or in any rule.
- A frame style gains `shadow: token("shadow.raised")` or `"none"`.
- `validateDesign` rejects mixing typography with font fields on one part, a composite where a single value goes, and a single value where a composite goes.

### CSS

- Composites emit no custom properties. `emitCSS(contract, design, collections)` expands them where they are used.
- Typography becomes `font-family`, `font-size`, `line-height` and `font-weight`, each the `var()` of its field's token.
- A part that uses a shadow anywhere composes it with its stroke into one `box-shadow`. The base sets two private properties, `--_uiux-shadow` and `--_uiux-stroke`, and `box-shadow: var(--_uiux-shadow), var(--_uiux-stroke)`. Rules set only the property they change, so a rule that changes the stroke keeps the shadow. Parts without a shadow keep a plain `box-shadow` for the stroke, so their CSS is unchanged.
- A browser test checks that the card's computed font and `box-shadow` match the resolved composites under every `data-uiux-theme` and `data-uiux-density`.

### Figma

- Each typography token becomes a local text style named after its path (`text/body/md`), with all four fields bound to variables. Each shadow token becomes an effect style (`shadow/raised`) with one drop shadow per layer, every field bound.
- Styles are managed like variables: the Engine id (the token key) in shared plugin data, and a `style` change kind in the three-way diff. A style's state is its name, description and bindings. The resolved values in the default modes go into the plan as `literal`, because Figma needs a loaded font and starting values, but they aren't compared.
- A text node with typography uses the text style instead of its own font fields, so its state is `textStyle` plus the fill. A frame with a shadow uses the effect style. A text part that changes typography by axis switches styles between variants.
- The `styles` collection has no variable collection in Figma.
- The self-test requires the Engine styles to be in sync, just like variables, and never writes them.

### Verified in Figma

From the plugin typings:

- Text styles can bind `fontFamily`, `fontSize`, `fontStyle`, `fontWeight`, `letterSpacing`, `lineHeight`, `paragraphSpacing` and `paragraphIndent`.
- Every drop shadow field the format uses can be bound: `color`, `offsetX`, `offsetY`, `radius` (blur) and `spread`.
- Figma documents that `spread` applies only to frames, components and instances with a visible fill and `clipsContent` enabled.

The self-test checks against the real API, and all of these hold:

- every text style binds all four fields and every shadow layer binds all five;
- every styled part uses its Figma style and reads back as applied;
- an instance inside a frame with explicit theme and density modes shows the values of those modes, for dark with compact and for light with comfortable;
- `setBoundVariableForEffect` returns bound numbers as 0, and Figma stores the variable's value only when a binding is new, not when an effect is rewritten with the same binding. The plugin writes a style's layers unbound first, then bound, so updated styles keep their values.

### Fixture

The card's title uses `text.control.md`, its description and meta use `text.body.md`, and its root has `shadow.raised` together with its stroke. Its selected rule changes only the stroke.

## Consequences

- The manifest gains two token types, with composite fields as `{ alias }` objects like other aliases. Nothing has been published, so the manifest version stays 1 ([ADR 0009](0009-version-policy.md)).
- Text components can use named type styles instead of repeating bindings. Button's label uses `text.control.<size>`.
- `emitCSS` needs the token collections, to expand composites.
- The "Composite tokens aren't synced yet" note in the sync report is gone.
- Syncing the Engine manifest creates five styles and three tokens in Figma (`color.shadow.ambient`, `color.shadow.key`, `font.weight.body`), plus four translucent black primitives.
