# 0016: Blocks are definitions distributed as source

## Status

Accepted. The Empty State builds, renders and syncs through the same conformance suites as the components, and its React source imports only public entry points.

## Context

Components ship in npm packages, and a project uses them as they are. Blocks, such as an empty state, a sign-in form or a settings page, are compositions that a project adapts: it changes copy, wiring and behavior. Shadcn-style distribution, where the project receives the source and owns it from then on, fits them. [ADR 0007](0007-npm-for-components-registry-for-compositions.md) proposed this split.

Owned source creates a question that npm packages don't have: once a project edits a block, which side is the truth for CSS, the manifest and Figma? Reading edited React source back into a definition can't be done reliably, and a second model just for blocks would split every tool in two.

## Decision

- **A block is a definition distributed as source.** It has a contract and a design definition of the same kind as a component's, plus React source. It composes Engine components through owned instances and content slots ([ADR 0010](0010-composition.md)). There is no second model: the manifest, the CSS generator, the spec runtime and the Figma planner treat a block like any other component.
- **One folder per block.** `registry/blocks/<name>/` holds `<name>.contract.ts`, `<name>.design.ts`, `<name>.tsx` and `<name>.test.tsx`. The folder is what a project receives, so its files import each other relatively and everything else through public entry points (`scripts/boundaries.test.ts`).
- **A block is a set of one.** Each block is a definition set ([ADR 0015](0015-canonical-identity.md)). The Engine's free blocks use the `engine` namespace, so the Empty State is `engine.empty-state`, with the alias `empty-state` and the class `ue-empty-state`.
- **Ownership.**
  - The definition is the source for the generated CSS, the manifest and the Figma component. Editing the definition and regenerating updates all three, in a customer's project as in this repo.
  - The React source renders the definition's structure through `useComponent` and `renderParts`, and adds behavior. The customer owns it and edits it.
  - React edits that leave the definition's structure, such as an extra wrapper, a different element or handlers, belong to the customer and stay in code. Nothing reads React source back into a definition or into Figma. Parity between React and Figma holds for what the definition describes, and only for that.
- **The registry package.** `@uiuxengine/registry` is a private workspace package. Its root entry exports the block definitions and depends only on core and tokens, so the components, React and Figma suites can import definitions without a cycle. Its `./react` entry exports the React sources. These resolve React and `@uiuxengine/react` from the workspace root, the way a customer's project would, and compile in their own TypeScript project (`registry/tsconfig.react.json`), so no package depends on the registry at runtime.
- **The conformance suites iterate definitions.** The components, React and Figma suites add `blockSets` to their fixtures. A block is never part of `@uiuxengine/components`, and a test proves it.

## Consequences

- A block costs a contract, a design, a React file and a test, and every existing check covers it without changes.
- The Empty State has a `size` axis, so its Figma component set has a variant property like every other set.
- A customer who wants a structural change edits the definition, not only the React file. Otherwise Figma and the manifest won't show it, and the docs say so.
- Registry items, the CLI and the lockfile build on this folder layout ([ADR 0017](0017-registry-items.md)).
