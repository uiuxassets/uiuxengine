# Iconography

[UI/UX Icons](https://uiuxicons.com) is Engine's default icon library. It is an independent project with its own repository, packages and releases. Engine consumes it only through published packages and never copies, republishes or modifies its icons.

## Packages used

| Package                   | Where               | Used for                                                                                                             |
| ------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `@uiuxicons/react`        | `@uiuxengine/react` | The built-in icons (`chevron-down`, `spinner`, `x`), imported per icon, and the `IconVariant` and `IconWeight` types |
| `@uiuxicons/core`         | `@uiuxengine/cli`   | `svg/{style}-{weight}/{name}.svg`, for the Figma bundle and server's fallback icons                                  |
| `@uiuxicons/core`         | `@uiuxengine/mcp`   | `uiuxicons.json`, to check a spec's icon ids                                                                         |
| `@uiuxicons/core`         | Figma plugin        | `uiuxicons.json`, in the conformance test: every icon a design places is published in that style and weight          |
| UI/UX Icons Figma library | Figma plugin        | Icon instances in generated Figma components                                                                         |

The site, the playground and the checks in `scripts/` import `@uiuxicons/react` per icon, like an app does.

## Icon references

The core represents icons as serializable references and knows nothing about any icon library:

```json
{ "type": "icon", "id": "play", "style": "line", "weight": "regular" }
```

- `id` must be a name from the catalog (`^[a-z0-9-]+$`).
- `style` and `weight` are optional. Engine says `style` where UI/UX Icons React says `variant`, to avoid a clash with component variants. The names match the Figma library and the SVG paths (`svg/line-regular/play.svg`).

## Defaults

The default is **line / regular** everywhere: React, Figma, the runtime and agent specs. The defaults are theme tokens (`icon.style`, `icon.weight`), so a custom theme can change them in one place. A reference without `style` or `weight` resolves to the defaults.

## Sizing and color

- Density sets icon size through tokens (`icon.size.sm|md|lg`). Weight does not change with density.
- Icons inherit the foreground color (`currentColor`). Engine themes set the duotone accent `--uiux-accent` from `color.icon.accent`.
- Open question: at 16 px the regular stroke (1.5 px at 24 px) renders at about 1 px. This needs visual review in compact mode. Any change to the default will be proposed separately.

## Accessibility

- Icons inside labelled controls are decorative and hidden from assistive technology.
- Icon-only controls require `accessibleLabel`. The Button contract enforces this with a constraint.

## React

```tsx
import { IconPlay } from "@uiuxicons/react/icons/play";

<Button label="Run analysis" leadingIcon={IconPlay} />;
```

- Passing an icon component is the normal developer path: it is a direct per-icon import and tree-shakes.
- An `IconRef` (or the string shorthand `"play"`) is resolved through the nearest `IconCatalogProvider`. The spec runtime uses this path with an explicit, approved catalog.
- The barrel import `@uiuxicons/react` loads every icon and is never used by Engine, except for its types.
- Custom icons: pass any component that renders an SVG, or provide a `resolve` function to `IconCatalogProvider` to plug in another icon library.

## Figma

Icon slots in generated components are instances from the UI/UX Icons Figma library (`style=line, weight=regular`), exposed as instance-swap properties. The plugin needs a map from icon name to component key, captured once from the UI/UX Icons Figma file. Icons without a key fall back to a component generated from the `@uiuxicons/core` SVG and are listed in the sync report.

## Agents

Agents discover icons through the host's approved catalog (`describeRuntime`). The runtime rejects ids that aren't in it. The MCP server's `validate_spec` doesn't know the host's catalog, so it accepts any id UI/UX Icons publishes in the project's default style and weight; the host's catalog still decides at render. Searching `uiuxicons.json` by category and tag is **Planned**.

## Updating UI/UX Icons

UI/UX Icons keeps its own releases. Every package and app in this repository asks for the same caret range, `^0.8.x`, so installs pick up its patch releases without an Engine release. A new minor version needs the range widened and an Engine release.

1. Read the UI/UX Icons release notes for renamed or removed icons and changed props.
2. Set all six `@uiuxicons/*` entries in the `package.json` files to the same version and run `pnpm install`.
3. Run `pnpm generate`. It should report nothing to change, because the manifest stores icon ids, not a version.
4. Run `pnpm lint && pnpm typecheck && pnpm test`. Typecheck catches a renamed or removed icon import, and the Figma plugin's conformance test a design icon the library no longer publishes.
5. Run `pnpm build && pnpm pack:check && pnpm block:check`, because a published dependency range changed.
6. If designs use new icons, capture icon keys again from the updated UI/UX Icons Figma library. Icons without a key fall back to SVG components.
7. Add a changelog line. The update ships with the next Engine release. Released registry snapshots list icon ids only, so they don't change.
