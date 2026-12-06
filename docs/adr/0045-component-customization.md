# 0045: Component customization

## Status

Proposed. The roadmap asks for this decision before Milestone 9 adds designs, because one of the options changes how every design binds tokens. It needs the maintainer's choice between the two options below; the decision section describes the one recommended.

## Context

Milestone 10 makes the workbench the place to customize a component and take the result into a project and Figma. Its inspector separates four layers: the context, the instance, the component and the global tokens ([ROADMAP.md](../ROADMAP.md#milestone-10-the-theme-and-component-workbench)). Global customization exists: a project's token override file changes theme and density tokens, and `engine generate` takes it to CSS, the manifest and Figma ([ADR 0039](0039-project-token-overrides.md)). There is no way yet to change one component without changing every component that shares its tokens, for example a primary Button's fill without the other primary actions.

[DESIGN-SYSTEM.md](../DESIGN-SYSTEM.md) adds component-level tokens only when a real customization need appears, and this is that need. Two options lead:

- **A component token layer.** Tokens such as `button.primary.bg`, which alias `color.action.primary.bg` by default. Every design binds to them instead of to semantic tokens, and Figma gets them as variables.
- **Component entries in the token override file.** An entry points one binding of one component at another token or a project primitive. `engine generate` resolves it into the project's CSS and manifest, and Figma follows.

### How many bindings there are

A read-only count over the shipped designs, the Engine's eight and the Empty State block, with `collectTokenRefs` and a walk of each design's root and rules:

| Design             | Rules | Distinct tokens | Binding sites (part and property) | Part, property and token |
| ------------------ | ----- | --------------- | --------------------------------- | ------------------------ |
| engine.button      | 29    | 43              | 18                                | 55                       |
| engine.input       | 4     | 20              | 14                                | 22                       |
| engine.menu-item   | 2     | 8               | 7                                 | 8                        |
| engine.menu        | 0     | 6               | 6                                 | 6                        |
| engine.option      | 4     | 9               | 8                                 | 10                       |
| engine.select      | 4     | 21              | 20                                | 27                       |
| engine.field       | 0     | 6               | 7                                 | 7                        |
| engine.dialog      | 2     | 9               | 9                                 | 9                        |
| engine.empty-state | 1     | 12              | 10                                | 15                       |
| **Total**          | 46    | 58              | 99                                | 159                      |

The Engine has 259 tokens: 58 primitives, 100 in `theme`, 87 in `density` and 14 composites in `styles`.

A component token layer that keeps today's designs needs a token for each distinct part, property and token, because one binding site takes a different token in each variant and state: Button's root fill takes 13. That is 159 tokens and 159 Figma variables, 61% more than the Engine has, for nine designs. Each new design adds about 18, so Milestone 9's components would add more than a hundred. A layer limited to the 99 binding sites can't express a variant or a state on its own.

## Decision

Recommended: **component entries in the token override file.** It adds no layer, keeps every design as it is, and reuses ADR 0039's file, check and pipeline. The points the roadmap lists:

### 1. What is customized, and what wins

A component entry changes which token one binding points at:

```json
{
  "format": 2,
  "engine": "0.6.0",
  "namespace": "acme",
  "primitives": {
    "acme": { "brand": { "700": { "$type": "color", "$value": { "hex": "#4a2fd6" } } } }
  },
  "overrides": {},
  "components": {
    "engine.button": [
      {
        "part": "root",
        "property": "style.fill",
        "when": { "props": { "variant": "primary" }, "states": { "pointer": "hover" } },
        "$value": "{acme.brand.700}"
      }
    ]
  }
}
```

(The primitive's color value is shortened here; it has the full form ADR 0039 shows.)

- **Precedence.** The Engine's default is the design's binding. A global override changes a semantic token's value, so every binding to that token follows. A component entry changes one binding, so it wins over a global override for that binding. When it points at a semantic token, that token's global overrides still apply to it.
- **Rule order stays.** The design's rules still apply in order, later ones winning. An entry only changes the token in the case it names.

### 2. Variants and states

An entry names a **case**: the design's base binding when `when` is absent, or exactly one rule's condition. Conditions are made of props, their values, states and present or absent slots, which already have identity, so a rule's id doesn't need any. "Every variant" is several entries, which the workbench writes together. An entry whose case no rule has is an issue, so a customization never applies more widely than it says.

### 3. Theme and density

An entry points at a token, never at a literal, as global overrides do. Pointing at a semantic token keeps its modes: `{color.action.danger.bg}` is light in light and dark in dark. A project primitive has one value in every mode. A different project value per mode needs a project semantic token, which ADR 0039 deferred; it is an open question below.

### 4. Validation that fails closed

`checkTokenOverrides` checks the `components` section against the installed definitions: the component, the part, the property, the case and the reference must exist, and the reference must have the type the property takes, as `validateDesign` checks the Engine's own bindings. Rename records are followed with a warning. Anything else is an issue, and `engine generate` fails rather than dropping the entry. Contrast is checked between tokens today. An entry changes one part, so the check also compares that part's foreground with its fill in the entry's case, and warns below the minimum, as it does for global overrides.

### 5. Stable identity

Entries are addressed by the component's id and its part, prop, value and slot names, all of which have identity records ([ADR 0012](0012-rename-identity.md)). A renamed part or value is followed through the records, so a customization survives an Engine upgrade or fails the check with the entry's path.

### 6. Figma, in place

The Figma plan rebinds the variables of the nodes in the variants that match the case, by their part keys, in the project's synced component sets. Removing an entry rebinds them back to the default. An edit made in Figma since the last sync shows as a conflict, as for global overrides.

### 7. Discovery by agents

The project manifest records each customized binding with the Engine's default beside it, as it records overridden tokens with `defaults`. It's a new optional field, so `manifestVersion` stays 2. The MCP server reads the project manifest, so its answers show the customized bindings without a change to its tools.

### 8. Definition sets from third parties

Entries may name any installed component by its full id: the Engine's, a block's, a project's own components and Engine Pro's. The check reads the same definitions `engine generate` already loads. A block's definition is project source, so a project can also edit it directly; an entry is the choice that survives `engine upgrade`.

### 9. No token for every property

There is no component token for every CSS property. Every binding a design has can be customized this way, and nothing else: a property the design doesn't bind to a token isn't a customization point. When a need asks for a value the designs don't bind, the design gains a binding to a semantic token, as any design change does.

### Applying it

- **CSS.** `emitTokenOverridesCSS` also emits, for each entry, the block `emitCSS` writes for that case, with only the customized declaration. It loads after the Engine's styles with the same selectors, so it wins without raising specificity.
- **One API.** The site's preview and `engine generate` call the same functions, as for global overrides, so the workbench and a project can't disagree.
- **The format goes up to 2.** A reader of format 1 would ignore the `components` section and misread the file, so ADR 0009's rule raises `format`, and the schema gets a new folder, `tokens-v2/`. Readers keep accepting format 1.

### Open questions for the decision

- **Per-mode project values.** Whether a project may add semantic tokens of its own, with modes, so that an entry can point at a value that differs per theme. Until then, per-mode values come from the Engine's semantic tokens.
- **Composites.** Whether an entry may point a typography or shadow binding at another composite. Global overrides deferred composites; component entries would inherit that limit at first.

## Alternatives considered

- **A component token layer.** It is the common pattern, a designer can customize in Figma by changing a variable, and a page can change a component with plain CSS variables. But with the count above it adds 159 tokens and variables now and about 18 per design, each a public name with rename records and a Figma variable to keep in sync. Every design and every Figma component would be rebound before Milestone 9. Customizations made with plain CSS would still not reach the manifest, Figma or agents, which is why the Engine exports configuration rather than CSS.
- **A small layer for chosen properties,** such as a component's radius. It answers a specific need cheaply, but a need for one property in one variant still needs the case addressing above, so it would come on top of component entries rather than instead of them.

## Consequences

- Designs, the Engine's tokens and Figma's variables don't grow with customization.
- A project needs `engine generate` to customize a component in a way that reaches Figma and agents, as it does for global overrides.
- The workbench's component layer writes component entries, and the round trip in Milestone 10's gate covers them.
- If the maintainer chooses the component token layer instead, this record is rewritten for it before Milestone 9, because that choice changes every design.
