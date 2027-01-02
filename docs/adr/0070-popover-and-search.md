# 0070: Popover and search

## Status

Accepted for 0.14.0. Its screen reader pass is still owed.

## Context

An application with more than a few places needs a way to find one by name: over its sidebar, or from a button that opens something new. uiuxengine.com needs both, and any editor, database client or dashboard does too.

The Engine had the pieces beside it. Input holds text, Select moves an active option while the focus stays on its trigger ([ADR 0026](0026-semantics-forms-focus-keyboard.md)), and Menu opens a list of commands ([ADR 0032](0032-menu.md)). None of them finds things as a person types, and nothing opens a small surface that holds a field and a list.

## Decision

Four components and one root, all free.

| Component    | What it is                                                          |
| ------------ | ------------------------------------------------------------------- |
| Popover      | A button that opens a surface with any content                      |
| Search Field | A search input with a search icon and a clear button                |
| Search List  | The results, or a text that says there are none                     |
| Search Item  | One result: an icon, a name, a muted detail, a link if it is one    |
| `Search`     | The root in React that connects a field to a list. It draws nothing |

### Popover

- **The trigger is an owned Button,** as Menu's is, and names the surface, which is a `dialog` that isn't modal.
- **Opening focuses the first control in the surface,** or the surface when it has none. Closing returns the focus to the trigger, unless the person moved it somewhere else.
- **Escape, a click outside and moving the focus away close it.** The browser does the first two ([ADR 0027](0027-overlays.md)).
- **It is 320 px wide and at most 400 high.** One width keeps it still while what it holds changes, as results do.
- **`align` says which edge of the trigger it lines up with,** `start` or `end`. At the end of a bar, a surface aligned to the start would be pushed against the window's edge. With `end` it opens over the page. Where there is no room, it stops 8 px before the edge.
- **In a group of radios, the chosen one is the first control,** as it is for Tab.
- **It keeps plain keys from a composite around it,** such as a toolbar. A key with Control or Meta is an application's shortcut, and goes through.

### The field and the list are apart

The list of a search over a sidebar takes the place of the sidebar's content, in another panel than the field. In a popover it is right under it. So the two are components of their own, and `Search` connects them wherever they stand, as `Tabs` connects a tab list to its panels ([ADR 0048](0048-composite-navigation.md)).

- **With a list, the field is a combobox** that controls it. Without one it is a plain search box, which can filter a table.
- **The focus stays in the field.** ArrowUp, ArrowDown, Page Up and Page Down move the active result. Home, End and the other keys edit the text.
- **The first result is active** until a person moves, and again after each change of the text. So typing a name and pressing Enter opens the best match.
- **Enter clicks the active result,** with the modifiers that are held. A result with an `href` is a native link, so Control or Meta with Enter opens it in a new tab, as with a click.
- **Escape clears the text first.** In an empty field it is the popover's, which closes.
- **The pointer moves the same active result,** so there is one highlight.

### The host decides what matches

The list shows the items it is given, in their order. What can be found, how it is ranked and how many results show differ in every application, and a server may do it. `itemPress` reports which result a person chose. It isn't reported for one that opens in a new tab, because nothing changes in this one.

### What is free and what isn't

The parts are primitives that any application needs, so they are free. A finished command palette, which opens with a shortcut and has commands, groups and recent items, is a composition of them with Dialog. It isn't a component of the Engine, and may become a Pro block ([COMMERCIAL.md](../COMMERCIAL.md)).

None of the four may be used in specs. What a popover holds and what a search finds need a host's code, and a spec has none ([ADR 0035](0035-reactive-runtime.md)).

## Alternatives considered

- **A Combobox,** one component with a field and its popup. It is a form control that holds a chosen value. A search holds only text, goes somewhere, and its list isn't always a popup.
- **`type="search"` on Input.** The clear button, the combobox role and the keys would be there for one type only, and Input's guidelines are about forms.
- **Matching in the component.** A default filter is wrong as soon as there are aliases, ranks or a server, and then has to be turned off.
- **Results in a Nav.** Its items are tab stops, so a person would leave the field to reach them.
- **Popover's content only while it is open.** The focus would have to wait for it, and a half-written form would be lost on a click outside. A host that wants a fresh start gives the content a new `key`.

## Consequences

- A search over a sidebar, a list that opens a page and a filter over a table share their look and their keys.
- Popover is the place for a few settings or a short form beside what they are about.
- Groups among results wait for a consumer that needs them.
