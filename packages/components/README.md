# @uiuxengine/components

The component definitions of [UI/UX Engine](https://uiuxengine.com), as data: each component's contract and design, its generated CSS, and `uiuxengine.manifest.json`, the one machine-readable description of every token and component that the Figma plugin and agents read.

> Early preview. APIs may change before 1.0.

```sh
npm install @uiuxengine/components
```

```ts
import { buttonContract } from "@uiuxengine/components";
import manifest from "@uiuxengine/components/uiuxengine.manifest.json" with { type: "json" };
```

- `components.css`: the CSS generated from every design, without tokens.
- `uiuxengine.manifest.json`: tokens, contracts, designs and content hashes, versioned.
- No framework dependency. React components are in `@uiuxengine/react`.

See [Components](https://uiuxengine.com/components/).

MIT licensed. "UI/UX Engine" is a trademark of UI/UX Assets; see [TRADEMARKS.md](https://github.com/uiuxassets/uiuxengine/blob/main/TRADEMARKS.md).
