# Gap log

Capabilities that a consumer of the Engine needed and worked around, with where the evidence came from and how it was triaged ([ADR 0038](adr/0038-reference-application.md)). A component or a change to the model is built because an entry here asks for it.

- **Source:** the site, an external project, an agent use case, an accessibility finding or community feedback.
- **Triage:** existing (a public API does it), primitive (a reusable Engine capability), block (a composition in the registry) or application (the consumer's own code).
- **Status:** open, decided (with the milestone or ADR) or closed (with what closed it).

Milestone 8's shell ([ADR 0044](adr/0044-application-shell.md)) adds an entry for each stand-in as it writes it, and Milestone 9's groups are named in the [roadmap](ROADMAP.md#milestone-9-application-shell-primitives).

## Open

| Need                            | Source                                                          | Workaround                                                               | Triage                                                                                        | Status                                                         |
| ------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| A link that looks like a Button | Site: the home page's calls to action                           | `.cta` in `site.css` copies the Button's tokens onto an `<a>`            | Primitive: a Button that renders a link, or a Link component                                  | Decided: Milestone 9, hints and links                          |
| A toggle with a pressed state   | Site: the theme and density switches                            | Buttons with `aria-pressed`, the selected one shown as `secondary`       | Primitive: a segmented control (a radio group) or a toggle Button                             | Decided: Milestone 9, choice controls and composite navigation |
| A boolean control               | Site: the workbench's boolean props                             | A native `<input type="checkbox">`, styled with tokens                   | Primitive: Checkbox or Switch                                                                 | Decided: Milestone 9, choice controls                          |
| Tabs                            | Site: the workbench's code panel (JSX and spec)                 | Buttons with `aria-pressed` that switch the panel                        | Primitive: Tabs, with keyboard tables that know orientation and items related to panels       | Decided: Milestone 9, composite navigation                     |
| A numeric field                 | Site: the workbench's number props, such as Input's `maxLength` | A native `<input type="number">`, styled with tokens                     | Primitive: an Input `type` for numbers, which needs no `number` state while the value is text | Open: a Milestone 10 candidate                                 |
| A color value                   | Site: the token editor's project colors                         | An Engine Input for the hex value, checked with `parseHex`, and a swatch | Application for now: a color picker isn't a control the Engine's users have asked for         | Open                                                           |
| A layout container in specs     | Review before 0.4.0                                             | A spec has one root component and no container                           | Primitive, with the reactive runtime ([ADR 0035](adr/0035-reactive-runtime.md))               | Decided: Milestone 11                                          |

## Closed

| Need                                    | Source                                                                            | Triage and resolution                                                                                                           |
| --------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| The React prop of a contract event      | Site: the workbench wires every event generically                                 | Existing: React's event props are `on` and the capitalized event name, as documented. The site follows the documentation.       |
| A text color for links                  | Site: every link; the token editor, whose overrides didn't reach the site's links | Primitive: `color.fg.link` and `color.fg.link-hover`, at 4.5:1 on the canvas and surfaces in both themes. The site uses them.   |
| A text color for errors outside a field | Site: spec issues and the token editor's refusals                                 | Existing: `color.invalid.fg`, which the site now uses. Syntax colors stay the site's own.                                       |
| Descriptions for event payload fields   | Site: the workbench's event log; agents reading contracts                         | Primitive data: every payload field of the shipped components has a description, and a conformance test requires it.            |
| A Select and Field that fill a column   | Site: the workbench's inspector                                                   | Primitive: Input, Select and Field have no max width and take their container's width ([ADR 0043](adr/0043-control-widths.md)). |
