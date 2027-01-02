# Conventions

## Code

- TypeScript strict mode, with `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax` and `erasableSyntaxOnly` (no enums, namespaces or parameter properties).
- ESM only. Relative imports use the `.ts` extension.
- Named exports only. Each package has an explicit public API in `src/index.ts`.
- Biome formats and lints. Run `pnpm lint` and `pnpm format`.
- No new runtime dependency without a reason recorded in the pull request, or an ADR when it is architectural.

## Naming

| Thing            | Convention                                                      | Example                                       |
| ---------------- | --------------------------------------------------------------- | --------------------------------------------- |
| Namespace        | one word, `[a-z][a-z0-9]*`; `uiux` is UI/UX's; not a token root | `uiux`, `acme`                                |
| Component id     | `{namespace}.{name}`, the name in kebab-case                    | `uiux.button`, `acme.data-grid`               |
| Part id          | kebab-case, stable forever                                      | `icon`                                        |
| Token path       | dot-separated, kebab-case segments                              | `color.action.primary.bg-hover`               |
| CSS class        | `{namespace}-{name}`                                            | `uiux-button`, `acme-data-grid`               |
| CSS variable     | `--uiux-` plus a system token path, `--` plus a project's path  | `--uiux-color-fg-default`, `--acme-brand-600` |
| Private property | `--_uiux-{name}`                                                | `--_uiux-indicator-x`                         |
| Keyframes        | like classes                                                    | `uiux-button-spin`                            |
| Configuration    | `data-uiux-{prop}="{value}"`                                    | `data-uiux-variant="primary"`                 |
| Boolean state    | `data-uiux-{state}`, present or absent                          | `data-uiux-open`                              |
| State dimension  | `data-uiux-{dimension}="{value}"`                               | `data-uiux-pointer="hover"`                   |
| Presence         | `data-uiux-has-{prop}`                                          | `data-uiux-has-label`                         |
| Anatomy          | `data-uiux-part="{part}"`                                       | `data-uiux-part="label"`                      |
| Modes            | `data-uiux-color-mode`, `data-uiux-density`                     | `data-uiux-color-mode="dark"`                 |
| Spec node        | `data-uiux-node="{key}"`, only when the host asks               | `data-uiux-node="send"`                       |
| Icon slot        | `icon`, the primary icon; `iconEnd`, after the primary content  | `icon`, `iconEnd`                             |
| Icon id          | the UI/UX Icons name                                            | `chevron-down`                                |
| Event            | camelCase, what happened                                        | `press`, `valueChange`                        |
| State            | camelCase; its event is `{state}Change`                         | `value`, `open`                               |
| Action id        | dot-separated, host-defined                                     | `analysis.run`                                |

Every name starts with its owner's prefix: `uiux` for UI/UX, a project's namespace for the project ([ADR 0053](adr/0053-one-brand-prefix.md)). `uiux` is the brand, in ids, classes, variables and attributes. `uiux<product>`, such as `uiuxengine`, is a product: npm scopes, project files, commands, repositories and domains ([ADR 0057](adr/0057-uiux-namespace.md)). Inside `uiux`, `icon` and `chart` as a first word belong to UI/UX Icons and UI/UX Charts, so no Engine component is named `icon…` or `chart…`. A project picks a distinctive namespace, since it becomes its CSS prefix. Classes are identities, attributes are configuration, state and anatomy, and variables are values. A shared attribute is read only together with an identity class.

Part ids, component ids and token paths are identities for Figma sync and agents. Renaming one is a breaking change. A component's full id is its identity everywhere; specs may call a `uiux` component by its short name, which is only an alias ([ADR 0015](adr/0015-canonical-identity.md)).

## Definitions

