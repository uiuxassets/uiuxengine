# 0062: A layout container, and slots that take any component

## Status

Proposed, for review before any code. It is the first of Milestone 11's two decisions. [ADR 0063](0063-shared-state.md) is the second, and needs this one: nodes share state through a common ancestor, and today only a component made for its content can be one.

## Context

A spec is one component, or a list of them with nothing to arrange them. So an agent can fill in a Field, and can't write a screen. Three things are missing:

- **A container.** Nothing in the Engine lays out components it doesn't know.
- **A slot that takes anything.** `accepts` is a list of ids. Dialog, Disclosure and Tab Panel each list what they commonly hold, the lists differ, and a block or a project's own component is never on them. A list that names itself, as a container in a container would, is a cycle, which `createManifest` rejects.
- **Rows that wrap, in the design model.** Toolbar wraps in platform CSS, so Figma doesn't show it.

The gap log's Card and page header wait for the second.

## Decision

### Stack

`uiux.stack` lays out its items in a column or a row. It draws nothing itself.

| Prop        | Values                          | Default    | What it does                                      |
| ----------- | ------------------------------- | ---------- | ------------------------------------------------- |
| `direction` | `vertical`, `horizontal`        | `vertical` | A column, or a row in reading order               |
| `gap`       | `sm`, `md`, `lg`                | `md`       | The space between items, and between wrapped rows |
| `align`     | `start`, `center`, `end`        | `start`    | Where items sit across the direction              |
| `justify`   | `start`, `end`, `space-between` | `start`    | Where items sit along the direction               |

It has one slot, `items`, which is required and takes any component. It has no state and no events, and its role is `generic`.

- **Every value is a name, never a number.** An agent chooses between three gaps, and can't write a pixel.
- **Three new tokens,** `layout.gap.sm`, `md` and `lg`, in the density collection: 8, 16 and 24 pixels in the standard density. `control.gap.*` is the space inside a control, and stops at 8.
- **A row always wraps.** Whoever writes a spec doesn't know how wide it will be shown, and a row that can't wrap overflows. There is no prop to turn it off until something needs one.
- **No padding, fill, border or width.** Those make a surface, which is Card's decision.
- **No grid and no breakpoints.** Wrapping covers the screens this milestone is for. A grid waits for the data reference application (Milestone 13).

### How items take space

Each component's own design already says whether it hugs its content or fills, and Stack follows it:

- **In a column,** an item that fills is as wide as the column, and one that hugs keeps its size.
- **In a row,** items that hug keep their size. Items that fill share what is left, starting from their own `minWidth`, and move to another row when they would be narrower than that.

The row needs a new rule in the generated CSS. A root that fills is `width: 100%` today, so each Field in a wrapping row would take a whole row. The container can't fix that, because it doesn't know which of its items fill, and guessing would break an icon-only Button, whose width is fixed. So the item says it: the CSS of every component whose root fills gets one more block, for when its parent is a row that takes any component. That is generated from data the design already has, and nobody writes it by hand.

### Slots that take any component

A content slot's `accepts` is a list of ids, or `"any"`.

- **What `"any"` means.** Any component the reader knows, except those that are items of a collection, such as Option, Menu Item, Segment and Tab. Their contracts have `item`, and they mean nothing outside their owner. In a spec, components with `specs: false` stay out too ([ADR 0036](0036-spec-eligibility.md)).
- **It places no dependency.** Only a design's placeholders do. So a Stack can hold a Stack, and the order of components stays a tree.
- **Not with an indicator, or slot semantics.** Both need to know their items. `validateContract` and `validateDesign` reject the combination.
- **Who uses it.** Stack, and the content of Dialog, Disclosure and Tab Panel in place of their lists. Field, Select, Menu, Toolbar and the others keep theirs, because their behavior depends on what they hold.
- **Limits stay.** A spec has at most 500 nodes and 8 levels, and Stacks count.

### Toolbar

Toolbar enters specs. It stayed out because it is a container ([ADR 0048](0048-composite-navigation.md)), and it is one component with a list of its own. Its wrapping moves from platform CSS into the design. Tabs stay out: a tab and its panel are related by ids that a host gives them, and a spec has none. They need their own decision, and shared state is one part of it.

### The design model

`Layout` gains `wrap: true`, for a frame or a slot that is horizontal. A rule that turns a frame sets it with the direction. Validation rejects it on a column.

### In Figma

- **Stack is a component set** with a variant for each combination of its four props: 54.
- **`wrap` is Figma's own wrap,** with the same gap between rows.
- **A slot that takes anything** has no preferred components, and doesn't flag what a designer adds ([ADR 0037](0037-native-figma-slots.md)).
- **An item in a placed Stack** is hug or fill as its component is in code. A Figma component can't fill by itself, so a designer sets it on the instance. This is listed with the other projection differences.
- **Exact instances only.** The planner syncs components, and doesn't write a spec's screen into a Figma file. The same screen can be built there from the same sets, which the self-test does once for the settings screen in [ADR 0063](0063-shared-state.md#a-settings-screen).

## Alternatives considered

- **Layout keys on every node,** such as `gap` beside `slots`. Every component would then take layout it doesn't have in its contract, and Figma would have nothing to show it on.
- **A list of all components, written by `generate`.** Cycles again, and a block added later wouldn't be on the Engine's list.
- **An open slot by leaving `accepts` out.** Forgetting it would mean "anything". A slot that is open says so.
- **Two components, Row and Column.** Direction is a prop so that a turned layout stays the same node, with its state and focus.
- **A `wrap` prop.** It doubles the variants for a choice whose wrong answer overflows.
- **A prop for whether items fill.** Two places would then say how a Field sizes, and they could disagree.

## Compatibility

- **`manifestVersion` goes from 5 to 6.** Every reader of `accepts` treats it as a list, so `"any"` would be misread ([ADR 0009](0009-version-policy.md)). A Figma plugin that reads version 5 refuses the new manifest and says so.
- **Specs.** Every valid spec stays valid. Dialog, Disclosure and Tab Panel take more than before, so their contracts have a new minor version.
- **The agent index and registry items** don't change format. Neither has `accepts`: an item is source files.
- **Code that reads `accepts`,** such as a project's own tooling, has to handle `"any"`. The changelog names it.

## Consequences

- An agent can write a screen, and every piece of it is a component with a contract.
- Card and the page header can be designed, since their content can be anything.
- A Stack adds one element per level. A deep layout is a sign that a block should exist.

## For review

1. **Rows always wrap,** with no prop.
2. **Headings and text.** A spec still has no way to show a title or a paragraph, since no component is one. The settings screen works without them, and reads badly. They could be two small components in the same release, or wait for the gap log. They are left out of this decision because a heading's level needs a rule of its own: a spec doesn't know what page it is in.
