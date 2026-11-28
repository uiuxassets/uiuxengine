# @uiuxengine/core

The framework-independent model of [UI/UX Engine](https://uiuxengine.com): component contracts, design definitions, the manifest, and validation of props and declarative specs. No React, DOM or Figma dependency.

> Early preview. APIs may change before 1.0.

```sh
npm install @uiuxengine/core
```

```ts
import { defineContract, prop } from "@uiuxengine/core";

export const noticeContract = defineContract({
  id: "acme.notice",
  name: "notice",
  version: "1.0.0",
  description: "A one-line status message.",
  props: { message: prop.text({ required: true }) },
  semantics: { role: "status" },
});
```

- Contracts and designs are plain JSON data, so one definition drives React, CSS, Figma and agents.
- `validateSpec` checks the JSON an agent writes against the installed contracts before anything renders.
- `@uiuxengine/core/css` emits a component's CSS from its design.

See [Your own components](https://uiuxengine.com/docs/own-components/).

MIT licensed. "UI/UX Engine" is a trademark of UI/UX Assets; see [TRADEMARKS.md](https://github.com/uiuxassets/uiuxengine/blob/main/TRADEMARKS.md).
