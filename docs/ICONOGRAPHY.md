# Iconography

[UI/UX Icons](https://uiuxicons.com) is Engine's default icon library. It is an independent project with its own repository, packages and releases. Engine consumes it only through published packages and never copies, republishes or modifies its icons.

## Packages used

| Package                   | Used for                                                                                              | Status                              |
| ------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `@uiuxicons/react`        | React rendering, with per-icon imports `@uiuxicons/react/icons/<name>`                                | Implemented                         |
| `@uiuxicons/core`         | `uiuxicons.json` catalog (613 icons with category, tags and variants) and SVGs for the Figma fallback | Implemented in the Figma dev server |
| UI/UX Icons Figma library | Icon instances in generated Figma components                                                          | Implemented                         |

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
- The barrel import `@uiuxicons/react` loads all 613 icons and is never used by Engine.
- Custom icons: pass any component that renders an SVG, or provide a `resolve` function to `IconCatalogProvider` to plug in another icon library.

## Figma

Icon slots in generated components are instances from the UI/UX Icons Figma library (`style=line, weight=regular`), exposed as instance-swap properties. The plugin needs a map from icon name to component key, captured once from the UI/UX Icons Figma file. Icons without a key fall back to a component generated from the `@uiuxicons/core` SVG and are listed in the sync report.

## Agents

Agents discover icons through the host's approved catalog (`describeRuntime`). The runtime rejects unknown icon ids. Full catalog discovery from `uiuxicons.json` (categories and tags) is **Planned**.
