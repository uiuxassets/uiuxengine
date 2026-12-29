# @uiuxengine/tokens

Design tokens for [UI/UX Engine](https://uiuxengine.com): primitives, light and dark colors, the theme, compact, standard and comfortable density, and typography and shadow styles. Written as data, emitted as CSS variables, DTCG JSON and Figma variables.

> Early preview. APIs may change before 1.0.

```sh
npm install @uiuxengine/tokens
```

```css
@import "@uiuxengine/tokens/tokens.css";

.panel {
  background: var(--uiux-color-bg-surface);
  color: var(--uiux-color-fg-default);
  padding: var(--uiux-control-padding-x-md);
}
```

- `tokens.css`: every token as a `--uiux-*` variable, switched by `data-uiux-color-mode` and `data-uiux-density`.
- `dtcg/*.json`: the same tokens in the Design Tokens Community Group format.
- The package entry exports the collections as data, plus `token()` for design definitions.

Most apps get this CSS through `@uiuxengine/react/styles.css`. See [Theming and density](https://uiuxengine.com/docs/theming/).

MIT licensed. "UI/UX Engine" is a trademark of UI/UX Assets; see [TRADEMARKS.md](https://github.com/uiuxassets/uiuxengine/blob/main/TRADEMARKS.md).