- Contracts, designs and tokens are plain data built with helpers (`prop.enum`, `token`, `px`). Never put functions in them.
- A component's folder and files are named after its id, in kebab-case: `uiux.tab-list` is in `tab-list/`, and its CSS is `tab-list.css`. Its contract's `name` is the same in camelCase, `tabList`, which `validateContract` checks.
- An icon slot is `icon` or `iconEnd`, never named by side or role ([COMPONENT-MODEL.md](COMPONENT-MODEL.md#contract)).
- A component folder contains `{name}.contract.ts`, `{name}.design.ts`, `{name}.platform.css` and tests. Platform CSS holds what the design model can't express, such as cursors, transitions and forced-colors styles, and is part of `components.css`.
- After changing a definition, run `pnpm generate` and commit the generated files.

## Adding a component

1. Create `packages/components/src/{name}/` with the contract, the design and the platform CSS. Bind only semantic tokens, and give every text and slot part a placeholder.
2. Add the definition to `components` in `packages/components/src/index.ts`. The manifest, `components.css`, the JSON Schema and the Figma planner read this list.
3. Write `packages/react/src/{name}.tsx` with `useComponent` and `renderParts`. Spread the remaining props on the root element so the attributes that force pointer and focus states in previews, such as `data-uiux-pointer="hover"`, reach it. Export it from `src/index.ts` and add it to `reactComponents` in `src/registry.ts`. TypeScript checks that it accepts every prop, slot and event handler a spec can contain.
4. Run `pnpm generate` and commit the generated files.
5. Write tests for what is specific to the component: contract constraints, keyboard behavior, accessible names. The conformance suites already check every definition and component in every axis combination and state (see [Tests](#tests)).
6. Check it in the playground, which shows every registered component. Its Figma mapping is done when the Figma planner's conformance checks pass (see [Tests](#tests)). Applying it in a Figma file is verified where the plugin is maintained.

An interactive component also:

- declares what it holds as `state`, with an event for each controllable state, and gives every event a payload. In React a controllable `value` is `value`, `defaultValue` and `onValueChange`, and a change commits only when a controlled host passes it back;
- gives its items an `item` descriptor, so they are keyed by identity, not position;
- puts shared behavior in `packages/core/src/behavior/` as pure functions, and its keyboard contract in a table that its test runs row by row. A behavior is shared only when a second consumer uses it, even a test-only one, and React bindings stay internal until an independently distributed component or block needs them;
- uses a platform feature only when it's Baseline newly available, with no polyfill or fallback code path ([ADR 0023](adr/0023-interaction-architecture.md));
- builds no id or selector from a value or key. React generates ids with `useId`.

## Tests

- Unit tests live next to the code as `*.test.ts`. React tests run in real browsers, Chromium, Firefox and WebKit (Vitest browser mode with Playwright), and include axe-core checks. Each engine is its own project, so `pnpm exec vitest run --project "react (webkit)"` runs one. `commands.emulateMedia` sets forced colors and reduced motion in all three.
- A check that follows a pointer or keyboard command waits for the page with `expect.poll` or `expect.element`. Playwright can return before the browser has handled every event, which WebKit on Linux shows as a value one move short. A test of the look at rest moves the pointer off its element first, since an earlier test can leave it there, hovering.
- A test skips an engine only for a platform preference, not an Engine defect, with a comment naming the preference: WebKit on macOS moves Tab to buttons only when the system's "Press Tab to highlight each item" is on.
- Conformance suites run the same checks over every shipped definition and over the test-only definitions in `@uiuxengine/fixtures`:
  - definitions: valid contract and design, plain data, placeholders for every part, tokens that resolve in every mode, deterministic CSS (`packages/components/src/conformance.test.ts`);
  - React: every preview case renders the designed parts, classes and data attributes, gives every part its designed fill or color, and makes parts that fill span their parent, in both color modes, with no axe violations or console errors (`packages/react/src/conformance.test.tsx`);
  - React also checks that a forced state fires no event, opens no popover and moves no focus;
  - Figma planner: one variant per axis combination and state, unique node ids, no variant root that fills, only icons UI/UX Icons publishes in the placed variant and weight, nothing to do right after an apply, and for fixtures nothing reported as unsupported (`packages/figma/src/conformance.test.ts`).
- Visual regression compares screenshots of every component's preview cases and a few site views with committed references, in Chromium on Linux only ([ADR 0046](adr/0046-visual-regression.md)). `pnpm test:visual` runs it in CI's `visual` job and skips on other platforms. To change references, run the Screenshots workflow on your branch, look at every image in its `visual-references` artifact, and commit the right ones into `packages/react/visual/__screenshots__/` and `apps/site/visual/__screenshots__/`. When the job fails, its `visual-diffs` artifact holds each actual and diff image.
- The committed files in `generated/` are the golden output. `pnpm generate:check` fails when they are out of date, and review shows exactly what changed, so there are no snapshots of them.
- Use a fixture, not a shipped component, to test a model capability that no shipped component uses yet.
- `scripts/api-surface.txt` lists every name each package entry point exports. A test fails when the code differs; review the change against [ADR 0009](adr/0009-version-policy.md), then update the file with `pnpm test -u`.
- `pnpm pack:check` (in CI, after `pnpm build`) packs the published packages, installs them in a new project outside the workspace, checks that every export and source map points at a shipped file, and typechecks, bundles and renders an app that uses them. Packages ship their `src` without tests, so editors go to the source.
- Test behavior and contracts, not implementation details.

## Documentation

- Mark capabilities as Implemented, Planned or Experimental.
- Record architectural decisions as ADRs in `docs/adr/`.
- Keep docs short and aligned with the code.
