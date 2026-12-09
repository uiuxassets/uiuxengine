import { defineContract, prop, slot } from "@uiuxengine/core";

export const toolbarContract = defineContract({
  id: "engine.toolbar",
  name: "toolbar",
  version: "0.1.0",
  description:
    "A row of controls that is one tab stop. ArrowLeft and ArrowRight move between them.",
  guidelines: [
    "Use for three or more controls that act on the same thing, such as a preview's theme, density and reset.",
    "Name it with accessibleLabel, or an element its aria-labelledby points at, for example 'Stage'.",
    "It takes Buttons, Selects and Menus, and a Field around a Select. Segmented controls, tabs and other toolbars use the arrow keys themselves, so they aren't items.",
    "A tab list and a toolbar can share a bar. Put them side by side, never one in the other.",
  ],
  props: {
    accessibleLabel: prop.text({
      maxLength: 160,
      description: "Accessible name, when no element names the toolbar.",
    }),
  },
  slots: {
    items: slot.content({
      accepts: ["engine.button", "engine.select", "engine.menu", "engine.field"],
      multiple: true,
      required: true,
      description: "The controls, in order.",
    }),
  },
  semantics: { role: "toolbar", nativeElement: "div", label: "accessibleLabel" },
  // A toolbar holds other components, as Milestone 11's layout container will in specs.
  specs: false,
});
