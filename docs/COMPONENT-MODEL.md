# Component model

A component has four concerns. The first two are serializable data and are shared by every platform.

| Concern                                                 | File                                | Shared   | Status      |
| ------------------------------------------------------- | ----------------------------------- | -------- | ----------- |
| Contract: props, slots, events, semantics, constraints  | `button.contract.ts`                | yes      | Implemented |
| Design: parts, layout, token bindings, variants, states | `button.design.ts`                  | yes      | Implemented |
| Platform CSS: focus rings, transitions, reduced motion  | `button.platform.css`               | web only | Implemented |
| Renderer: platform implementation                       | `button.tsx` in `@uiuxengine/react` | no       | Implemented |

Behavior primitives (selection, focus management, keyboard navigation) are **Planned** and will be introduced with the first component that needs them. The Button relies on native `<button>` behavior.

## Contract

```ts
export const buttonContract = defineContract({
  id: "engine.button",
  name: "button",
  version: "0.1.0",
  props: {
    variant: prop.enum(["primary", "secondary", "ghost", "danger"], { default: "secondary" }),
    size: prop.enum(["sm", "md", "lg"], { default: "md" }),
    label: prop.text(),
    accessibleLabel: prop.text(),
    disabled: prop.boolean({ default: false }),
    loading: prop.boolean({ default: false }),
  },
  slots: { leadingIcon: slot.icon(), trailingIcon: slot.icon() },
  events: { press: event() },
  semantics: { role: "button", nativeElement: "button" },
  constraints: [
    requireOneOf(["label", "accessibleLabel"]),
    requireOneOf(["label", "leadingIcon", "trailingIcon"]),
  ],
});
```

- The vocabulary is deliberately small: `enum`, `boolean`, `text`, `number` props, `icon` slots, events and `requireOneOf` constraints. Everything in it maps to TypeScript, JSON Schema and Figma component properties. See [ADR 0003](adr/0003-own-contract-vocabulary.md).
- `InferProps<typeof contract>` produces the TypeScript props. There is no second definition.
- `validateProps` returns structured issues and never throws on untrusted input.
- `toJSONSchema` produces a JSON Schema (draft 2020-12) for agents and tools.
- Icon slots take an `IconRef`: `{ "type": "icon", "id": "play", "style"?: "line", "weight"?: "regular" }`.

## Design definition

```ts
export const buttonDesign = defineDesign({
  component: "engine.button",
  axes: ["variant", "size"],
  states: {
    default: { kind: "default" },
    hover: { kind: "interaction", interaction: "hover" },
    pressed: { kind: "interaction", interaction: "pressed" },
    disabled: { kind: "prop", prop: "disabled" },
    loading: { kind: "prop", prop: "loading" },
  },
  root: { id: "root", kind: "frame", layout: { ... }, children: [ /* spinner, leading-icon, label, trailing-icon */ ] },
  rules: [
    { id: "primary", when: { props: { variant: "primary" } }, set: { root: { fill: token("color.action.primary.bg") } } },
    { id: "primary-hover", when: { props: { variant: "primary" }, state: "hover" }, set: { ... } },
  ],
});
```

- **Parts** have stable ids (`root`, `spinner`, `leading-icon`, `label`, `trailing-icon`). Ids appear in the DOM as `data-part` and in Figma as plugin data, so tools can rely on them.
- **Layout** uses a vocabulary that maps to both flexbox and Figma auto layout: direction, align, justify, gap, padding, sizing (`hug`, `fill`, `{ fixed }`), and min and max sizes. Frames nest. `align` and `justify` default to `start` on every platform, and a child that fills stretches across its parent's direction.
- **Styles** bind to semantic tokens: fill, stroke, radius and foreground for frames; font family, size, line height and weight for text; size for icons. Text and icons inherit the nearest foreground.
- **Rules** are ordered conditional overrides, like a cascade. A rule applies when its prop values, state and absent props match. Later rules win.
- **Visibility** (`visibleWhen`) depends on prop presence or boolean props, for example the spinner shows only while loading.

## CSS generation

`emitCSS(design)` produces plain CSS from the design definition:

- the root class is `ue-{name}` and parts are selected with `[data-part="…"]`;
- axis props become attributes (`data-variant="primary"`), boolean state props become `data-disabled` and `data-loading`, and props used in `absent` conditions get `data-has-{prop}` when present;
- `hover` is `:hover` and `pressed` is `:active`, both suppressed while a prop state is active;
- all rule conditions are wrapped in `:where()`, so every rule has the same specificity and the cascade follows rule order;
- strokes are emitted as inset box shadows, which matches Figma's inside strokes without changing the layout.

`dataAttributes(design, props)` gives renderers the exact attributes the CSS expects, and `isPartVisible(design, part, props)` evaluates visibility, so a renderer never re-implements design logic.

## Renderers

A renderer maps contract props onto native platform elements, spreads `dataAttributes`, renders the parts that are visible, and resolves icons. The React Button uses a native `<button>`, `aria-label` for `accessibleLabel`, `aria-disabled` while loading (so it stays focusable), and fires `onPress` for the `press` event.

## Figma mapping

| Engine                                    | Figma                                                            |
| ----------------------------------------- | ---------------------------------------------------------------- |
| Token collections and modes               | Variable collections and modes, with aliases and web code syntax |
| Axis props (`variant`, `size`)            | VARIANT properties                                               |
| States                                    | A `state` VARIANT property                                       |
| Text props bound to a text part (`label`) | TEXT property                                                    |
| Icon slots                                | INSTANCE_SWAP property plus a BOOLEAN visibility property        |
| Boolean props that show a part            | BOOLEAN property of the same name, with the contract default     |
| Layout, including min and max sizes       | Auto layout                                                      |
| A root that fills its container           | Fixed at its max size, or else its min size; instances can fill  |
| Token bindings                            | Variable bindings                                                |
| Part ids, component ids                   | Shared plugin data                                               |

What the plugin can't express, such as rules on absent props (icon-only buttons), is listed in the sync report instead of being approximated silently.
