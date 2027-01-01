# Iconography

[UI/UX Icons](https://uiuxicons.com) is Engine's default icon library. It is an independent project with its own repository, packages and releases. Engine consumes it only through published packages and never copies, republishes or modifies its icons.

## Packages used

| Package                   | Where               | Used for                                                                                                                       |
| ------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `@uiuxicons/react`        | `@uiuxengine/react` | The built-in icons (`chevron-down`, `search`, `spinner`, `x`), imported per icon, and the `IconVariant` and `IconWeight` types |
| `@uiuxicons/core`         | `@uiuxengine/cli`   | `svg/{variant}-{weight}/{name}.svg`, for the Figma bundle and server's fallback icons                                          |
| `@uiuxicons/core`         | `@uiuxengine/mcp`   | `uiuxicons.json`, to check a spec's icon ids                                                                                   |
| `@uiuxicons/core`         | `@uiuxengine/figma` | `uiuxicons.json`, in the conformance test: every icon a design places is published in that variant and weight                  |
| UI/UX Icons Figma library | Figma plugin, Pro   | Icon instances in generated Figma components                                                                                   |

The site, the playground and the checks in `scripts/` import `@uiuxicons/react` per icon, like an app does.

## Icon references

The core represents icons as serializable references and knows nothing about any icon library:

```json
{ "type": "icon", "id": "play", "variant": "line", "weight": "regular" }
```

- `id` must be a name from the catalog (`^[a-z0-9-]+$`).
- `variant` (line, duotone, solid) and `weight` (light, regular, bold) are optional. They are the words UI/UX Icons uses everywhere: its component props, its font's `data-uiux-variant` and `data-uiux-weight`, its Figma library and its SVG paths (`svg/line-regular/play.svg`) ([ADR 0053](adr/0053-one-brand-prefix.md#the-icon-words)).

## Defaults

The default is **line / regular** everywhere: React, Figma, the runtime and agent specs. The defaults are theme tokens (`icon.variant`, `icon.weight`), so a custom theme can change them in one place. A reference without `variant` or `weight` resolves to the defaults.

## Sizing and color

- Density sets icon size through tokens (`icon.size.sm|md|lg`). Weight does not change with density.
- Icons inherit the foreground color (`currentColor`). The duotone accent is `--uiux-color-icon-accent`, from the token `color.icon.accent`: a contract between the two products, which the Engine never removes ([ADR 0053](adr/0053-one-brand-prefix.md#the-accent-is-a-contract-between-products)). UI/UX Icons reads it, with `currentColor` as the fallback.
- Engine CSS and the UI/UX Icons font on one page need the 0.9 font or later: the 0.8 font's glyph classes are `uiux-{glyph}`, so its `uiux-menu` and `uiux-link` match Engine components.
- Open question: at 16 px the regular stroke (1.5 px at 24 px) renders at about 1 px. This needs visual review in compact mode. Any change to the default will be proposed separately.

## Accessibility

- Icons inside labelled controls are decorative and hidden from assistive technology.
- Icon-only controls require `accessibleLabel`. The Button contract enforces this with a constraint.

## React

```tsx
import { IconPlay } from "@uiuxicons/react/icons/play";

<Button label="Run analysis" icon={IconPlay} />;
```

- Passing an icon component is the normal developer path: it is a direct per-icon import and tree-shakes.
- An `IconRef` (or the string shorthand `"play"`) is resolved through the nearest `IconCatalogProvider`. The spec runtime uses this path with an explicit, approved catalog.
- The barrel import `@uiuxicons/react` loads every icon and is never used by Engine, except for its types.
- Custom icons: pass any component that renders an SVG, or provide a `resolve` function to `IconCatalogProvider` to plug in another icon library.

## Figma

Icon slots in generated components are instances from the UI/UX Icons Figma library (`variant=line, weight=regular`), exposed as instance-swap properties. The library and the plugin that keeps it current come with Pro ([ADR 0051](adr/0051-license-and-commercial-boundaries.md#figma)). The icons themselves stay MIT, through the `@uiuxicons/*` packages.

A Figma bundle (`uiuxengine figma`) carries the SVG of every icon the project's designs reference, so a plugin can build a fallback component for an icon it finds no library component for, and lists it in the sync report. The plugin finds library components by the keys it captures in the library file.

## Agents

Agents discover icons through the host's approved catalog (`describeRuntime`). The runtime rejects ids that aren't in it. The MCP server's `validate_spec` doesn't know the host's catalog, so it accepts any id UI/UX Icons publishes in the project's default variant and weight; the host's catalog still decides at render. Searching `uiuxicons.json` by category and tag is **Planned**.

## Updating UI/UX Icons

UI/UX Icons keeps its own releases. Every package and app in this repository asks for the same caret range, `^0.9.0`, so installs pick up its patch releases without an Engine release. A new minor version needs the range widened and an Engine release.

1. Read the UI/UX Icons release notes for renamed or removed icons and changed props.
2. Set all six `@uiuxicons/*` entries in the `package.json` files to the same version and run `pnpm install`.
3. Run `pnpm generate`. It should report nothing to change, because the manifest stores icon ids, not a version.
4. Run `pnpm lint && pnpm typecheck && pnpm test`. Typecheck catches a renamed or removed icon import, and the Figma planner's conformance test a design icon the library no longer publishes.
5. Run `pnpm build && pnpm pack:check && pnpm block:check`, because a published dependency range changed.
6. Add a changelog line. The update ships with the next Engine release. Released registry snapshots list icon ids only, so they don't change.
