# 0043: Controls take their container's width

## Status

Accepted for 0.5.0.

## Context

Input, Select and Field filled their parent between a min and a max width: Input and Field between 160 and 320 px, Select between 160 and 240 px. The max was a guess at a comfortable width for a lone control, and it got in the way wherever a container already decided:

- **Forms and dialogs.** A Field in a Dialog stopped at 320 px while the Dialog's body was wider, so its right edge lined up with nothing.
- **Columns.** The site's workbench inspector undid the cap with `max-width: none` ([gap log](../GAPS.md)).
- **Mixed controls.** An Input and a Select in one form had different widths for no reason a designer chose.

Design systems built for applications leave the width to the layout. Carbon's text input and select fill their column, and the grid sets the column. Atlassian's text field fills its container unless it's given a width. Polaris's text field fills the form layout it sits in. None of them caps a text input.

## Decision

- **No max width.** Input, Select and Field fill their parent. The parent sets the width: a form column, a Dialog's body, a toolbar's slot.
- **A min width of 160 px.** Each keeps a floor so that a placeholder and a chevron still fit in a tight row, and Field gets the same floor so it never squeezes its control below its own.
- **Containers that should be narrower say so.** The playground's demo rows and the site's token stage give their controls a width, and the workbench inspector's override goes away.
- **Figma.** A root that fills has no parent in its own component set, so the plugin gives it a fixed width: its max width, or its min width when it has no max. Input, Select and Field are drawn 160 px wide, and an instance placed in a container that fills stretches with it, as the Dialog's Field does.

## Compatibility

- **CSS.** `max-width` goes from the roots of Input and Select, and Field's root trades `max-width: 320px` for `min-width: 160px`. A control in a container without a width, such as a flex row that wraps, now takes the whole row. A page that relied on the cap gives the control or its container a width.
- **Figma files.** The standalone Input, Select and Field components get narrower on the next sync, from 320 and 240 px to 160 px. Placed instances that fill their parent don't change.

## Consequences

- A form's controls line up with each other and with the container's edges without per-control CSS.
- A control on its own, outside any layout, is as wide as its parent, which is wider than before. The container is the place to fix that, once, rather than in each control's design.
