# 0067: Document tabs

## Status

Accepted for 0.14.0. Its screen reader pass is still owed.

## Context

An application where people open things, such as an editor, a database client or uiuxengine.com, shows what is open as tabs over its main area. The Engine's Tab List isn't that. Its tabs are the fixed views of one thing ([ADR 0048](0048-composite-navigation.md)): they wrap, can't be closed, and have an underline that slides.

Document tabs differ in four ways:

- A person opens and closes them, so there can be none or fifty.
- They are named by their content, so names are long.
- One of them can be a preview, which the next document replaces, so that looking around doesn't leave a tab for every step.
- They run into the document below, as one surface.

## Decision

Two components, `uiux.document-tab-list` and `uiux.document-tab`. Tab List stays as it is.

They share what is the same. The value, the single tab stop, the arrow keys, the panels and the `Tabs` root are Tab List's, from one internal hook. A document tab's panel is a Tab Panel, which stays mounted while hidden, so a document keeps its state.

### The list asks, the host decides

Besides `valueChange` the list has two events, each with the tab's `value`:

| Event      | When                                                  | The host            |
| ---------- | ----------------------------------------------------- | ------------------- |
| `tabClose` | The close button, a middle click, Delete or Backspace | Removes the tab     |
| `tabKeep`  | A double click on a preview tab, or Enter             | Turns `preview` off |

The list never removes a tab itself, so a host can ask about unsaved changes first. When the shown tab goes, the list asks for the next one, or the one before the last, and moves the focus if the tab had it. That is how Tab List handles a removed tab.

Which document replaces a preview is the host's, because only the host opens documents.

### Closing without a button

What is inside a `tab` is its name to a screen reader, and a button in it isn't reachable. A button beside each tab would break the `tablist`, which may hold only tabs. So:

- **The close part is for the pointer,** and is hidden from assistive technology.
- **Delete closes the tab in focus,** as the ARIA pattern for tabs says, and `aria-keyshortcuts` announces it. Backspace does too, because it is a Mac's delete key.
- **The tab is a `div` with the role,** not a native button, because a button may not hold another control and browsers differ in which element a press inside one reaches.

Someone who uses a touch screen with a screen reader has neither. An application for them also needs a command that closes the document that is shown.

### The action after the tabs

`action` is a slot for what opens another document: a Button, a Menu or a [Popover](0070-popover-and-search.md) with a search.

- **It follows the last tab,** and stays at the end of the strip when the tabs fill it and scroll.
- **It is outside the `tablist`,** which may hold only tabs. So the role is on the part that holds the tabs, not on the root, and the action is a tab stop of its own.

### Design

- The strip is `color.bg.canvas`. The shown tab is `color.bg.surface`, the color of the document under it, and the others are the strip's, one `stroke.control` apart.
- A tab is `control.height.lg` high, its name is `text.control.sm` and is cut at 200 px.
- A preview's name is italic.
- The close part is always there. One that appears on hover can't be found on a touch screen, and can be pressed by accident.
- The focus ring is inside the tab, because the part with the tabs scrolls and would cut one outside.
- The close part's own hover is platform CSS. A design follows the pointer on one part ([ADR 0011](0011-state-model.md)), which is the whole tab.

### Scrolling

The part with the tabs scrolls sideways and has no scrollbar. It brings the shown tab into view, and a mouse wheel that turns one way scrolls it while the pointer is over it, until its end.

### What the model gains

- **`fontStyle`,** `italic` or `normal`, on a text. In Figma an italic text uses an italic copy of its text style, as an underlined one does ([ADR 0050](0050-link.md)).
- **`scroll: { inline: true }`** on a horizontal frame, and `scroll: { block: "fill" }` on one that scrolls in the height it is given. A Figma frame scrolls `vertical` or `horizontal`.
- **A text that hugs may be cut at its `maxWidth`.**

Neither component may be used in specs, for the reason Tabs can't: their panels can be anywhere, which one root can't say.

## Alternatives considered

- **`closable` and `preview` on Tab,** with a second look. Half of each design would be rules that undo the other, and Tab's guidelines would contradict themselves.
- **A "more" menu for tabs that don't fit.** It can come later. Scrolling works without it.
- **Closing with a real button after each tab,** outside the `tablist`. It takes the tabs out of one row in reading order, and doubles the tab stops.
- **Manual activation,** where arrow keys move the focus and Enter shows. A panel that is open is there at once, and Enter is needed for keeping a preview.

## Consequences

- An application gets closable, scrolling, previewing tabs by rendering what it has open.
- uiuxengine.com shows its pages this way.
- Dragging a tab to another place isn't supported.
