# @uiuxengine/react

React components for [UI/UX Engine](https://uiuxengine.com), the interface engine where one serializable definition per component drives React, Figma and agent specs. Its foundation is open source under the MIT license. Icons come from [UI/UX Icons](https://uiuxicons.com).

> Early preview. APIs may change before 1.0.

```sh
npm install @uiuxengine/react @uiuxicons/react react react-dom
```

```tsx
import "@uiuxengine/react/styles.css";
import { Button } from "@uiuxengine/react";
import { IconPlay } from "@uiuxicons/react/icons/play";

export function Toolbar() {
  return <Button variant="primary" label="Run analysis" icon={IconPlay} onPress={run} />;
}
```

`styles.css` holds the tokens, both color modes, the three densities and every component's CSS. Set `data-uiux-color-mode="light|dark"` and `data-uiux-density="compact|standard|comfortable"` on any element to change them for that subtree.

`@uiuxengine/react/runtime` renders validated declarative specs, the JSON an agent writes, with `SpecRenderer` and an action registry.

- [Installation](https://uiuxengine.com/docs/installation/)
- [Components](https://uiuxengine.com/components/)
- [Specs for agents](https://uiuxengine.com/docs/agents/)

MIT licensed. "UI/UX Engine" is a trademark of UI/UX Assets; see [TRADEMARKS.md](https://github.com/uiuxassets/uiuxengine/blob/main/TRADEMARKS.md).
